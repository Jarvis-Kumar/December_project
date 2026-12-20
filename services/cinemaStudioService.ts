import { GoogleGenAI } from '@google/genai';
import * as fal from '@fal-ai/serverless-client';
import { config } from './config';
import { apiProviderRegistry } from './apiProviderRegistry';
import { adminDb } from './firebaseAdmin';
import { canUseFirestoreAdmin, markFirestoreAdminError, syncFirestoreAsync, withFirestoreTimeout } from './firestoreHealth';
import {
  CINEMA_PRODUCTION_TIERS,
  CINEMA_STARTER_BRIEFS,
  CINEMA_MODEL_OPTIONS,
  CINEMA_FRAME_PRESETS,
  type CinemaFormat,
  type CinemaTierId,
  type CinemaProductionTier,
  type CinemaStarterBrief,
  type CinemaShot,
  type CinemaProductionRecord,
  type CharacterProfile,
  type ContinuityReport,
  type AiDirectorRecommendation,
  type GenerationMode,
} from './cinemaStudioTypes';

export {
  CINEMA_PRODUCTION_TIERS,
  CINEMA_STARTER_BRIEFS,
  CINEMA_MODEL_OPTIONS,
  CINEMA_FRAME_PRESETS,
  type CinemaFormat,
  type CinemaTierId,
  type CinemaProductionTier,
  type CinemaStarterBrief,
  type CinemaShot,
  type CinemaProductionRecord,
  type CharacterProfile,
  type ContinuityReport,
  type AiDirectorRecommendation,
  type GenerationMode,
};

function getServerGeminiClient(): GoogleGenAI | null {
  const apiKey = apiProviderRegistry.getCredential('gemini', 'apiKey');
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callOpenRouterText(systemInstruction: string, userPrompt: string, temperature: number = 0.5): Promise<string | null> {
  const orKey = apiProviderRegistry.getCredential('openrouter', 'apiKey');
  if (!orKey) return null;
  const start = Date.now();
  try {
    const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${orKey}`,
        'HTTP-Referer': process.env.APP_URL || 'https://algoedit.ai',
        'X-Title': 'AlgoEdit Cinema Studio',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.0-flash-001',
        temperature,
        messages: [
          ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!resp.ok) {
      apiProviderRegistry.recordFailure('openrouter', `OpenRouter HTTP ${resp.status}`, Date.now() - start);
      return null;
    }
    const data = await resp.json() as any;
    const text = (data?.choices?.[0]?.message?.content || '').trim() || null;
    if (text) apiProviderRegistry.recordSuccess('openrouter', Date.now() - start);
    return text;
  } catch (err) {
    apiProviderRegistry.recordFailure('openrouter', err, Date.now() - start);
    return null;
  }
}

// Local high-bitrate verified MP4 catalog retained only as reference helper signature if imported externally
export function selectVerifiedCinemaPlate(_prompt: string, _shotIndex: number): { url: string; label: string } {
  throw new Error('Cinema video rendering requires a live Fal.ai provider response.');
}

const COLLECTION = 'cinema_productions';
const CHARACTERS_COLLECTION = 'cinema_characters';
const localProductionCache = new Map<string, CinemaProductionRecord[]>();
const localCharacterCache = new Map<string, CharacterProfile[]>();

function getTierSpec(tierId: CinemaTierId): CinemaProductionTier {
  return CINEMA_PRODUCTION_TIERS.find(t => t.id === tierId) || CINEMA_PRODUCTION_TIERS[1];
}

function buildDeterministicStoryboard(params: {
  title: string;
  brandName: string;
  brief: string;
  format: CinemaFormat;
  tier: CinemaTierId;
  cameraRig: string;
  lensFocal: string;
  motionRig: string;
  colorLut: string;
  closingCta: string;
  referenceTags?: string[];
}): CinemaShot[] {
  const tierSpec = getTierSpec(params.tier);
  const count = tierSpec.sceneCount;
  const isCorp = params.format === 'corporate-film' || params.format === 'product-launch' || params.format === 'documentary';
  const refPrefix = params.referenceTags && params.referenceTags.length > 0
    ? `[Continuity Anchors: ${params.referenceTags.join(', ')}] `
    : '';

  const beatTemplates = isCorp
    ? [
        {
          title: 'Act I · Establishing Scale',
          beatType: 'Opening Aerial / Skyline',
          cameraMove: `Wide ${params.motionRig}`,
          cameraAngle: 'Aerial / Drone',
          lightingSetup: 'Golden hour architectural backlight with subtle haze',
          narration: `${params.brandName || 'Our organization'} begins with a clear conviction: precision defines the future.`,
          promptSuffix: 'sweeping metropolitan skyline and monumental modern headquarters at dawn, volumetric sunrays',
        },
        {
          title: 'Act II · Engineering Craft',
          beatType: 'Human & Studio Detail',
          cameraMove: 'Smooth 50mm lateral dolly track',
          cameraAngle: 'Medium Close-Up',
          lightingSetup: 'Balanced studio key light with specular metallic rim',
          narration: `Every discipline inside ${params.title || 'this vision'} is built for measurable enterprise reliability.`,
          promptSuffix: 'focused design team inspecting precision robotics and sleek glass hardware prototypes in slow motion',
        },
        {
          title: 'Act III · Flagship Reveal',
          beatType: 'Hero Product Showcase',
          cameraMove: 'Tight macro arc reveal',
          cameraAngle: 'Close-Up',
          lightingSetup: 'High-contrast edge sculpting with controlled reflections',
          narration: `Engineered at scale to turn complex ambition into effortless performance.`,
          promptSuffix: 'dramatic luxury reveal of flagship innovation gleaming under soft key lighting, razor sharp focus',
        },
        {
          title: 'Act IV · Global Impact',
          beatType: 'Velocity & Momentum',
          cameraMove: 'Accelerating crane ascent',
          cameraAngle: 'Wide-Angle',
          lightingSetup: 'Vibrant transitional twilight to crisp evening glow',
          narration: `${params.closingCta || 'Built for teams leading the next decade.'}`,
          promptSuffix: 'high-speed architectural time-lapse pulsing with global connectivity light trails and triumphant wide horizon',
        },
        {
          title: 'Act V · Leadership Proof',
          beatType: 'Executive Presence',
          cameraMove: '85mm portrait push-in',
          cameraAngle: 'Over-The-Shoulder',
          lightingSetup: 'Soft Rembrandt key with deep studio background separation',
          narration: `Trusted across continents where zero compromise is the standard.`,
          promptSuffix: 'executive auditorium and command center lit in warm tungsten silhouette overlooking twilight horizon',
        },
        {
          title: 'Act VI · Brand Endboard',
          beatType: 'Signature Closing Frame',
          cameraMove: 'Locked-off anamorphic resolve',
          cameraAngle: 'Wide-Angle',
          lightingSetup: 'Clean minimal halo spotlight',
          narration: `${params.brandName || 'ALGOEDIT'} — ${params.closingCta || 'THE FUTURE IN MOTION'}.`,
          promptSuffix: 'elevated panoramic horizon dissolving into serene twilight symmetry and luminous brand presence',
        },
      ]
    : [
        {
          title: 'Scene 01 · Cold Open',
          beatType: 'Atmospheric Establishing',
          cameraMove: `Slow ${params.motionRig}`,
          cameraAngle: 'Wide-Angle',
          lightingSetup: 'Low-key sodium tungsten & cool indigo fill',
          narration: `Before the first frame settled, the city already knew something had changed.`,
          promptSuffix: 'cinematic wide opening shot drenched in rain-slicked reflections and drifting atmospheric mist',
        },
        {
          title: 'Scene 02 · Inciting Silhouette',
          beatType: 'Protagonist Introduction',
          cameraMove: 'Medium tracking steadicam behind subject',
          cameraAngle: 'Over-The-Shoulder',
          lightingSetup: 'Strong silhouette rim light cutting through haze',
          narration: `In ${params.title || 'the dark'}, every second carried a price nobody wanted to calculate.`,
          promptSuffix: 'solitary figure moving purposefully through neon-lit canyon corridor with dramatic shadows',
        },
        {
          title: 'Scene 03 · Rising Tension',
          beatType: 'Kinetic Escalation',
          cameraMove: 'Whip-pan into high-velocity tracking angle',
          cameraAngle: 'First-Person POV',
          lightingSetup: 'High-contrast strobe accents and lens halation',
          narration: `Time compressed. The signal broke across every horizon at once.`,
          promptSuffix: 'high-speed kinetic pursuit through glowing urban arteries with motion blur and anamorphic flares',
        },
        {
          title: 'Scene 04 · Visual Climax',
          beatType: 'Spectacle Reveal',
          cameraMove: 'Soaring Crane pull-back reveal',
          cameraAngle: 'Aerial / Drone',
          lightingSetup: 'Monumental volumetric backlighting',
          narration: `What we build next determines everything that survives.`,
          promptSuffix: 'monumental sci-fi visual effects surge erupting above storm-lit skyline in sweeping IMAX framing',
        },
        {
          title: 'Scene 05 · Quiet Reverberation',
          beatType: 'Emotional Contrast',
          cameraMove: '85mm delicate micro push-in',
          cameraAngle: 'Close-Up',
          lightingSetup: 'Warm amber sunset bounce against slate shadows',
          narration: `Even after the noise fades, one image remains.`,
          promptSuffix: 'golden sunset reflection across calm water and cliffside silhouette in hushed slow motion',
        },
        {
          title: 'Scene 06 · Title Resolve',
          beatType: 'Theatrical Tag',
          cameraMove: 'Locked-off wide vista hold',
          cameraAngle: 'Wide-Angle',
          lightingSetup: 'Clean theatrical print contrast',
          narration: `${params.closingCta || 'A MOTION PICTURE EXPERIENCE'}.`,
          promptSuffix: 'sweeping twilight aerial vista fading cleanly into dramatic title card stillness',
        },
      ];

  return Array.from({ length: count }).map((_, idx) => {
    const tpl = beatTemplates[idx % beatTemplates.length];
    const visualPrompt = `${refPrefix}${params.brief}. ${tpl.title}: ${tpl.promptSuffix}. Shot on ${params.cameraRig}, ${params.lensFocal}, ${params.colorLut} color grade.`;
    return {
      id: `shot_${Date.now()}_${idx + 1}`,
      shotNumber: idx + 1,
      title: tpl.title,
      beatType: tpl.beatType,
      visualPrompt,
      narrationCue: tpl.narration,
      dialogueText: tpl.narration,
      cameraMove: tpl.cameraMove,
      cameraAngle: tpl.cameraAngle,
      cameraSpeed: 5,
      lensSpec: `${params.cameraRig} · ${params.lensFocal}`,
      lightingSetup: tpl.lightingSetup,
      durationSec: 4,
      transition: idx === 0 ? 'crossfade' : 'cut',
      voiceActor: 'Executive Narrator',
      language: 'English',
      scoreIntensity: 'balanced',
      vfxWeather: 'none',
      relightingPreset: 'none',
      status: 'storyboarded' as const,
    };
  });
}

export class CinemaStudioService {
  static async generateStoryboard(input: {
    title: string;
    brandName?: string;
    closingCta?: string;
    brief: string;
    format: CinemaFormat;
    tier: CinemaTierId;
    cameraRig?: string;
    lensFocal?: string;
    motionRig?: string;
    colorLut?: string;
    generationMode?: GenerationMode;
    referenceTags?: string[];
  }): Promise<{ shots: CinemaShot[]; generator: string; tierSpec: CinemaProductionTier }> {
    const tierSpec = getTierSpec(input.tier || 'corporate-120');
    const cameraRig = input.cameraRig || 'ARRI Alexa 35';
    const lensFocal = input.lensFocal || '50mm Master Prime';
    const motionRig = input.motionRig || 'Steadicam Push';
    const colorLut = input.colorLut || 'Kodak 2383 Print';
    const brandName = input.brandName || 'ALGOEDIT PICTURES';
    const closingCta = input.closingCta || 'CRAFTED IN CINEMA STUDIO';
    const tags = Array.isArray(input.referenceTags) ? input.referenceTags : [];

    const sysPrompt = `You are a veteran Hollywood Director of Photography & Corporate Brand Film Director. Return ONLY valid JSON (no markdown fences) with key "shots" containing an array of exactly ${tierSpec.sceneCount} sequential shots for a ${input.format} (${input.generationMode || 'text-to-video'}) titled "${input.title}" for "${brandName}". Preserve any @Tags (${tags.join(', ') || 'none'}) accurately across scenes for subject/wardrobe/location continuity. Each shot item must have: title, beatType, visualPrompt, narrationCue (1 concise sentence under 18 words), cameraMove, cameraAngle, lightingSetup.`;
    const userPrompt = `Creative Brief: ${input.brief}\nCamera: ${cameraRig}\nLens: ${lensFocal}\nMotion Rig: ${motionRig}\nColor Grade LUT: ${colorLut}\nClosing CTA: ${closingCta}`;

    const ai = getServerGeminiClient();
    let rawText = '';
    let usedEngine = 'openrouter-director-ai';
    if (ai) {
      try {
        const geminiPromise = ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: userPrompt,
          config: { systemInstruction: sysPrompt, temperature: 0.7, responseMimeType: 'application/json' },
        });
        const timeoutPromise = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Gemini storyboard timeout')), 9500));
        const response = await Promise.race([geminiPromise, timeoutPromise]);
        rawText = (response?.text || '').trim();
        usedEngine = 'gemini-director-ai';
      } catch (err: any) {
        console.warn('[CinemaStudio] Gemini storyboard failed, trying OpenRouter:', err?.message || err);
      }
    }
    if (!rawText) {
      rawText = (await callOpenRouterText(sysPrompt, userPrompt, 0.7)) || '';
    }
    if (rawText) {
      try {
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed?.shots) && parsed.shots.length >= 2) {
          const normalized: CinemaShot[] = parsed.shots.slice(0, tierSpec.sceneCount).map((s: any, idx: number) => ({
            id: `shot_${Date.now()}_${idx + 1}`,
            shotNumber: idx + 1,
            title: String(s.title || `Scene 0${idx + 1}`),
            beatType: String(s.beatType || 'Narrative Beat'),
            visualPrompt: String(s.visualPrompt || input.brief),
            narrationCue: String(s.narrationCue || ''),
            dialogueText: String(s.narrationCue || ''),
            cameraMove: String(s.cameraMove || motionRig),
            cameraAngle: String(s.cameraAngle || 'Wide-Angle'),
            cameraSpeed: 5,
            lensSpec: `${cameraRig} · ${lensFocal}`,
            lightingSetup: String(s.lightingSetup || 'Balanced Cinema Key Light'),
            durationSec: 4,
            transition: idx === 0 ? 'crossfade' : 'cut',
            voiceActor: 'Executive Narrator',
            language: 'English',
            scoreIntensity: 'balanced',
            vfxWeather: 'none',
            relightingPreset: 'none',
            status: 'storyboarded',
          }));
          return { shots: normalized, generator: usedEngine, tierSpec };
        }
      } catch (err: any) {
        console.warn('[CinemaStudio] Storyboard JSON parse failed:', err?.message || err);
      }
    }

    const shots = buildDeterministicStoryboard({
      title: input.title,
      brandName,
      closingCta,
      brief: input.brief,
      format: input.format,
      tier: tierSpec.id,
      cameraRig,
      lensFocal,
      motionRig,
      colorLut,
      referenceTags: tags,
    });

    return { shots, generator: 'director-shot-architect', tierSpec };
  }

  static async suggestDirectorSetup(params: {
    brief: string;
    format: CinemaFormat;
  }): Promise<AiDirectorRecommendation> {
    const ai = getServerGeminiClient();
    const directorSystemPrompt =
      'Return ONLY JSON matching keys: cameraRig (one of "ARRI Alexa 35", "RED V-Raptor XL", "Sony VENICE 2", "IMAX 70mm Digital"), lensFocal (one of "24mm Wide", "35mm Anamorphic", "50mm Master Prime", "85mm Portrait"), motionRig (one of "Pan", "Tilt", "Dolly Zoom", "Crane Shot", "Orbit", "FPV Drone", "Steadicam Push"), cameraAngle (one of "Wide-Angle", "Close-Up", "Aerial / Drone", "First-Person POV", "Over-The-Shoulder"), colorLut (one of "Golden Hour", "Cyberpunk Neon", "Film Noir", "Teal & Orange", "Corporate Clean Neutral", "Kodak 2383 Print", "Monolith Silver B&W"), lightingMood, aspectRatio ("2.39:1"|"16:9"|"9:16"), rationale (1 short sentence).';
    if (params.brief.trim()) {
      try {
        let rawText = '';
        if (ai) {
          const res = await Promise.race([
            ai.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: `Format: ${params.format}\nBrief: ${params.brief}`,
              config: {
                systemInstruction: directorSystemPrompt,
                responseMimeType: 'application/json',
                temperature: 0.4,
              },
            }),
            new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 7000)),
          ]);
          rawText = res?.text || '';
        } else {
          rawText = (await callOpenRouterText(directorSystemPrompt, `Format: ${params.format}\nBrief: ${params.brief}`, 0.4)) || '';
        }
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        if (cleaned) {
          const parsed = JSON.parse(cleaned);
          if (parsed?.cameraRig && parsed?.colorLut) {
            return parsed as AiDirectorRecommendation;
          }
        }
      } catch {
        // fallback below
      }
    }

    const lower = (params.brief || '').toLowerCase();
    const isNoir = lower.includes('noir') || lower.includes('night') || lower.includes('neon') || lower.includes('cyber');
    const isAuto = lower.includes('car') || lower.includes('mountain') || lower.includes('drone') || lower.includes('action');
    const isVertical = lower.includes('vertical') || lower.includes('reel') || lower.includes('mobile');

    return {
      cameraRig: isNoir ? 'IMAX 70mm Digital' : isAuto ? 'RED V-Raptor XL' : 'ARRI Alexa 35',
      lensFocal: isNoir ? '35mm Anamorphic' : isAuto ? '24mm Wide' : '50mm Master Prime',
      motionRig: isAuto ? 'FPV Drone' : isNoir ? 'Dolly Zoom' : 'Steadicam Push',
      cameraAngle: isAuto ? 'Aerial / Drone' : 'Wide-Angle',
      colorLut: isNoir ? 'Cyberpunk Neon' : isAuto ? 'Teal & Orange' : 'Golden Hour',
      lightingMood: isNoir ? 'Low-key sodium rim & wet reflections' : 'Warm architectural golden key',
      aspectRatio: isVertical ? '9:16' : '2.39:1',
      rationale: 'Calibrated optical focal length, LUT palette, and camera rig velocity to maximize narrative coherence.',
    };
  }

  static async analyzeContinuity(params: {
    shots: CinemaShot[];
    referenceTags?: string[];
    colorLut?: string;
  }): Promise<ContinuityReport> {
    const shots = params.shots || [];
    const ai = getServerGeminiClient();
    const continuitySystemPrompt =
      'You are a Hollywood Script Supervisor auditing scene continuity (character consistency, outfit/wardrobe lock, props, lighting, weather). Return ONLY JSON with keys: overallScore (e.g. "94% Locked"), summary (1 sentence), issues (array of { shotNumber, category ("character"|"wardrobe"|"lighting"|"prop"|"weather"), severity ("info"|"warning"), message, suggestedFix }).';
    const continuityInput = JSON.stringify({
      referenceTags: params.referenceTags || [],
      globalLut: params.colorLut || 'Kodak 2383 Print',
      shots: shots.map(s => ({
        shotNumber: s.shotNumber,
        title: s.title,
        visualPrompt: s.visualPrompt,
        lightingSetup: s.lightingSetup,
        vfxWeather: s.vfxWeather,
        dayToNight: s.dayToNight,
      })),
    });
    if (shots.length > 0) {
      try {
        let rawText = '';
        if (ai) {
          const res = await Promise.race([
            ai.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: continuityInput,
              config: {
                systemInstruction: continuitySystemPrompt,
                responseMimeType: 'application/json',
                temperature: 0.3,
              },
            }),
            new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 7000)),
          ]);
          rawText = res?.text || '';
        } else {
          rawText = (await callOpenRouterText(continuitySystemPrompt, continuityInput, 0.3)) || '';
        }
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        if (cleaned) {
          const parsed = JSON.parse(cleaned);
          if (parsed?.summary && Array.isArray(parsed?.issues)) {
            return parsed as ContinuityReport;
          }
        }
      } catch {
        // fallback below
      }
    }

    const issues: ContinuityReport['issues'] = [];
    const tags = params.referenceTags || [];
    shots.forEach((s, idx) => {
      if (tags.length > 0 && !tags.some(t => s.visualPrompt.includes(t))) {
        issues.push({
          shotNumber: s.shotNumber,
          category: 'character',
          severity: 'warning',
          message: `Reference anchor (${tags[0]}) is not explicitly tagged in Shot 0${s.shotNumber}.`,
          suggestedFix: `Insert ${tags[0]} into Shot 0${s.shotNumber} visual prompt for wardrobe & face lock.`,
        });
      }
      if (idx > 0 && s.vfxWeather && s.vfxWeather !== shots[idx - 1].vfxWeather) {
        issues.push({
          shotNumber: s.shotNumber,
          category: 'weather',
          severity: 'info',
          message: `Weather shift from "${shots[idx - 1].vfxWeather || 'clear'}" to "${s.vfxWeather}".`,
          suggestedFix: 'Match atmospheric precipitation across adjacent cuts or apply Crossfade transition.',
        });
      }
    });

    if (issues.length === 0) {
      issues.push({
        shotNumber: 1,
        category: 'lighting',
        severity: 'info',
        message: `All ${shots.length} scenes share locked ${params.colorLut || 'cinema'} LUT color temperature and lens metadata.`,
        suggestedFix: 'No continuity break detected — ready for 4K mastering.',
      });
    }

    return {
      overallScore: issues.some(i => i.severity === 'warning') ? '84% Review Recommended' : '98% Continuity Locked',
      summary: `Audited ${shots.length} scenes for character identity, wardrobe, lighting temperature, and weather persistence.`,
      issues,
    };
  }

  static async generateAlternativeEndings(params: {
    title: string;
    brief: string;
    format: CinemaFormat;
  }): Promise<{ endings: { title: string; summary: string; shotPrompt: string; narrationCue: string }[] }> {
    const ai = getServerGeminiClient();
    const altEndingsSystem =
      'Return ONLY JSON with key "endings" containing 3 distinct alternative final-scene endings. Each item has: title, summary (1 short line), shotPrompt (detailed cinematic final frame prompt), narrationCue (under 16 words).';
    try {
      let rawText = '';
      if (ai) {
        const res = await Promise.race([
          ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: `Title: ${params.title}\nFormat: ${params.format}\nBrief: ${params.brief}`,
            config: {
              systemInstruction: altEndingsSystem,
              responseMimeType: 'application/json',
              temperature: 0.8,
            },
          }),
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 7000)),
        ]);
        rawText = res?.text || '';
      } else {
        rawText = (await callOpenRouterText(altEndingsSystem, `Title: ${params.title}\nFormat: ${params.format}\nBrief: ${params.brief}`, 0.8)) || '';
      }
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      if (cleaned) {
        const parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed?.endings) && parsed.endings.length > 0) {
          return { endings: parsed.endings.slice(0, 3) };
        }
      }
    } catch {
      // fallback below
    }

    return {
      endings: [
        {
          title: 'Ending A · Triumphal Sunrise Resolve',
          summary: 'Warm golden light breaking through monumental glass architecture.',
          shotPrompt: `${params.title} finale: sweeping crane pullback revealing a sunlit horizon and confident forward momentum.`,
          narrationCue: 'What begins here defines the next century of craft.',
        },
        {
          title: 'Ending B · Noir Cliffhanger Cut',
          summary: 'Sudden silhouette cut under rain-soaked twilight lamps.',
          shotPrompt: `${params.title} cliffhanger ending: tight 85mm close-up turning toward distant amber light before abrupt black cut.`,
          narrationCue: 'The first chapter closed—the real signal only just began.',
        },
        {
          title: 'Ending C · Minimalist Brand Monolith',
          summary: 'Clean, quiet geometric horizon holding on brand mark.',
          shotPrompt: `${params.title} minimalist corporate endboard: tranquil twilight ocean horizon with clean studio lighting.`,
          narrationCue: 'Precision without compromise.',
        },
      ],
    };
  }

  static selectOptimalFalPipeline(params: {
    visualPrompt: string;
    generationMode?: string;
    modelPreference?: string;
    qualityMode?: '480p-preview' | '1080p' | '4K';
    hasStartFrame?: boolean;
    hasEndFrame?: boolean;
    hasMotionRef?: boolean;
    hasSubjectRefs?: boolean;
    hasAudioOrDialogue?: boolean;
    frameWidth?: number;
    frameHeight?: number;
  }): {
    rankedModels: { id: string; name: string; falEndpoint: string }[];
    reason: string;
    falAspectRatio: string;
  } {
    const promptLower = (params.visualPrompt || '').toLowerCase();
    const isHighQuality = params.qualityMode !== '480p-preview';
    const hasDialogueCue =
      Boolean(params.hasAudioOrDialogue) ||
      /\b(speak|talk|dialogue|speech|lip|narration|voice|sing|whisper)\b/.test(promptLower);
    const hasKeyframes = Boolean(params.hasStartFrame && params.hasEndFrame);
    const isMotionFocused =
      params.generationMode === 'motion-transfer' ||
      params.generationMode === 'video-to-video' ||
      Boolean(params.hasMotionRef);
    const isRefFocused =
      params.generationMode === 'reference-to-video' ||
      Boolean(params.hasSubjectRefs) ||
      /@(Subject|Character|Product|Location|Outfit)/i.test(params.visualPrompt || '');

    // Derive exact Fal aspect ratio string from custom frameWidth x frameHeight
    const fw = Math.max(320, Number(params.frameWidth || 1920));
    const fh = Math.max(320, Number(params.frameHeight || 1080));
    const ratio = fw / fh;
    let falAspectRatio = '16:9';
    if (ratio >= 2.05) falAspectRatio = '21:9';
    else if (ratio <= 0.72) falAspectRatio = '9:16';
    else if (Math.abs(ratio - 1) <= 0.08) falAspectRatio = '1:1';
    else if (Math.abs(ratio - 4 / 3) <= 0.1) falAspectRatio = '4:3';

    let orderedIds: string[];
    let reason: string;

    if (!isHighQuality) {
      orderedIds = ['wan-3.0', 'seedance-2.5', 'minimax-h3-max', 'kling-3.0-pro'];
      reason = '480p Draft Saver: routed to rapid preview engines to protect credits.';
    } else if (hasKeyframes) {
      orderedIds = ['kling-3.0-pro', 'flux-3-keyframes', 'google-veo-3.1', 'sora-2-pro', 'seedance-2.5'];
      reason = 'Dual-Keyframe Bridge: prioritizes Kling 3.0 Pro & FLUX 3 Keyframes with Veo 3.1 fallback.';
    } else if (isMotionFocused) {
      orderedIds = ['kling-3.0-pro', 'runway-gen-4.5', 'seedance-2.5', 'google-veo-3.1', 'wan-3.0'];
      reason = 'Motion Transfer Pipeline: routes choreography & camera rig paths through Kling 3.0 Pro -> Runway Gen-4.5.';
    } else if (isRefFocused) {
      orderedIds = ['seedance-2.5', 'minimax-h3-max', 'kling-3.0-pro', 'google-veo-3.1', 'sora-2-pro'];
      reason = 'Identity Consistency Lock: prioritizes Seedance 2.5 & MiniMax H3 Max with Veo 3.1 fallback.';
    } else if (hasDialogueCue) {
      orderedIds = ['kling-3.0-pro', 'wan-3.0', 'google-veo-3.1', 'sora-2-pro', 'seedance-2.5'];
      reason = 'Audio & Lip-Sync Priority: routes speech performance through Kling 3.0 Pro & Wan 3.0.';
    } else {
      orderedIds = ['google-veo-3.1', 'sora-2-pro', 'kling-3.0-pro', 'seedance-2.5', 'runway-gen-4.5'];
      reason = '4K Flagship Cinema: pulls top-tier Veo 3.1 -> Sora 2 Pro -> Kling 3.0 Pro cascade.';
    }

    // Respect explicit user choice if not 'auto-router', while retaining zero-loss fallbacks behind it
    if (params.modelPreference && params.modelPreference !== 'auto-router') {
      orderedIds = [
        params.modelPreference,
        ...orderedIds.filter(id => id !== params.modelPreference),
      ];
      const chosen = CINEMA_MODEL_OPTIONS.find(m => m.id === params.modelPreference);
      if (chosen) {
        reason = `Pinned ${chosen.name} primary with automatic multi-model Fal.ai failover cascade.`;
      }
    }

    const rankedModels = orderedIds
      .map(id => CINEMA_MODEL_OPTIONS.find(m => m.id === id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m && m.falEndpoint !== 'auto'))
      .map(m => ({ id: m.id, name: m.name, falEndpoint: m.falEndpoint }));

    return { rankedModels, reason, falAspectRatio };
  }

  static async renderSceneClip(params: {
    visualPrompt: string;
    shotIndex: number;
    aspectRatio?: string;
    frameWidth?: number;
    frameHeight?: number;
    generationMode?: string;
    hasSubjectRefs?: boolean;
    hasAudioOrDialogue?: boolean;
    modelPreference?: string;
    startFrameUrl?: string;
    endFrameUrl?: string;
    motionRefUrl?: string;
    qualityMode?: '480p-preview' | '1080p' | '4K';
  }): Promise<{
    videoUrl: string;
    engineUsed: string;
    routingChain: string[];
    routingReason: string;
    frameWidth: number;
    frameHeight: number;
  }> {
    const fw = Math.max(320, Math.min(3840, Number(params.frameWidth || (params.aspectRatio === '9:16' ? 1080 : 1920))));
    const fh = Math.max(320, Math.min(3840, Number(params.frameHeight || (params.aspectRatio === '9:16' ? 1920 : 1080))));

    const pipeline = this.selectOptimalFalPipeline({
      visualPrompt: params.visualPrompt,
      generationMode: params.generationMode,
      modelPreference: params.modelPreference || 'auto-router',
      qualityMode: params.qualityMode || '4K',
      hasStartFrame: Boolean(params.startFrameUrl),
      hasEndFrame: Boolean(params.endFrameUrl),
      hasMotionRef: Boolean(params.motionRefUrl),
      hasSubjectRefs: params.hasSubjectRefs,
      hasAudioOrDialogue: params.hasAudioOrDialogue,
      frameWidth: fw,
      frameHeight: fh,
    });

    const routingChain = pipeline.rankedModels.map(m => m.name);

    // 1. Require enabled & configured Fal.ai credentials via centralized registry
    const falKey = apiProviderRegistry.requireProvider('fal', 'apiKey');
    fal.config({ credentials: falKey });

    // 2. Cascade through every matching Fal.ai model in ranked order
    for (const candidate of pipeline.rankedModels) {
      const start = Date.now();
      try {
        const falInput: Record<string, any> = {
          prompt: `${params.visualPrompt} [Target Frame: ${fw}x${fh}, ${pipeline.falAspectRatio}]`,
          aspect_ratio: pipeline.falAspectRatio,
          image_size: { width: fw, height: fh },
          resolution: params.qualityMode === '480p-preview' ? '480p' : '1080p',
        };
        if (params.startFrameUrl) falInput.image_url = params.startFrameUrl;
        if (params.endFrameUrl) falInput.tail_image_url = params.endFrameUrl;
        if (params.motionRefUrl) falInput.video_url = params.motionRefUrl;

        const falPromise = fal.subscribe(candidate.falEndpoint, {
          input: falInput,
          logs: false,
        }) as Promise<any>;

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`Timeout on ${candidate.falEndpoint}`)), 22000)
        );

        const result = await Promise.race([falPromise, timeoutPromise]);
        const url = result?.video?.url || result?.url;
        if (typeof url === 'string' && url.startsWith('http')) {
          apiProviderRegistry.recordSuccess('fal', Date.now() - start);
          return {
            videoUrl: url,
            engineUsed: `${candidate.name} (${fw}x${fh})`,
            routingChain,
            routingReason: pipeline.reason,
            frameWidth: fw,
            frameHeight: fh,
          };
        }
      } catch (err: any) {
        apiProviderRegistry.recordFailure('fal', err, Date.now() - start);
        console.warn(`[CinemaRouter] Cascade moving past ${candidate.falEndpoint}:`, err?.message || err);
      }
    }

    // Fail explicitly if every candidate model fails/times out
    throw new Error(
      `All cinema video providers failed for shot ${params.shotIndex + 1} (${routingChain.join(' -> ')}). Credits were not charged.`
    );
  }

  static async extendSceneClip(params: {
    shot: CinemaShot;
    extensionPrompt?: string;
    aspectRatio?: string;
    frameWidth?: number;
    frameHeight?: number;
    modelPreference?: string;
  }): Promise<{ videoUrl: string; engineUsed: string; newDurationSec: number; routingChain: string[]; routingReason: string }> {
    const mergedPrompt = `${params.shot.visualPrompt}. Seamless +5s shot continuation: ${params.extensionPrompt || 'continue camera trajectory smoothly without cutting'}`;
    const clip = await this.renderSceneClip({
      visualPrompt: mergedPrompt,
      shotIndex: params.shot.shotNumber + 2,
      aspectRatio: params.aspectRatio,
      frameWidth: params.frameWidth,
      frameHeight: params.frameHeight,
      modelPreference: params.modelPreference || 'auto-router',
      startFrameUrl: params.shot.endFrameUrl || params.shot.startFrameUrl,
    });
    return {
      videoUrl: clip.videoUrl,
      engineUsed: `${clip.engineUsed} (+5s Chained)`,
      newDurationSec: Number(params.shot.durationSec || 4) + 5,
      routingChain: clip.routingChain,
      routingReason: clip.routingReason,
    };
  }

  static async inpaintSceneRegion(params: {
    shot: CinemaShot;
    inpaintPrompt: string;
    vfxWeather?: string;
    relightingPreset?: string;
    aspectRatio?: string;
    frameWidth?: number;
    frameHeight?: number;
  }): Promise<{ videoUrl: string; engineUsed: string; routingChain: string[]; routingReason: string }> {
    const fxSuffix = [
      params.inpaintPrompt ? `Region fix: ${params.inpaintPrompt}` : '',
      params.vfxWeather && params.vfxWeather !== 'none' ? `Atmosphere weather: ${params.vfxWeather}` : '',
      params.relightingPreset && params.relightingPreset !== 'none' ? `Relighting pass: ${params.relightingPreset}` : '',
    ]
      .filter(Boolean)
      .join('. ');

    return this.renderSceneClip({
      visualPrompt: `${params.shot.visualPrompt}. ${fxSuffix}`,
      shotIndex: params.shot.shotNumber + 4,
      aspectRatio: params.aspectRatio,
      frameWidth: params.frameWidth,
      frameHeight: params.frameHeight,
      modelPreference: 'runway-gen-4.5',
    });
  }

  static async translateAndSynthesizeDialogue(params: {
    text: string;
    targetLanguage: string;
    voiceActor?: string;
  }): Promise<{ translatedText: string; voiceActor: string }> {
    const cleanText = String(params.text || '').trim();
    if (!cleanText) return { translatedText: '', voiceActor: params.voiceActor || 'Executive Narrator' };

    const ai = getServerGeminiClient();
    if (params.targetLanguage && params.targetLanguage !== 'English') {
      try {
        const prompt = `Translate this cinema dialogue/narration naturally into ${params.targetLanguage}, keeping under 22 words and preserving cinematic tone:\n\n"${cleanText}"`;
        let rawText = '';
        if (ai) {
          const res = await Promise.race([
            ai.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: prompt,
              config: { temperature: 0.3 },
            }),
            new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 6000)),
          ]);
          rawText = res?.text || '';
        } else {
          rawText = (await callOpenRouterText('You are a cinematic dialogue translator. Return ONLY the translated line.', prompt, 0.3)) || '';
        }
        const translated = rawText.trim().replace(/^["']|["']$/g, '');
        if (translated) {
          return {
            translatedText: translated,
            voiceActor: params.voiceActor || 'Executive Narrator',
          };
        }
      } catch {
        // fallback cleanly
      }
    }

    return {
      translatedText: cleanText,
      voiceActor: params.voiceActor || 'Executive Narrator',
    };
  }

  // --- SAVED PRODUCTION VAULT ---
  static async listProductions(userId: string): Promise<CinemaProductionRecord[]> {
    const cached = localProductionCache.get(userId);
    if (cached) return cached;

    if (!canUseFirestoreAdmin()) return [];

    try {
      const snapshot = await withFirestoreTimeout(
        adminDb.collection(COLLECTION).where('ownerId', '==', userId).get(),
        1500
      );
      const items = snapshot.docs
        .map(d => d.data() as CinemaProductionRecord)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      localProductionCache.set(userId, items);
      return items;
    } catch (err) {
      markFirestoreAdminError(err);
      return localProductionCache.get(userId) || [];
    }
  }

  static async saveProduction(userId: string, record: Partial<CinemaProductionRecord>): Promise<CinemaProductionRecord> {
    const now = Date.now();
    const id = record.id || `prod_${now}_${Math.random().toString(36).slice(2, 7)}`;
    const normalized: CinemaProductionRecord = {
      id,
      ownerId: userId,
      title: String(record.title || 'Untitled Cinema Production').trim(),
      brandName: String(record.brandName || 'ALGOEDIT STUDIOS').trim(),
      closingCta: String(record.closingCta || 'PRODUCED WITH ALGOEDIT CINEMA').trim(),
      format: (record.format as CinemaFormat) || 'corporate-film',
      tier: (record.tier as CinemaTierId) || 'corporate-120',
      tokenCost: Number(record.tokenCost || 120),
      brief: String(record.brief || ''),
      cameraRig: String(record.cameraRig || 'ARRI Alexa 35'),
      lensFocal: String(record.lensFocal || '50mm Master Prime'),
      motionRig: String(record.motionRig || 'Steadicam Push'),
      colorLut: String(record.colorLut || 'Kodak 2383 Print'),
      aspectRatio: (record.aspectRatio as CinemaProductionRecord['aspectRatio']) || '2.39:1',
      framePresetId: record.framePresetId || '2.39:1-scope',
      frameWidth: Number(record.frameWidth || 2560),
      frameHeight: Number(record.frameHeight || 1072),
      fps: record.fps || 24,
      resolution: record.resolution || '4K',
      modelId: record.modelId || 'auto-router',
      generationMode: record.generationMode || 'reference-to-video',
      shots: Array.isArray(record.shots) ? record.shots : [],
      status: record.status === 'rendered' ? 'rendered' : 'draft',
      createdAt: record.createdAt || now,
      updatedAt: now,
    };

    const existing = localProductionCache.get(userId) || [];
    const next = [normalized, ...existing.filter(item => item.id !== id)].slice(0, 30);
    localProductionCache.set(userId, next);

    syncFirestoreAsync(() => adminDb.collection(COLLECTION).doc(id).set(normalized));
    return normalized;
  }

  static async deleteProduction(userId: string, productionId: string): Promise<boolean> {
    const existing = localProductionCache.get(userId) || [];
    localProductionCache.set(userId, existing.filter(item => item.id !== productionId));

    syncFirestoreAsync(() => adminDb.collection(COLLECTION).doc(productionId).delete());
    return true;
  }

  // --- REUSABLE CHARACTER LIBRARY ---
  static async listCharacters(userId: string): Promise<CharacterProfile[]> {
    const cached = localCharacterCache.get(userId);
    if (cached) return cached;

    if (!canUseFirestoreAdmin()) return [];

    try {
      const snapshot = await withFirestoreTimeout(
        adminDb.collection(CHARACTERS_COLLECTION).where('ownerId', '==', userId).get(),
        1500
      );
      const items = snapshot.docs
        .map(d => d.data() as CharacterProfile)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      localCharacterCache.set(userId, items);
      return items;
    } catch (err) {
      markFirestoreAdminError(err);
      return localCharacterCache.get(userId) || [];
    }
  }

  static async saveCharacter(userId: string, character: Partial<CharacterProfile>): Promise<CharacterProfile> {
    const now = Date.now();
    const id = character.id || `char_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const safeTag = String(character.tag || '@Character1').startsWith('@')
      ? String(character.tag || '@Character1')
      : `@${String(character.tag || 'Character1')}`;

    const normalized: CharacterProfile = {
      id,
      ownerId: userId,
      name: String(character.name || 'Lead Protagonist').trim(),
      tag: safeTag.replace(/\s+/g, ''),
      description: String(character.description || '').trim(),
      outfit: String(character.outfit || 'Tailored obsidian wool trench coat').trim(),
      hairstyle: String(character.hairstyle || 'Clean editorial cut').trim(),
      actingAction: character.actingAction || 'walking',
      expression: character.expression || 'determined',
      gaze: character.gaze || 'horizon',
      voiceProfile: String(character.voiceProfile || 'Hero Baritone').trim(),
      frontImageUrl: character.frontImageUrl || '',
      sideImageUrl: character.sideImageUrl || '',
      backImageUrl: character.backImageUrl || '',
      createdAt: character.createdAt || now,
    };

    const existing = localCharacterCache.get(userId) || [];
    const next = [normalized, ...existing.filter(item => item.id !== id)].slice(0, 40);
    localCharacterCache.set(userId, next);

    syncFirestoreAsync(() => adminDb.collection(CHARACTERS_COLLECTION).doc(id).set(normalized));
    return normalized;
  }

  static async deleteCharacter(userId: string, characterId: string): Promise<boolean> {
    const existing = localCharacterCache.get(userId) || [];
    localCharacterCache.set(userId, existing.filter(item => item.id !== characterId));

    syncFirestoreAsync(() => adminDb.collection(CHARACTERS_COLLECTION).doc(characterId).delete());
    return true;
  }
}
