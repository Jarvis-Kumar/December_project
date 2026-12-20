import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Clapperboard,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Download,
  Volume2,
  VolumeX,
  Maximize2,
  CheckCircle2,
  Coins,
  FolderPlus,
  Trash2,
  Sparkles,
  Camera,
  Film,
  Loader2,
  Plus,
  Upload,
  Video,
  Image as ImageIcon,
  ChevronDown,
  X,
  Music,
  Brush,
  Info,
  RefreshCw,
  PlusCircle,
  Archive,
  UserCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { Asset, User, PreloadedAssetState, OnNavigateType } from '../types';
import { authFetch } from '../utils/auth';
import {
  CINEMA_PRODUCTION_TIERS,
  CINEMA_STARTER_BRIEFS,
  CINEMA_MODEL_OPTIONS,
  CINEMA_FRAME_PRESETS,
  type CinemaFormat,
  type CinemaTierId,
  type CinemaShot,
  type CinemaProductionRecord,
  type GenerationMode,
  type CinemaModelId,
  type FrameSizePresetId,
  type VisualReferenceAsset,
  type CharacterProfile,
} from '../services/cinemaStudioTypes';
import { TokenPricing } from '../services/tokenPricingConfig';
import { useToast } from './ui/Toast';
import CharacterStudioPanel from './cinema/CharacterStudioPanel';
import VfxInpaintPanel from './cinema/VfxInpaintPanel';

interface CinemaDirectorStudioProps {
  user: User | null;
  onNavigate: OnNavigateType;
  requireSignIn: () => boolean;
  userTokens: number;
  hasTokens: (amount: number) => boolean;
  deductTokens: (amount: number, description?: string) => boolean;
  onMediaGenerated: (name: string, type: Asset['type'], size: number, url: string) => void;
  preloadedAssetState?: PreloadedAssetState | null;
}

const GENERATION_MODES: { id: GenerationMode; label: string }[] = [
  { id: 'text-to-video', label: 'Text-to-Video' },
  { id: 'image-to-video', label: 'Image-to-Video' },
  { id: 'reference-to-video', label: 'Reference-to-Video' },
  { id: 'motion-transfer', label: 'Motion Transfer' },
];

const FORMAT_OPTIONS: { id: CinemaFormat; label: string }[] = [
  { id: 'corporate-film', label: 'Corporate Brand Film' },
  { id: 'feature-film', label: 'Feature Cinema / Trailer' },
  { id: 'commercial-spot', label: 'Broadcast Commercial' },
  { id: 'product-launch', label: 'Flagship Product Reveal' },
  { id: 'documentary', label: 'Executive Documentary' },
];

const RIG_MOTIONS = ['Pan', 'Dolly Push', 'Orbit', 'Crane', 'FPV Drone', 'Handheld'];
const LENS_OPTIONS = ['24mm Wide', '35mm Anamorphic', '85mm Portrait'];
const COLOR_LUTS = [
  { id: 'Golden Hour', cssFilter: 'contrast(1.1) saturate(1.22) sepia(0.16) brightness(1.01)' },
  { id: 'Cyberpunk Neon', cssFilter: 'contrast(1.22) saturate(1.38) hue-rotate(-14deg) brightness(0.95)' },
  { id: 'Film Noir', cssFilter: 'grayscale(0.95) contrast(1.32) brightness(0.92)' },
  { id: 'Teal & Orange', cssFilter: 'contrast(1.16) saturate(1.18) hue-rotate(-6deg) brightness(0.95)' },
  { id: 'Corporate Clean Neutral', cssFilter: 'contrast(1.06) saturate(1.04) brightness(1.02)' },
];
const ASPECT_OPTIONS: { id: CinemaProductionRecord['aspectRatio']; label: string }[] = [
  { id: '2.39:1', label: '2.39:1' },
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' },
  { id: '1:1', label: '1:1' },
  { id: '4:3', label: '4:3' },
];
const VOICE_ACTORS = ['Executive Narrator', 'Hero Baritone', 'Lead Alto', 'Documentary Sage'];

type SubjectSlotKey = '@Subject1' | '@Subject2' | '@Product';

const SUBJECT_SLOT_DEFS: { tag: SubjectSlotKey; title: string; subtitle: string }[] = [
  { tag: '@Subject1', title: '@Subject1', subtitle: 'Lead Actor / Face' },
  { tag: '@Subject2', title: '@Subject2', subtitle: 'Co-Star / Outfit' },
  { tag: '@Product', title: '@Product', subtitle: 'Prototype / Logo' },
];

const deriveAspectFromDimensions = (w: number, h: number): CinemaProductionRecord['aspectRatio'] => {
  const ratio = Math.max(320, w) / Math.max(320, h);
  if (ratio >= 2.05) return '2.39:1';
  if (ratio <= 0.72) return '9:16';
  if (Math.abs(ratio - 1) <= 0.08) return '1:1';
  if (Math.abs(ratio - 4 / 3) <= 0.1) return '4:3';
  return '16:9';
};

const formatSmpte = (seconds: number, fps = 24): string => {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * fps);
  return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
};

const CinemaDirectorStudio: React.FC<CinemaDirectorStudioProps> = ({
  user,
  onNavigate,
  requireSignIn,
  userTokens,
  hasTokens,
  deductTokens,
  onMediaGenerated,
  preloadedAssetState,
}) => {
  const { showToast } = useToast();

  // Left Sidebar 3 Tabs
  const [sidebarTab, setSidebarTab] = useState<'script' | 'refs' | 'camera'>('script');

  // Production Metadata State
  const initialStarter = CINEMA_STARTER_BRIEFS[0];
  const [selectedPresetId, setSelectedPresetId] = useState(initialStarter.id);
  const [format, setFormat] = useState<CinemaFormat>(initialStarter.format);
  const [selectedTierId, setSelectedTierId] = useState<CinemaTierId>('corporate-120');
  const [generationMode, setGenerationMode] = useState<GenerationMode>('reference-to-video');
  const [modelId, setModelId] = useState<CinemaModelId>('auto-router');
  const [title, setTitle] = useState(initialStarter.title);
  const [brandName, setBrandName] = useState(initialStarter.brandName);
  const [closingCta, setClosingCta] = useState(initialStarter.closingCta);
  const [brief, setBrief] = useState(preloadedAssetState?.prompt || initialStarter.brief);

  // Camera, Frame Size & Audio State (Tab 3)
  const initialFramePreset =
    CINEMA_FRAME_PRESETS.find(p => p.aspectRatio === initialStarter.aspectRatio) || CINEMA_FRAME_PRESETS[0];
  const [motionRig, setMotionRig] = useState('Dolly Push');
  const [cameraSpeed, setCameraSpeed] = useState(5);
  const [lensFocal, setLensFocal] = useState('35mm Anamorphic');
  const [colorLut, setColorLut] = useState('Golden Hour');
  const [aspectRatio, setAspectRatio] = useState<CinemaProductionRecord['aspectRatio']>(initialFramePreset.aspectRatio);
  const [framePresetId, setFramePresetId] = useState<FrameSizePresetId>(initialFramePreset.id);
  const [frameWidth, setFrameWidth] = useState<number>(initialFramePreset.width);
  const [frameHeight, setFrameHeight] = useState<number>(initialFramePreset.height);
  const [autoFoleyEnabled, setAutoFoleyEnabled] = useState(true);
  const [voiceActor, setVoiceActor] = useState(VOICE_ACTORS[0]);
  const [globalAudioTrack, setGlobalAudioTrack] = useState<{ name: string; dataUrl: string } | null>(null);
  const [isCalibratingOptics, setIsCalibratingOptics] = useState(false);
  const [autoRoutePreview, setAutoRoutePreview] = useState<{
    rankedModels: { id: string; name: string; falEndpoint: string }[];
    reason: string;
    falAspectRatio: string;
  } | null>(null);

  // Visual Refs (Tab 2): 3 Subject/Product Locks with Consistency Sliders, Motion Clip, Style Anchor
  const [subjectSlots, setSubjectSlots] = useState<
    Record<SubjectSlotKey, { dataUrl: string; fileName: string; strength: number } | null>
  >({
    '@Subject1': null,
    '@Subject2': null,
    '@Product': null,
  });
  const [motionClip, setMotionClip] = useState<{
    dataUrl: string;
    fileName: string;
    mode: 'camera-transfer' | 'choreography-transfer';
  } | null>(null);
  const [styleAnchor, setStyleAnchor] = useState<{ dataUrl: string; fileName: string } | null>(null);

  // 4-Shot Storyboard & Render State
  const [shots, setShots] = useState<CinemaShot[]>([]);
  const [activeShotIdx, setActiveShotIdx] = useState(0);
  const [editingShotModalOpen, setEditingShotModalOpen] = useState(false);
  const [dragShotIdx, setDragShotIdx] = useState<number | null>(null);
  const [isDrafting, setIsDrafting] = useState(false);
  const [isProducingReel, setIsProducingReel] = useState(false);
  const [reshootingShotId, setReshootingShotId] = useState<string | null>(null);
  const [extendingShotId, setExtendingShotId] = useState<string | null>(null);
  const [isInpainting, setIsInpainting] = useState(false);
  const [productionId, setProductionId] = useState<string | null>(null);

  // Modals & Drawers (keeps 100vh stage clutter-free)
  const [showVaultDrawer, setShowVaultDrawer] = useState(false);
  const [showCharacterModal, setShowCharacterModal] = useState(false);
  const [showVfxModal, setShowVfxModal] = useState(false);
  const [showSettlementTooltip, setShowSettlementTooltip] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    mode: '4k-master' | '480p-preview';
    creditCost: number;
  }>({ open: false, mode: '4k-master', creditCost: 120 });

  // Vault & Character Library
  const [vaultProductions, setVaultProductions] = useState<CinemaProductionRecord[]>([]);
  const [isLoadingVault, setIsLoadingVault] = useState(false);
  const [isSavingVault, setIsSavingVault] = useState(false);
  const [characters, setCharacters] = useState<CharacterProfile[]>([]);
  const [isLoadingCharacters, setIsLoadingCharacters] = useState(false);

  // Monitor Playback & Export State
  const [isPlayingReel, setIsPlayingReel] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [showSafeGuides, setShowSafeGuides] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [clipCurrentTime, setClipCurrentTime] = useState(0);
  const [isExportingMaster, setIsExportingMaster] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const monitorContainerRef = useRef<HTMLDivElement | null>(null);
  const subjectInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const motionInputRef = useRef<HTMLInputElement | null>(null);
  const styleInputRef = useRef<HTMLInputElement | null>(null);
  const firstFrameInputRef = useRef<HTMLInputElement | null>(null);
  const lastFrameInputRef = useRef<HTMLInputElement | null>(null);
  const audioMp3InputRef = useRef<HTMLInputElement | null>(null);
  const shotStartInputRef = useRef<HTMLInputElement | null>(null);
  const shotEndInputRef = useRef<HTMLInputElement | null>(null);

  const activeTier = useMemo(
    () => CINEMA_PRODUCTION_TIERS.find(t => t.id === selectedTierId) || CINEMA_PRODUCTION_TIERS[1],
    [selectedTierId]
  );

  const activeLutConfig = useMemo(
    () => COLOR_LUTS.find(l => l.id === colorLut) || COLOR_LUTS[0],
    [colorLut]
  );

  const renderedShotsCount = useMemo(
    () => shots.filter(s => s.status === 'ready' && !!s.videoUrl).length,
    [shots]
  );

  const currentShot = shots[activeShotIdx] || null;

  const hasSubjectRefs = useMemo(
    () => Boolean(subjectSlots['@Subject1'] || subjectSlots['@Subject2'] || subjectSlots['@Product'] || styleAnchor),
    [subjectSlots, styleAnchor]
  );

  const hasAudioOrDialogue = useMemo(
    () => Boolean(autoFoleyEnabled || globalAudioTrack || currentShot?.dialogueText),
    [autoFoleyEnabled, globalAudioTrack, currentShot?.dialogueText]
  );

  // Live Fal.ai Smart Model Auto-Router preview based on user inputs, refs, & frame size
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await authFetch('/api/cinema/route-preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visualPrompt: brief,
            generationMode,
            modelPreference: modelId,
            qualityMode: '4K',
            hasStartFrame: Boolean(currentShot?.startFrameUrl),
            hasEndFrame: Boolean(currentShot?.endFrameUrl),
            hasMotionRef: Boolean(motionClip?.dataUrl),
            hasSubjectRefs,
            hasAudioOrDialogue,
            frameWidth,
            frameHeight,
          }),
        });
        const data = await res.json();
        if (res.ok && Array.isArray(data?.rankedModels)) {
          setAutoRoutePreview({
            rankedModels: data.rankedModels,
            reason: data.reason || '',
            falAspectRatio: data.falAspectRatio || aspectRatio,
          });
        }
      } catch {
        // non-blocking
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [
    brief,
    generationMode,
    modelId,
    frameWidth,
    frameHeight,
    aspectRatio,
    hasSubjectRefs,
    hasAudioOrDialogue,
    motionClip?.dataUrl,
    currentShot?.startFrameUrl,
    currentShot?.endFrameUrl,
  ]);

  // Dynamic @tags auto-populated from uploaded visual references
  const activeReferenceTags = useMemo(() => {
    const tags: string[] = [];
    (Object.keys(subjectSlots) as SubjectSlotKey[]).forEach(tag => {
      if (subjectSlots[tag]) tags.push(tag);
    });
    if (styleAnchor) tags.push('@LocationA');
    if (motionClip) tags.push('@MotionRef');
    // Always surface helpful starter tags if none uploaded yet so users know syntax
    if (tags.length === 0) return ['@Subject1', '@Product', '@LocationA'];
    return tags;
  }, [subjectSlots, styleAnchor, motionClip]);

  // Bootstrap initial 4-shot storyboard
  useEffect(() => {
    let cancelled = false;
    const initStoryboard = async () => {
      try {
        const res = await authFetch('/api/cinema/storyboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: initialStarter.title,
            brandName: initialStarter.brandName,
            closingCta: initialStarter.closingCta,
            brief: preloadedAssetState?.prompt || initialStarter.brief,
            format: initialStarter.format,
            tier: 'corporate-120',
            cameraRig: 'ARRI Alexa 35',
            lensFocal: '35mm Anamorphic',
            motionRig: 'Dolly Push',
            colorLut: 'Golden Hour',
          }),
        });
        const data = await res.json();
        if (!cancelled && Array.isArray(data?.shots)) {
          setShots(data.shots.slice(0, 4));
          setActiveShotIdx(0);
        }
      } catch {
        // fallback handled cleanly
      }
    };
    initStoryboard();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load Vault & Characters
  const fetchVaultProductions = useCallback(async () => {
    if (!user?.uid) {
      setVaultProductions([]);
      return;
    }
    setIsLoadingVault(true);
    try {
      const res = await authFetch(`/api/cinema/productions?userId=${encodeURIComponent(user.uid)}`);
      const data = await res.json();
      if (Array.isArray(data?.productions)) setVaultProductions(data.productions);
    } catch {
      // ignore
    } finally {
      setIsLoadingVault(false);
    }
  }, [user?.uid]);

  const fetchCharacters = useCallback(async () => {
    if (!user?.uid) {
      setCharacters([]);
      return;
    }
    setIsLoadingCharacters(true);
    try {
      const res = await authFetch(`/api/cinema/characters?userId=${encodeURIComponent(user.uid)}`);
      const data = await res.json();
      if (Array.isArray(data?.characters)) setCharacters(data.characters);
    } catch {
      // ignore
    } finally {
      setIsLoadingCharacters(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    fetchVaultProductions();
    fetchCharacters();
  }, [fetchVaultProductions, fetchCharacters]);

  const applyFramePreset = (presetId: FrameSizePresetId) => {
    setFramePresetId(presetId);
    const preset = CINEMA_FRAME_PRESETS.find(p => p.id === presetId);
    if (!preset) return;
    if (presetId !== 'custom') {
      setFrameWidth(preset.width);
      setFrameHeight(preset.height);
      setAspectRatio(preset.aspectRatio);
    }
  };

  const handleCustomFrameChange = (nextWidth: number, nextHeight: number) => {
    const clampedW = Math.max(320, Math.min(3840, Math.round(nextWidth || 1920)));
    const clampedH = Math.max(320, Math.min(3840, Math.round(nextHeight || 1080)));
    setFramePresetId('custom');
    setFrameWidth(clampedW);
    setFrameHeight(clampedH);
    setAspectRatio(deriveAspectFromDimensions(clampedW, clampedH));
  };

  // Preset Dropdown Change
  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const found = CINEMA_STARTER_BRIEFS.find(s => s.id === presetId);
    if (!found) return;
    setFormat(found.format);
    setTitle(found.title);
    setBrandName(found.brandName);
    setClosingCta(found.closingCta);
    setBrief(found.brief);
    const matchedFrame = CINEMA_FRAME_PRESETS.find(p => p.aspectRatio === found.aspectRatio) || CINEMA_FRAME_PRESETS[0];
    setFramePresetId(matchedFrame.id);
    setFrameWidth(matchedFrame.width);
    setFrameHeight(matchedFrame.height);
    setAspectRatio(matchedFrame.aspectRatio);
    setIsPlayingReel(false);
    showToast(`Loaded "${found.label}" preset.`, 'info');
  };

  // Insert @tag into Director's Brief
  const insertTagIntoBrief = (tag: string) => {
    const clean = tag.startsWith('@') ? tag : `@${tag}`;
    setBrief(prev => (prev.includes(clean) ? prev : `${prev.trim()} ${clean}`.trim()));
  };

  // Read Image File to DataURL helper
  const readFileAsDataUrl = (file: File, cb: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') cb(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Subject Slot Drop/Pick Handler
  const handleSubjectFile = (tag: SubjectSlotKey, file?: File | null) => {
    if (!file) return;
    readFileAsDataUrl(file, url => {
      setSubjectSlots(prev => ({
        ...prev,
        [tag]: { dataUrl: url, fileName: file.name, strength: prev[tag]?.strength ?? 85 },
      }));
      setGenerationMode('reference-to-video');
      showToast(`Locked ${tag} consistency anchor.`, 'success');
    });
  };

  // Motion Clip Drop/Pick Handler
  const handleMotionFile = (file?: File | null) => {
    if (!file) return;
    readFileAsDataUrl(file, url => {
      setMotionClip({ dataUrl: url, fileName: file.name, mode: 'camera-transfer' });
      setGenerationMode('motion-transfer');
      showToast(`Attached "${file.name}" for Motion Transfer.`, 'success');
    });
  };

  // Style / Environment Anchor Handler
  const handleStyleFile = (file?: File | null) => {
    if (!file) return;
    readFileAsDataUrl(file, url => {
      setStyleAnchor({ dataUrl: url, fileName: file.name });
      showToast('Locked Environment / Style anchor (@LocationA).', 'success');
    });
  };

  // Keyframe Start / End Anchor Handler (syncs with active shot)
  const handleActiveShotFrame = (key: 'startFrameUrl' | 'endFrameUrl', file?: File | null) => {
    if (!file || !currentShot) return;
    readFileAsDataUrl(file, url => {
      setShots(prev => prev.map((s, idx) => (idx === activeShotIdx ? { ...s, [key]: url } : s)));
      showToast(`Updated Shot 0${currentShot.shotNumber} ${key === 'startFrameUrl' ? 'First Frame' : 'Last Frame'}.`, 'success');
    });
  };

  // Auto-Split Brief into 4 Scenes
  const handleAutoSplitStoryboard = async () => {
    if (!brief.trim()) {
      showToast("Enter a Director's Brief to split into 4 scenes.", 'error');
      return;
    }
    setIsDrafting(true);
    setIsPlayingReel(false);
    try {
      const res = await authFetch('/api/cinema/storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          brandName,
          closingCta,
          brief,
          format,
          tier: 'corporate-120', // 4 structured shots
          cameraRig: 'ARRI Alexa 35',
          lensFocal,
          motionRig,
          colorLut,
          generationMode,
          referenceTags: activeReferenceTags,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.shots)) throw new Error(data?.error || 'Split failed.');
      setShots(data.shots.slice(0, 4));
      setActiveShotIdx(0);
      showToast('Auto-split brief into 4 synchronized cinema scenes.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Could not split brief into scenes.', 'error');
    } finally {
      setIsDrafting(false);
    }
  };

  // AI Director Auto-Calibrate Optics
  const handleAiDirectorOptics = async () => {
    setIsCalibratingOptics(true);
    try {
      const res = await authFetch('/api/cinema/ai-director', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief, format }),
      });
      const data = await res.json();
      if (data?.recommendation) {
        const rec = data.recommendation;
        if (LENS_OPTIONS.includes(rec.lensFocal)) setLensFocal(rec.lensFocal);
        if (COLOR_LUTS.some(l => l.id === rec.colorLut)) setColorLut(rec.colorLut);
        if (ASPECT_OPTIONS.some(a => a.id === rec.aspectRatio)) {
          const matchedFrame = CINEMA_FRAME_PRESETS.find(p => p.aspectRatio === rec.aspectRatio);
          if (matchedFrame) {
            setFramePresetId(matchedFrame.id);
            setFrameWidth(matchedFrame.width);
            setFrameHeight(matchedFrame.height);
          }
          setAspectRatio(rec.aspectRatio);
        }
        showToast('AI Director calibrated lens, LUT & frame size from brief.', 'success');
      }
    } catch {
      showToast('AI Director calibration unavailable right now.', 'error');
    } finally {
      setIsCalibratingOptics(false);
    }
  };

  // Produce Reel (480p Draft = 15 Credits OR Render in 4K = 120 Credits)
  const executeProductionRun = async (mode: '4k-master' | '480p-preview', creditCost: number) => {
    setConfirmModal(prev => ({ ...prev, open: false }));
    if (!requireSignIn()) return;
    if (!brief.trim()) {
      showToast("Provide a Director's Brief before rendering.", 'error');
      return;
    }
    if (!hasTokens(creditCost)) return;

    setIsProducingReel(true);
    setIsPlayingReel(false);

    try {
      let workingShots = shots;
      if (workingShots.length === 0) {
        const sbRes = await authFetch('/api/cinema/storyboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            brandName,
            closingCta,
            brief,
            format,
            tier: 'corporate-120',
            lensFocal,
            motionRig,
            colorLut,
            generationMode,
            referenceTags: activeReferenceTags,
          }),
        });
        const sbData = await sbRes.json();
        workingShots = (sbData?.shots || []).slice(0, 4);
      }

      const subjectRefImage =
        subjectSlots['@Subject1']?.dataUrl ||
        subjectSlots['@Subject2']?.dataUrl ||
        subjectSlots['@Product']?.dataUrl ||
        styleAnchor?.dataUrl;

      const consistencyNotes = (Object.keys(subjectSlots) as SubjectSlotKey[])
        .filter(k => !!subjectSlots[k])
        .map(k => `${k} lock ${subjectSlots[k]!.strength}%`)
        .join(', ');

      const payloadShots: CinemaShot[] = workingShots.map(s => ({
        ...s,
        visualPrompt: consistencyNotes
          ? `${s.visualPrompt} [Reference Lock: ${consistencyNotes}${autoFoleyEnabled ? ', Auto-Foley Sync' : ''}]`
          : s.visualPrompt,
        startFrameUrl: s.startFrameUrl || subjectRefImage,
        motionRefUrl: s.motionRefUrl || motionClip?.dataUrl,
        voiceActor,
        scoreIntensity: (autoFoleyEnabled ? 'balanced' : 'none') as CinemaShot['scoreIntensity'],
        status: 'rendering' as const,
      }));
      setShots(payloadShots);

      const produceRes = await authFetch('/api/cinema/produce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shots: payloadShots,
          aspectRatio,
          frameWidth,
          frameHeight,
          generationMode,
          hasSubjectRefs,
          hasAudioOrDialogue,
          modelPreference: modelId,
          qualityMode: mode === '480p-preview' ? '480p-preview' : '4K',
        }),
      });
      const produceData = await produceRes.json();
      if (!produceRes.ok || !Array.isArray(produceData?.shots) || produceData.shots.length === 0) {
        throw new Error(produceData?.error || 'Clip compilation failed.');
      }

      const verifiedShots: CinemaShot[] = produceData.shots;
      if (verifiedShots.some(s => !s.videoUrl)) {
        throw new Error('Zero-glitch protection aborted settlement: missing compiled clip.');
      }

      const label =
        mode === '480p-preview'
          ? `480p Draft Preview (${frameWidth}x${frameHeight}): ${title}`
          : `4K Cinema Master (${frameWidth}x${frameHeight}, ${verifiedShots.length} Scenes): ${title}`;

      if (!deductTokens(creditCost, label)) {
        setShots(workingShots);
        return;
      }

      setShots(verifiedShots);
      setActiveShotIdx(0);
      setIsPlayingReel(true);

      if (verifiedShots[0]?.videoUrl) {
        onMediaGenerated(
          `${title || 'Cinema Production'} (${frameWidth}x${frameHeight})`,
          'video',
          verifiedShots.length * 4200000,
          verifiedShots[0].videoUrl
        );
      }

      if (user?.uid && mode === '4k-master') {
        handleSaveToVaultInternal(verifiedShots, 'rendered');
      }

      const usedEngine = verifiedShots[0]?.engineUsed || 'Fal.ai Smart Router';
      showToast(
        mode === '480p-preview'
          ? `480p Draft ready via ${usedEngine} (${creditCost} Credits).`
          : `Master Reel (${frameWidth}x${frameHeight}) compiled cleanly (${creditCost} Credits).`,
        'success'
      );
    } catch (err: any) {
      setShots(prev => prev.map(s => ({ ...s, status: s.videoUrl ? 'ready' : 'storyboarded' })));
      showToast(err?.message || 'Compilation interrupted. Zero credits charged.', 'error');
    } finally {
      setIsProducingReel(false);
    }
  };

  // Re-Shoot Single Shot (25 Credits)
  const handleReshootShot = async (shotIdx: number) => {
    const shot = shots[shotIdx];
    if (!shot || !requireSignIn()) return;
    const cost = TokenPricing.features.cinemaDirectorReshoot;
    if (!hasTokens(cost)) return;

    setReshootingShotId(shot.id);
    setShots(prev => prev.map((s, i) => (i === shotIdx ? { ...s, status: 'rendering' } : s)));
    try {
      const res = await authFetch('/api/cinema/render-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visualPrompt: shot.visualPrompt,
          shotIndex: shotIdx + Math.floor(Math.random() * 5) + 1,
          aspectRatio,
          frameWidth,
          frameHeight,
          generationMode,
          hasSubjectRefs,
          hasAudioOrDialogue: Boolean(hasAudioOrDialogue || shot.dialogueText),
          modelPreference: modelId,
          startFrameUrl: shot.startFrameUrl || subjectSlots['@Subject1']?.dataUrl,
          endFrameUrl: shot.endFrameUrl,
          motionRefUrl: motionClip?.dataUrl,
          qualityMode: '4K',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.videoUrl) throw new Error(data?.error || 'Re-shoot failed.');
      if (!deductTokens(cost, `Re-Shoot Shot 0${shot.shotNumber}`)) return;

      setShots(prev =>
        prev.map((s, i) =>
          i === shotIdx
            ? {
                ...s,
                videoUrl: data.videoUrl,
                engineUsed: data.engineUsed,
                routingChain: data.routingChain,
                routingReason: data.routingReason,
                isPreviewDraft: false,
                status: 'ready',
              }
            : s
        )
      );
      setActiveShotIdx(shotIdx);
      showToast(`Shot 0${shot.shotNumber} re-shot compiled (${cost} Credits).`, 'success');
    } catch (err: any) {
      setShots(prev => prev.map((s, i) => (i === shotIdx ? { ...s, status: s.videoUrl ? 'ready' : 'storyboarded' } : s)));
      showToast(err?.message || 'Re-shoot aborted cleanly. Zero credits charged.', 'error');
    } finally {
      setReshootingShotId(null);
    }
  };

  // +5s Extend Shot (15 Credits)
  const handleExtendShot = async (shotIdx: number) => {
    const shot = shots[shotIdx];
    if (!shot || !requireSignIn()) return;
    const cost = TokenPricing.features.cinemaExtendScene;
    if (!hasTokens(cost)) return;

    setExtendingShotId(shot.id);
    try {
      const res = await authFetch('/api/cinema/extend-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shot, aspectRatio, frameWidth, frameHeight, modelPreference: modelId }),
      });
      const data = await res.json();
      if (!res.ok || !data?.videoUrl) throw new Error(data?.error || 'Extension failed.');
      if (!deductTokens(cost, `+5s Extend Shot 0${shot.shotNumber}`)) return;

      setShots(prev =>
        prev.map((s, i) =>
          i === shotIdx
            ? {
                ...s,
                videoUrl: data.videoUrl,
                engineUsed: data.engineUsed || s.engineUsed,
                durationSec: data.newDurationSec || s.durationSec + 5,
                status: 'ready',
              }
            : s
        )
      );
      showToast(`Shot 0${shot.shotNumber} extended +5s (${cost} Credits).`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Shot extension aborted. Zero credits deducted.', 'error');
    } finally {
      setExtendingShotId(null);
    }
  };

  // VFX Region Inpaint (12 Credits)
  const handleRunInpaintFix = async (inpaintPrompt: string, maskDataUrl: string) => {
    if (!currentShot || !requireSignIn()) return;
    const cost = TokenPricing.features.cinemaInpaintFix;
    if (!hasTokens(cost)) return;

    setIsInpainting(true);
    try {
      const res = await authFetch('/api/cinema/inpaint-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shot: currentShot,
          inpaintPrompt,
          maskDataUrl,
          vfxWeather: currentShot.vfxWeather,
          relightingPreset: currentShot.relightingPreset,
          aspectRatio,
          frameWidth,
          frameHeight,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.videoUrl) throw new Error(data?.error || 'VFX inpaint failed.');
      if (!deductTokens(cost, `VFX Region Fix: Shot 0${currentShot.shotNumber}`)) return;

      setShots(prev =>
        prev.map((s, i) =>
          i === activeShotIdx ? { ...s, videoUrl: data.videoUrl, inpaintPrompt, status: 'ready' } : s
        )
      );
      setShowVfxModal(false);
      showToast(`VFX Region Fix applied to Shot 0${currentShot.shotNumber} (${cost} Credits).`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'VFX fix failed cleanly. Zero credits charged.', 'error');
    } finally {
      setIsInpainting(false);
    }
  };

  // Save to Vault
  const handleSaveToVaultInternal = async (shotsToSave: CinemaShot[], statusOverride?: 'draft' | 'rendered') => {
    if (!user?.uid) return;
    try {
      const res = await authFetch('/api/cinema/productions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.uid,
          production: {
            id: productionId || undefined,
            title,
            brandName,
            closingCta,
            format,
            tier: selectedTierId,
            tokenCost: activeTier.tokenCost,
            brief,
            cameraRig: 'ARRI Alexa 35',
            lensFocal,
            motionRig,
            colorLut,
            aspectRatio,
            framePresetId,
            frameWidth,
            frameHeight,
            fps: 24,
            resolution: '4K',
            modelId,
            generationMode,
            shots: shotsToSave,
            status: statusOverride || (renderedShotsCount > 0 ? 'rendered' : 'draft'),
          },
        }),
      });
      const data = await res.json();
      if (data?.production?.id) {
        setProductionId(data.production.id);
        fetchVaultProductions();
      }
    } catch {
      // non-blocking
    }
  };

  const handleSaveToVault = async () => {
    if (!requireSignIn() || !user?.uid) return;
    setIsSavingVault(true);
    try {
      await handleSaveToVaultInternal(shots);
      showToast('Saved to AlgoEdit Cinema Vault.', 'success');
    } finally {
      setIsSavingVault(false);
    }
  };

  const handleLoadProduction = (prod: CinemaProductionRecord) => {
    setProductionId(prod.id);
    setTitle(prod.title);
    setBrandName(prod.brandName);
    setClosingCta(prod.closingCta);
    setFormat(prod.format);
    setBrief(prod.brief);
    setLensFocal(prod.lensFocal || '35mm Anamorphic');
    setMotionRig(prod.motionRig || 'Dolly Push');
    if (COLOR_LUTS.some(l => l.id === prod.colorLut)) setColorLut(prod.colorLut);
    const loadedPreset = CINEMA_FRAME_PRESETS.find(p => p.id === prod.framePresetId || p.aspectRatio === prod.aspectRatio);
    setFramePresetId(prod.framePresetId || loadedPreset?.id || '2.39:1-scope');
    setFrameWidth(prod.frameWidth || loadedPreset?.width || 2560);
    setFrameHeight(prod.frameHeight || loadedPreset?.height || 1072);
    setAspectRatio(prod.aspectRatio || '2.39:1');
    if (prod.modelId) setModelId(prod.modelId);
    if (prod.generationMode) setGenerationMode(prod.generationMode);
    setShots((prod.shots || []).slice(0, 4));
    setActiveShotIdx(0);
    setIsPlayingReel(false);
    setShowVaultDrawer(false);
    showToast(`Loaded "${prod.title}".`, 'success');
  };

  const handleDeleteProduction = async (prodId: string) => {
    if (!user?.uid) return;
    await authFetch(`/api/cinema/productions/${encodeURIComponent(prodId)}?userId=${encodeURIComponent(user.uid)}`, {
      method: 'DELETE',
    });
    if (productionId === prodId) setProductionId(null);
    setVaultProductions(prev => prev.filter(p => p.id !== prodId));
  };

  // Drag & Drop Filmstrip Reorder
  const handleReorderShots = (fromIdx: number, toIdx: number) => {
    setShots(prev => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next.map((s, idx) => ({ ...s, shotNumber: idx + 1 }));
    });
    setActiveShotIdx(toIdx);
  };

  // Character Studio Save/Delete
  const handleSaveCharacter = async (char: Partial<CharacterProfile>) => {
    if (!user?.uid) return;
    const res = await authFetch('/api/cinema/characters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.uid, character: char }),
    });
    const data = await res.json();
    if (res.ok && data?.character) {
      await fetchCharacters();
      showToast(`Saved "${data.character.name}" (${data.character.tag}) to Character Library.`, 'success');
    }
  };

  const handleDeleteCharacter = async (charId: string) => {
    if (!user?.uid) return;
    await authFetch(`/api/cinema/characters/${encodeURIComponent(charId)}?userId=${encodeURIComponent(user.uid)}`, {
      method: 'DELETE',
    });
    setCharacters(prev => prev.filter(c => c.id !== charId));
  };

  // Monitor Playback Sync
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isPlayingReel && currentShot?.videoUrl) {
      vid.play().catch(() => {});
    } else if (!isPlayingReel) {
      vid.pause();
    }
  }, [isPlayingReel, activeShotIdx, currentShot?.videoUrl]);

  const handleSceneEnded = () => {
    if (shots.length === 0) return;
    const nextIdx = (activeShotIdx + 1) % shots.length;
    if (nextIdx === 0 && !isPlayingReel) return;
    setActiveShotIdx(nextIdx);
  };

  // Export Handlers (4K Master, 480p Draft, SRT, Script JSON)
  const handleExportMasterReel = async (quality: '4K' | '480p' = '4K') => {
    setShowExportMenu(false);
    const readyShots = shots.filter(s => s.videoUrl);
    if (readyShots.length === 0) {
      showToast('Render or draft your scenes first before exporting.', 'info');
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      const a = document.createElement('a');
      a.href = readyShots[0].videoUrl!;
      a.download = `${(title || 'cinema_master').toLowerCase().replace(/\s+/g, '_')}.mp4`;
      a.click();
      return;
    }

    setIsExportingMaster(true);
    setExportProgress(10);
    setIsPlayingReel(false);

    try {
      const maxLongSide = quality === '480p' ? 854 : 1280;
      const safeFw = Math.max(320, frameWidth);
      const safeFh = Math.max(320, frameHeight);
      const scale = maxLongSide / Math.max(safeFw, safeFh);
      const width = Math.max(240, Math.round((safeFw * scale) / 2) * 2);
      const height = Math.max(240, Math.round((safeFh * scale) / 2) * 2);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: quality === '480p' ? 1_800_000 : 4_500_000 });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise<Blob>(resolve => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });
      recorder.start(250);

      for (let i = 0; i < readyShots.length; i++) {
        const shot = readyShots[i];
        setExportProgress(Math.round(((i + 1) / readyShots.length) * 90));
        const vid = document.createElement('video');
        vid.src = shot.videoUrl!;
        vid.muted = true;
        vid.playsInline = true;
        vid.crossOrigin = 'anonymous';
        await new Promise<void>(resolve => {
          const t = setTimeout(resolve, 2200);
          vid.onloadeddata = () => {
            clearTimeout(t);
            resolve();
          };
          vid.onerror = () => {
            clearTimeout(t);
            resolve();
          };
        });
        await vid.play().catch(() => {});
        const start = performance.now();
        while (performance.now() - start < 2400 && !vid.ended) {
          ctx.save();
          ctx.filter = activeLutConfig.cssFilter;
          if (vid.readyState >= 2 && vid.videoWidth > 0) {
            const sc = Math.max(width / vid.videoWidth, height / vid.videoHeight);
            ctx.drawImage(vid, (width - vid.videoWidth * sc) / 2, (height - vid.videoHeight * sc) / 2, vid.videoWidth * sc, vid.videoHeight * sc);
          } else {
            ctx.fillStyle = '#0A0B0E';
            ctx.fillRect(0, 0, width, height);
          }
          ctx.restore();
          if (showSubtitles && (shot.dialogueText || shot.narrationCue)) {
            const yBase = height - 42;
            ctx.fillStyle = 'rgba(5, 7, 9, 0.72)';
            ctx.fillRect(width * 0.1, yBase - 22, width * 0.8, 32);
            ctx.fillStyle = '#F5F7F8';
            ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText((shot.dialogueText || shot.narrationCue).slice(0, 88), width / 2, yBase);
          }
          await new Promise(r => setTimeout(r, 33));
        }
        vid.pause();
        vid.src = '';
      }

      recorder.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(title || 'cinema_master').toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${quality.toLowerCase()}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast(`Exported ${quality} Cinema Master Reel (.webm).`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Export failed.', 'error');
    } finally {
      setIsExportingMaster(false);
      setExportProgress(0);
    }
  };

  const handleExportSrt = () => {
    setShowExportMenu(false);
    let t = 0;
    const srt = shots
      .map((s, idx) => {
        const start = t;
        const end = start + Number(s.durationSec || 4);
        t = end;
        return `${idx + 1}\n00:00:${String(start).padStart(2, '0')},000 --> 00:00:${String(end).padStart(2, '0')},000\n${s.dialogueText || s.narrationCue || s.title}\n`;
      })
      .join('\n');
    const url = URL.createObjectURL(new Blob([srt], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'cinema').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.srt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleExportScriptJson = () => {
    setShowExportMenu(false);
    const payload = { title, brandName, closingCta, format, generationMode, modelId, aspectRatio, framePresetId, frameWidth, frameHeight, lensFocal, motionRig, colorLut, brief, shots };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'cinema_script').toLowerCase().replace(/[^a-z0-9]+/g, '_')}_script.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleToggleFullscreen = () => {
    const el = monitorContainerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#0A0B0E] text-[#F5F7F8] flex flex-col p-3 sm:p-4 gap-3">
      {/* ================================================================= */}
      {/* SINGLE ULTRA-CLEAN TOP HEADER (4 ELEMENTS ONLY)                   */}
      {/* ================================================================= */}
      <header className="shrink-0 h-14 rounded-xl bg-[#0E1117] border border-[#1E2430] px-4 flex items-center justify-between gap-4">
        {/* 1. Inline Editable Project Title */}
        <div className="flex items-center gap-3 min-w-0 flex-1 max-w-lg">
          <div className="w-8 h-8 rounded-lg bg-[#161B24] border border-[#E5B869]/35 flex items-center justify-center shrink-0 text-[#E5B869]">
            <Clapperboard size={16} />
          </div>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            aria-label="Project Title"
            placeholder="Untitled Movie Production"
            className="w-full min-w-0 bg-transparent border-b border-transparent hover:border-[#2B3543] focus:border-[#E5B869] text-sm sm:text-base font-bold tracking-tight text-white outline-none py-0.5 truncate"
          />
        </div>

        {/* 2, 3, 4: Credit Balance, Save to Vault, + Add Credits */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="px-3 py-1.5 rounded-lg bg-[#141820] border border-[#232A36] flex items-center gap-2 text-xs font-mono tabular-nums whitespace-nowrap">
            <Coins size={13} className="text-[#E5B869]" />
            <span className="text-[#E5B869] font-bold">{activeTier.tokenCost} CREDITS</span>
            <span className="text-[#3A4352] hidden sm:inline">|</span>
            <span className="text-[#A8B0B7] hidden sm:inline">
              {user ? `${userTokens.toLocaleString()} Bal` : 'Guest'}
            </span>
          </div>

          <button
            onClick={handleSaveToVault}
            disabled={isSavingVault}
            className="px-3 py-1.5 rounded-lg bg-[#141820] hover:bg-[#1B212D] border border-[#232A36] hover:border-[#E5B869]/40 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {isSavingVault ? <Loader2 size={13} className="animate-spin" /> : <FolderPlus size={13} className="text-[#E5B869]" />}
            <span>Save to Vault</span>
          </button>

          <button
            onClick={() => onNavigate('pricing')}
            className="px-3 py-1.5 rounded-lg bg-[#E5B869] hover:bg-[#f0c87e] text-[#0A0B0E] text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus size={13} />
            <span>Add Credits</span>
          </button>
        </div>
      </header>

      {/* ================================================================= */}
      {/* SINGLE-SCREEN WORKSPACE BODY (LEFT 380PX + RIGHT STAGE & STRIP)   */}
      {/* ================================================================= */}
      <div className="flex-1 min-h-0 flex flex-col xl:flex-row gap-3.5">
        {/* LEFT SIDEBAR: FIXED 380PX ON DESKTOP, 3 CLEAN TABS */}
        <aside className="w-full xl:w-[380px] shrink-0 bg-[#0E1117] border border-[#1E2430] rounded-2xl p-3.5 flex flex-col gap-3 min-h-0">
          {/* 3-Tab Switcher */}
          <div className="shrink-0 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#090B0E] border border-[#1E2430]">
            {[
              { id: 'script' as const, label: '1. Script & Story' },
              { id: 'refs' as const, label: '2. Visual Refs' },
              { id: 'camera' as const, label: '3. Camera & Audio' },
            ].map(t => (
              <button
                key={t.id}
                onClick={() => setSidebarTab(t.id)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap truncate transition-colors cursor-pointer ${
                  sidebarTab === t.id
                    ? 'bg-[#E5B869] text-[#0A0B0E] font-bold'
                    : 'text-[#9AA4B2] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* TAB BODY — DESIGNED TO FIT CLEANLY WITHOUT CRAMPED SCROLL */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-3">
            {/* TAB 1: SCRIPT & STORY */}
            {sidebarTab === 'script' && (
              <div className="space-y-3">
                {/* Compact Template Preset & Production Category Dropdowns */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-mono text-[#8E98A8] mb-1">Template Preset</label>
                    <select
                      value={selectedPresetId}
                      onChange={e => handleSelectPreset(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs text-white outline-none"
                    >
                      {CINEMA_STARTER_BRIEFS.map(s => (
                        <option key={s.id} value={s.id}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono text-[#8E98A8] mb-1">Production Category</label>
                    <select
                      value={format}
                      onChange={e => setFormat(e.target.value as CinemaFormat)}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs text-white outline-none"
                    >
                      {FORMAT_OPTIONS.map(opt => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Compact Generation Mode & Cinema Engine Model */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-mono text-[#8E98A8] mb-1">Generation Mode</label>
                    <select
                      value={generationMode}
                      onChange={e => setGenerationMode(e.target.value as GenerationMode)}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs text-white outline-none"
                    >
                      {GENERATION_MODES.map(m => (
                        <option key={m.id} value={m.id}>{m.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono text-[#8E98A8] mb-1">Cinema Engine Model</label>
                    <select
                      value={modelId}
                      onChange={e => setModelId(e.target.value as CinemaModelId)}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs text-white outline-none"
                    >
                      {CINEMA_MODEL_OPTIONS.map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Live Fal.ai Smart Cascade Summary Pill */}
                {autoRoutePreview && autoRoutePreview.rankedModels.length > 0 && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#090B0E] border border-[#E5B869]/30 text-[10px] space-y-0.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[#E5B869]">
                      <span className="truncate">
                        Auto Cascade: {autoRoutePreview.rankedModels.slice(0, 3).map(m => m.name.split(' ')[0]).join(' -> ')}
                      </span>
                      <span className="text-[#8E98A8] tabular-nums shrink-0">{frameWidth}x{frameHeight}</span>
                    </div>
                    <p className="text-[#8E98A8] truncate">{autoRoutePreview.reason}</p>
                  </div>
                )}

                {/* Film Title & Studio Name side-by-side */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-mono text-[#8E98A8] mb-1">Film Title</label>
                    <input
                      type="text"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono text-[#8E98A8] mb-1">Studio Name</label>
                    <input
                      type="text"
                      value={brandName}
                      onChange={e => setBrandName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs text-white outline-none"
                    />
                  </div>
                </div>

                {/* Tall, Clean Director's Brief + Clickable @tag Pills */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-mono text-[#8E98A8]">Director&apos;s Brief</label>
                    <span className="text-[10px] font-mono text-[#E5B869]">Click tag to insert</span>
                  </div>
                  <textarea
                    rows={6}
                    value={brief}
                    onChange={e => setBrief(e.target.value)}
                    placeholder="Describe your scene story using @Subject1, @Product, and @LocationA..."
                    className="w-full px-3 py-2.5 rounded-xl bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs text-white outline-none resize-none leading-relaxed"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeReferenceTags.map(tag => (
                      <button
                        key={tag}
                        onClick={() => insertTagIntoBrief(tag)}
                        className="px-2 py-1 rounded-md bg-[#161B24] hover:bg-[#1E2533] border border-[#E5B869]/35 font-mono text-[11px] text-[#E5B869] cursor-pointer whitespace-nowrap"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Auto-Split into 4 Scenes + Vault Quick Access */}
                <div className="pt-1 space-y-2">
                  <button
                    onClick={handleAutoSplitStoryboard}
                    disabled={isDrafting || isProducingReel}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#161B24] hover:bg-[#1E2533] border border-[#E5B869]/45 text-xs font-bold text-[#E5B869] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {isDrafting ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    <span>Auto-Split into 4 Scenes</span>
                  </button>

                  <button
                    onClick={() => setShowVaultDrawer(true)}
                    className="w-full py-2 px-3 rounded-lg bg-[#090B0E] hover:bg-[#141820] border border-[#1E2430] text-[11px] font-medium text-[#9AA4B2] hover:text-white flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Archive size={12} className="text-[#E5B869]" />
                    <span>Open Saved Vault ({vaultProductions.length})</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: VISUAL REFS (MULTI-ASSET CONSISTENCY ENGINE) */}
            {sidebarTab === 'refs' && (
              <div className="space-y-3">
                {/* 1. Subject & Character Lock (3 Slots + Consistency Sliders) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono text-[#CBD3DC] font-semibold">
                      Subject &amp; Character Lock
                    </span>
                    <button
                      onClick={() => setShowCharacterModal(true)}
                      className="text-[11px] font-mono text-[#E5B869] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <UserCheck size={11} />
                      <span>Character Library</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {SUBJECT_SLOT_DEFS.map(slot => {
                      const entry = subjectSlots[slot.tag];
                      return (
                        <div
                          key={slot.tag}
                          onDragOver={e => e.preventDefault()}
                          onDrop={e => {
                            e.preventDefault();
                            handleSubjectFile(slot.tag, e.dataTransfer.files?.[0]);
                          }}
                          className="p-2 rounded-xl bg-[#090B0E] border border-[#232A36] space-y-1.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              onClick={() => subjectInputRefs.current[slot.tag]?.click()}
                              className="w-11 h-11 rounded-lg bg-[#141820] border border-dashed border-[#344052] hover:border-[#E5B869] overflow-hidden shrink-0 flex items-center justify-center cursor-pointer"
                            >
                              {entry ? (
                                <img src={entry.dataUrl} alt={slot.tag} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                              ) : (
                                <Upload size={13} className="text-[#E5B869]" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  onClick={() => insertTagIntoBrief(slot.tag)}
                                  className="text-xs font-mono font-bold text-[#E5B869] hover:underline cursor-pointer"
                                  title="Insert into brief"
                                >
                                  {slot.tag}
                                </button>
                                <span className="text-[10px] text-[#7D8794] truncate">{entry ? entry.fileName : slot.subtitle}</span>
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[10px] font-mono text-[#8E98A8] whitespace-nowrap">Lock</span>
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  value={entry?.strength ?? 85}
                                  onChange={e => {
                                    const val = Number(e.target.value);
                                    setSubjectSlots(prev =>
                                      prev[slot.tag]
                                        ? { ...prev, [slot.tag]: { ...prev[slot.tag]!, strength: val } }
                                        : prev
                                    );
                                  }}
                                  className="flex-1 accent-[#E5B869]"
                                />
                                <span className="text-[10px] font-mono text-white tabular-nums w-7 text-right">
                                  {entry?.strength ?? 85}%
                                </span>
                              </div>
                            </div>

                            {entry && (
                              <button
                                onClick={() => setSubjectSlots(prev => ({ ...prev, [slot.tag]: null }))}
                                className="p-1 text-[#7D8794] hover:text-rose-400 cursor-pointer shrink-0"
                                title="Clear"
                              >
                                <X size={13} />
                              </button>
                            )}
                          </div>
                          <input
                            ref={el => {
                              subjectInputRefs.current[slot.tag] = el;
                            }}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={e => {
                              handleSubjectFile(slot.tag, e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Reference Motion Clip (Video Upload) */}
                <div
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => {
                    e.preventDefault();
                    handleMotionFile(e.dataTransfer.files?.[0]);
                  }}
                  className="p-2.5 rounded-xl bg-[#090B0E] border border-[#232A36] space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#CBD3DC]">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Video size={12} className="text-[#E5B869]" /> Reference Motion Clip
                    </span>
                    {motionClip && (
                      <button
                        onClick={() => setMotionClip(null)}
                        className="text-[10px] text-[#7D8794] hover:text-rose-400 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {motionClip ? (
                    <div className="space-y-1.5">
                      <video src={motionClip.dataUrl} controls muted className="w-full h-20 rounded-lg object-cover bg-black" />
                      <select
                        value={motionClip.mode}
                        onChange={e =>
                          setMotionClip(prev =>
                            prev ? { ...prev, mode: e.target.value as 'camera-transfer' | 'choreography-transfer' } : null
                          )
                        }
                        className="w-full px-2 py-1 rounded bg-[#141820] border border-[#232A36] text-[11px] text-white outline-none"
                      >
                        <option value="camera-transfer">Extract Camera Trajectory</option>
                        <option value="choreography-transfer">Transfer Actor Choreography</option>
                      </select>
                    </div>
                  ) : (
                    <button
                      onClick={() => motionInputRef.current?.click()}
                      className="w-full py-2.5 rounded-lg border border-dashed border-[#344052] hover:border-[#E5B869] text-[11px] text-[#9AA4B2] hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload size={12} className="text-[#E5B869]" />
                      <span>Drop .mp4 / .mov motion clip</span>
                    </button>
                  )}
                  <input
                    ref={motionInputRef}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={e => {
                      handleMotionFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>

                {/* 3. First Frame & Last Frame Anchors */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: 'startFrameUrl' as const, label: 'First Frame', val: currentShot?.startFrameUrl, refObj: firstFrameInputRef },
                    { key: 'endFrameUrl' as const, label: 'Last Frame', val: currentShot?.endFrameUrl, refObj: lastFrameInputRef },
                  ].map(kf => (
                    <div
                      key={kf.key}
                      onDragOver={e => e.preventDefault()}
                      onDrop={e => {
                        e.preventDefault();
                        handleActiveShotFrame(kf.key, e.dataTransfer.files?.[0]);
                      }}
                      onClick={() => kf.refObj.current?.click()}
                      className="p-2 rounded-xl bg-[#090B0E] border border-[#232A36] hover:border-[#E5B869]/60 cursor-pointer flex items-center gap-2"
                    >
                      <div className="w-9 h-9 rounded-md bg-[#141820] border border-dashed border-[#344052] overflow-hidden shrink-0 flex items-center justify-center">
                        {kf.val ? (
                          <img src={kf.val} alt={kf.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon size={12} className="text-[#E5B869]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-white truncate">{kf.label}</div>
                        <div className="text-[10px] text-[#7D8794] truncate">{kf.val ? 'Locked' : 'Upload keyframe'}</div>
                      </div>
                      <input
                        ref={kf.refObj}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={e => {
                          handleActiveShotFrame(kf.key, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </div>
                  ))}
                </div>

                {/* 4. Environment / Style Reference */}
                <div
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => {
                    e.preventDefault();
                    handleStyleFile(e.dataTransfer.files?.[0]);
                  }}
                  className="p-2 rounded-xl bg-[#090B0E] border border-[#232A36] flex items-center justify-between gap-2"
                >
                  <div
                    onClick={() => styleInputRef.current?.click()}
                    className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[#141820] border border-dashed border-[#344052] overflow-hidden shrink-0 flex items-center justify-center">
                      {styleAnchor ? (
                        <img src={styleAnchor.dataUrl} alt="Environment anchor" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      ) : (
                        <Upload size={12} className="text-[#E5B869]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-white">Environment / Style Lock</div>
                      <div className="text-[10px] font-mono text-[#E5B869] truncate">
                        {styleAnchor ? `@LocationA · ${styleAnchor.fileName}` : 'Drop set or mood-board image'}
                      </div>
                    </div>
                  </div>
                  {styleAnchor && (
                    <button
                      onClick={() => setStyleAnchor(null)}
                      className="p-1 text-[#7D8794] hover:text-rose-400 cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                  <input
                    ref={styleInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      handleStyleFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            )}

            {/* TAB 3: CAMERA & AUDIO */}
            {sidebarTab === 'camera' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-[#CBD3DC] font-semibold flex items-center gap-1.5">
                    <Camera size={12} className="text-[#E5B869]" /> Camera Rig Motion
                  </span>
                  <button
                    onClick={handleAiDirectorOptics}
                    disabled={isCalibratingOptics}
                    className="px-2.5 py-1 rounded-md bg-[#161B24] border border-[#E5B869]/40 text-[10px] font-mono text-[#E5B869] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    {isCalibratingOptics ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
                    <span>AI Director</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {RIG_MOTIONS.map(rig => (
                    <button
                      key={rig}
                      onClick={() => setMotionRig(rig)}
                      className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium truncate cursor-pointer transition-colors ${
                        motionRig === rig
                          ? 'bg-[#E5B869] text-[#0A0B0E] border-[#E5B869] font-bold'
                          : 'bg-[#090B0E] border-[#232A36] text-[#A8B0B7] hover:text-white'
                      }`}
                    >
                      {rig}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-[11px] font-mono text-[#8E98A8]">
                  <span>Rig Speed</span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={cameraSpeed}
                    onChange={e => setCameraSpeed(Number(e.target.value))}
                    className="flex-1 accent-[#E5B869]"
                  />
                  <span className="text-[#E5B869] tabular-nums">{cameraSpeed}x</span>
                </div>

                {/* Lens Pills */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono text-[#8E98A8]">Cinema Lens</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {LENS_OPTIONS.map(lens => (
                      <button
                        key={lens}
                        onClick={() => setLensFocal(lens)}
                        className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium truncate cursor-pointer ${
                          lensFocal === lens
                            ? 'bg-[#E5B869]/15 border-[#E5B869] text-white'
                            : 'bg-[#090B0E] border-[#232A36] text-[#A8B0B7] hover:text-white'
                        }`}
                      >
                        {lens}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color Grade LUT */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono text-[#8E98A8]">Color Grade LUT</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {COLOR_LUTS.map(lut => (
                      <button
                        key={lut.id}
                        onClick={() => setColorLut(lut.id)}
                        className={`py-1.5 px-2.5 rounded-lg border text-left text-[11px] truncate cursor-pointer ${
                          colorLut === lut.id
                            ? 'bg-[#E5B869]/15 border-[#E5B869] text-white font-semibold'
                            : 'bg-[#090B0E] border-[#232A36] text-[#A8B0B7] hover:text-white'
                        }`}
                      >
                        {lut.id}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Frame Size Presets & Custom Dimensions */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-mono text-[#8E98A8]">Frame Size &amp; Aspect</label>
                    <span className="text-[10px] font-mono text-[#E5B869] tabular-nums">
                      {frameWidth} × {frameHeight} px ({aspectRatio})
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CINEMA_FRAME_PRESETS.map(preset => (
                      <button
                        key={preset.id}
                        onClick={() => applyFramePreset(preset.id)}
                        className={`py-1.5 px-1.5 rounded-lg border text-[10px] font-mono font-bold cursor-pointer truncate ${
                          framePresetId === preset.id
                            ? 'bg-[#E5B869] text-[#0A0B0E] border-[#E5B869]'
                            : 'bg-[#090B0E] border-[#232A36] text-[#A8B0B7] hover:text-white'
                        }`}
                        title={preset.label}
                      >
                        {preset.shortLabel}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-mono text-[#7D8794] mb-1">Frame Width (px)</label>
                      <input
                        type="number"
                        min={320}
                        max={3840}
                        step={16}
                        value={frameWidth}
                        onChange={e => handleCustomFrameChange(Number(e.target.value), frameHeight)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs font-mono text-white outline-none tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-[#7D8794] mb-1">Frame Height (px)</label>
                      <input
                        type="number"
                        min={320}
                        max={3840}
                        step={16}
                        value={frameHeight}
                        onChange={e => handleCustomFrameChange(frameWidth, Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs font-mono text-white outline-none tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Audio & Voiceover Controls */}
                <div className="pt-2.5 border-t border-[#1E2430] space-y-2.5">
                  <button
                    onClick={() => setAutoFoleyEnabled(v => !v)}
                    className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                      autoFoleyEnabled
                        ? 'bg-[#161B24] border-[#E5B869]/60 text-white'
                        : 'bg-[#090B0E] border-[#232A36] text-[#8E98A8]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold">
                      <Music size={13} className="text-[#E5B869]" />
                      Auto-Foley &amp; Cinematic Score
                    </span>
                    <span className="text-[11px] font-mono text-[#E5B869]">{autoFoleyEnabled ? 'ON' : 'OFF'}</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={voiceActor}
                      onChange={e => setVoiceActor(e.target.value)}
                      className="px-2.5 py-2 rounded-lg bg-[#090B0E] border border-[#232A36] text-xs text-white outline-none"
                    >
                      {VOICE_ACTORS.map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>

                    <button
                      onClick={() => audioMp3InputRef.current?.click()}
                      className="px-2.5 py-2 rounded-lg bg-[#090B0E] hover:bg-[#161B24] border border-[#232A36] text-xs text-[#CBD3DC] hover:text-white flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap truncate"
                    >
                      <Upload size={12} className="text-[#E5B869] shrink-0" />
                      <span className="truncate">{globalAudioTrack ? globalAudioTrack.name : 'Upload .mp3'}</span>
                    </button>
                    <input
                      ref={audioMp3InputRef}
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        readFileAsDataUrl(f, url => {
                          setGlobalAudioTrack({ name: f.name, dataUrl: url });
                          showToast(`Loaded "${f.name}" narration/lip-sync track.`, 'success');
                        });
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT STAGE: PREVIEW MONITOR + PRIMARY ACTIONS + 4-SHOT FILMSTRIP */}
        <section className="flex-1 min-w-0 flex flex-col gap-3 min-h-0">
          {/* MAIN PREVIEW STAGE */}
          <div
            ref={monitorContainerRef}
            className="flex-1 min-h-0 bg-[#07090D] border border-[#1E2430] rounded-2xl flex flex-col overflow-hidden"
          >
            {/* Monitor Spec Strip */}
            <div className="shrink-0 px-4 py-2 bg-[#0B0E14] border-b border-[#1A202B] flex items-center justify-between gap-3 text-[11px] font-mono">
              <div className="flex items-center gap-2 text-[#CBD3DC] truncate tabular-nums">
                <span className="text-[#E5B869] font-bold">
                  {currentShot ? `SHOT 0${currentShot.shotNumber} / 0${shots.length}` : 'STANDBY'}
                </span>
                <span className="text-[#3A4352]">·</span>
                <span>{frameWidth}×{frameHeight} ({aspectRatio}) · {motionRig} · {lensFocal}</span>
                <span className="text-[#3A4352] hidden sm:inline">·</span>
                <span className="hidden sm:inline text-[#E5B869]/90 truncate">
                  {currentShot?.engineUsed || autoRoutePreview?.rankedModels?.[0]?.name || colorLut}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs text-white font-bold tabular-nums">
                  {formatSmpte(clipCurrentTime + activeShotIdx * 4, 24)}
                </span>
                <button
                  onClick={() => setShowSafeGuides(v => !v)}
                  className={`px-2 py-0.5 rounded border text-[10px] cursor-pointer whitespace-nowrap ${
                    showSafeGuides ? 'border-[#E5B869]/50 text-[#E5B869] bg-[#E5B869]/10' : 'border-[#232A36] text-[#7D8794]'
                  }`}
                >
                  Guides
                </button>
                <button
                  onClick={() => setShowSubtitles(v => !v)}
                  className={`px-2 py-0.5 rounded border text-[10px] cursor-pointer whitespace-nowrap ${
                    showSubtitles ? 'border-[#E5B869]/50 text-[#E5B869] bg-[#E5B869]/10' : 'border-[#232A36] text-[#7D8794]'
                  }`}
                >
                  Subtitles
                </button>
                <button
                  onClick={handleToggleFullscreen}
                  className="p-1 rounded border border-[#232A36] text-[#A8B0B7] hover:text-white cursor-pointer"
                  title="Fullscreen"
                >
                  <Maximize2 size={12} />
                </button>
              </div>
            </div>

            {/* Dynamic Exact Frame Size Viewport */}
            <div
              className="flex-1 min-h-[210px] relative bg-[#030406] flex items-center justify-center overflow-hidden p-2"
              style={{ containerType: 'size' }}
            >
              {isProducingReel ? (
                <div className="flex flex-col items-center justify-center gap-3 text-center px-6">
                  <div className="w-12 h-12 rounded-full border-2 border-[#E5B869]/25 border-t-[#E5B869] animate-spin" />
                  <p className="text-xs font-mono text-[#E5B869] uppercase tracking-[0.18em]">
                    Compiling {shots.length}-Scene Sequence ({frameWidth}×{frameHeight})...
                  </p>
                </div>
              ) : currentShot?.videoUrl ? (
                <div
                  className="relative flex items-center justify-center bg-black overflow-hidden rounded-lg border border-[#E5B869]/25 shadow-[0_0_40px_rgba(0,0,0,0.85)]"
                  style={{
                    width: `min(100cqw, calc(100cqh * (${frameWidth} / ${frameHeight})))`,
                    height: `min(100cqh, calc(100cqw * (${frameHeight} / ${frameWidth})))`,
                  }}
                >
                  <video
                    ref={videoRef}
                    key={currentShot.id + currentShot.videoUrl}
                    src={currentShot.videoUrl}
                    muted={isMuted}
                    playsInline
                    autoPlay={isPlayingReel}
                    onEnded={handleSceneEnded}
                    onTimeUpdate={e => setClipCurrentTime(e.currentTarget.currentTime)}
                    onError={e => {
                      const el = e.currentTarget;
                      if (!el.src.includes('/videos/skyline.mp4')) el.src = '/videos/skyline.mp4';
                    }}
                    style={{ filter: activeLutConfig.cssFilter }}
                    className="w-full h-full object-cover"
                  />

                  {showSafeGuides && (
                    <div className="absolute inset-[10%] border border-white/15 pointer-events-none z-10" />
                  )}

                  {showSubtitles && (currentShot.dialogueText || currentShot.narrationCue) && (
                    <div className="absolute inset-x-6 bottom-4 z-20 flex justify-center pointer-events-none">
                      <div className="px-3.5 py-1.5 rounded-lg bg-black/75 border border-white/10 text-center max-w-xl">
                        <p className="text-xs font-medium text-[#F5F7F8]">
                          {currentShot.dialogueText || currentShot.narrationCue}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className="relative flex flex-col items-center justify-center p-6 text-center bg-[radial-gradient(circle_at_center,#141A24,#07090D)] space-y-3 rounded-lg border border-[#E5B869]/30 overflow-hidden"
                  style={{
                    width: `min(100cqw, calc(100cqh * (${frameWidth} / ${frameHeight})))`,
                    height: `min(100cqh, calc(100cqw * (${frameHeight} / ${frameWidth})))`,
                  }}
                >
                  <div className="text-[10px] font-mono text-[#8E98A8] tabular-nums">
                    FRAME LOCK · {frameWidth} × {frameHeight} ({aspectRatio})
                  </div>
                  <div className="text-[11px] font-mono uppercase tracking-[0.25em] text-[#E5B869]">
                    {brandName || 'ALGOEDIT CINEMA'}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white max-w-lg">
                    {currentShot ? currentShot.title : title}
                  </h2>
                  <p className="text-xs text-[#9AA4B2] max-w-xl line-clamp-3 leading-relaxed">
                    {currentShot ? currentShot.visualPrompt : brief}
                  </p>
                </div>
              )}
            </div>

            {/* Player Controls + Primary Render Actions directly below the Slate */}
            <div className="shrink-0 px-4 py-2.5 bg-[#0B0E14] border-t border-[#1A202B] flex flex-wrap items-center justify-between gap-3">
              {/* Transport + Export Dropdown */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setClipCurrentTime(0);
                    setActiveShotIdx(prev => (shots.length ? (prev - 1 + shots.length) % shots.length : 0));
                  }}
                  disabled={shots.length === 0}
                  className="p-1.5 rounded-lg bg-[#141820] hover:bg-[#1C2330] border border-[#232A36] text-white cursor-pointer disabled:opacity-40"
                  title="Previous Shot"
                >
                  <SkipBack size={14} />
                </button>
                <button
                  onClick={() => {
                    if (!currentShot?.videoUrl) {
                      setConfirmModal({ open: true, mode: '4k-master', creditCost: activeTier.tokenCost });
                    } else {
                      setIsPlayingReel(v => !v);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#161B24] hover:bg-[#1E2533] border border-[#2B3543] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {isPlayingReel ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
                  <span>{isPlayingReel ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  onClick={() => {
                    setClipCurrentTime(0);
                    setActiveShotIdx(prev => (shots.length ? (prev + 1) % shots.length : 0));
                  }}
                  disabled={shots.length === 0}
                  className="p-1.5 rounded-lg bg-[#141820] hover:bg-[#1C2330] border border-[#232A36] text-white cursor-pointer disabled:opacity-40"
                  title="Next Shot"
                >
                  <SkipForward size={14} />
                </button>
                <button
                  onClick={() => setIsMuted(m => !m)}
                  className="p-1.5 rounded-lg bg-[#141820] hover:bg-[#1C2330] border border-[#232A36] text-[#A8B0B7] hover:text-white cursor-pointer"
                  title={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>

                {/* Unified Export Master Reel Dropdown (hides Script JSON cleanly) */}
                <div className="relative ml-1">
                  <button
                    onClick={() => setShowExportMenu(v => !v)}
                    disabled={isExportingMaster}
                    className="px-3 py-1.5 rounded-lg bg-[#141820] hover:bg-[#1C2330] border border-[#232A36] text-xs font-semibold text-[#CBD3DC] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {isExportingMaster ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} className="text-[#E5B869]" />}
                    <span>{isExportingMaster ? `${exportProgress}%` : 'Export Master Reel'}</span>
                    <ChevronDown size={12} />
                  </button>
                  {showExportMenu && (
                    <div className="absolute left-0 bottom-10 w-52 rounded-xl bg-[#0E1117] border border-[#2B3543] shadow-2xl p-1.5 z-40 space-y-1">
                      <button
                        onClick={() => handleExportMasterReel('4K')}
                        disabled={renderedShotsCount === 0}
                        className="w-full px-3 py-1.5 rounded-lg text-left text-xs text-white hover:bg-[#18202C] flex justify-between cursor-pointer disabled:opacity-40"
                      >
                        <span>4K Master Reel</span>
                        <span className="font-mono text-[10px] text-[#E5B869]">.WEBM</span>
                      </button>
                      <button
                        onClick={() => handleExportMasterReel('480p')}
                        disabled={renderedShotsCount === 0}
                        className="w-full px-3 py-1.5 rounded-lg text-left text-xs text-[#CBD3DC] hover:bg-[#18202C] flex justify-between cursor-pointer disabled:opacity-40"
                      >
                        <span>480p Draft Reel</span>
                        <span className="font-mono text-[10px] text-[#8E98A8]">.WEBM</span>
                      </button>
                      <button
                        onClick={handleExportSrt}
                        className="w-full px-3 py-1.5 rounded-lg text-left text-xs text-[#CBD3DC] hover:bg-[#18202C] flex justify-between cursor-pointer"
                      >
                        <span>SRT Subtitles</span>
                        <span className="font-mono text-[10px] text-[#8E98A8]">.SRT</span>
                      </button>
                      <button
                        onClick={handleExportScriptJson}
                        className="w-full px-3 py-1.5 rounded-lg text-left text-xs text-[#CBD3DC] hover:bg-[#18202C] flex justify-between cursor-pointer"
                      >
                        <span>Script JSON</span>
                        <span className="font-mono text-[10px] text-[#8E98A8]">.JSON</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Primary Action Buttons: 480p Draft + Render in 4K + Info Tooltip */}
              <div className="flex items-center gap-2 relative">
                <button
                  onClick={() =>
                    setConfirmModal({
                      open: true,
                      mode: '480p-preview',
                      creditCost: TokenPricing.features.cinemaStoryboardPreview,
                    })
                  }
                  disabled={isProducingReel || isDrafting}
                  className="px-3.5 py-2 rounded-xl bg-[#141820] hover:bg-[#1C2330] border border-[#E5B869]/40 text-xs font-bold text-[#E5B869] flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <Film size={13} />
                  <span>480p Draft · {TokenPricing.features.cinemaStoryboardPreview} Credits</span>
                </button>

                <button
                  onClick={() =>
                    setConfirmModal({
                      open: true,
                      mode: '4k-master',
                      creditCost: activeTier.tokenCost,
                    })
                  }
                  disabled={isProducingReel || isDrafting}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#E5B869] via-[#F2D191] to-[#D4A24E] hover:brightness-105 text-[#0A0B0E] text-xs font-black flex items-center gap-1.5 shadow-[0_6px_24px_rgba(229,184,105,0.22)] cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {isProducingReel ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                  <span>Render in 4K · {activeTier.tokenCost} Credits</span>
                </button>

                {/* Subtle Settlement Info Tooltip */}
                <div className="relative">
                  <button
                    type="button"
                    onMouseEnter={() => setShowSettlementTooltip(true)}
                    onMouseLeave={() => setShowSettlementTooltip(false)}
                    onClick={() => setShowSettlementTooltip(v => !v)}
                    className="p-1.5 rounded-lg text-[#8E98A8] hover:text-[#E5B869] cursor-pointer"
                    aria-label="Zero-Glitch Settlement Info"
                  >
                    <Info size={15} />
                  </button>
                  {showSettlementTooltip && (
                    <div className="absolute right-0 bottom-9 w-64 p-2.5 rounded-xl bg-[#0E1117] border border-[#2B3543] shadow-xl text-[11px] text-[#CBD3DC] z-40">
                      Credits deduct only after successful clip compilation and playback verification.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* =============================================================== */}
          {/* INTERACTIVE 4-SHOT STORYBOARD FILMSTRIP (BELOW PLAYER)          */}
          {/* =============================================================== */}
          <div className="shrink-0 bg-[#0E1117] border border-[#1E2430] rounded-2xl p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-[#E5B869] font-bold">STORYBOARD FILMSTRIP</span>
                <span className="text-[#3A4352]">·</span>
                <span className="text-[#8E98A8] tabular-nums">
                  {renderedShotsCount}/{shots.length || 4} Ready · Click any shot to edit frames, +5s Extend, or Re-Shoot
                </span>
              </div>

              {currentShot && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setEditingShotModalOpen(true)}
                    className="px-2.5 py-1 rounded-lg bg-[#141820] hover:bg-[#1C2330] border border-[#232A36] text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <SlidersHorizontal size={11} className="text-[#E5B869]" />
                    <span>Edit Shot 0{currentShot.shotNumber}</span>
                  </button>
                  <button
                    onClick={() => setShowVfxModal(true)}
                    className="px-2.5 py-1 rounded-lg bg-[#141820] hover:bg-[#1C2330] border border-[#232A36] text-[11px] font-semibold text-[#CBD3DC] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Brush size={11} className="text-[#E5B869]" />
                    <span>Inpaint Fix</span>
                  </button>
                  <button
                    onClick={() => handleExtendShot(activeShotIdx)}
                    disabled={extendingShotId === currentShot.id || isProducingReel}
                    className="px-2.5 py-1 rounded-lg bg-[#141820] hover:bg-[#1C2330] border border-[#232A36] text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {extendingShotId === currentShot.id ? <Loader2 size={11} className="animate-spin text-[#E5B869]" /> : <PlusCircle size={11} className="text-[#E5B869]" />}
                    <span>+5s Extend</span>
                  </button>
                  <button
                    onClick={() => handleReshootShot(activeShotIdx)}
                    disabled={reshootingShotId === currentShot.id || isProducingReel}
                    className="px-2.5 py-1 rounded-lg bg-[#161B24] hover:bg-[#1E2533] border border-[#E5B869]/45 text-[11px] font-bold text-[#E5B869] flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {reshootingShotId === currentShot.id ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
                    <span>Re-Shoot Shot ({TokenPricing.features.cinemaDirectorReshoot} Credits)</span>
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {shots.slice(0, 4).map((shot, idx) => {
                const isActive = idx === activeShotIdx;
                const isReady = shot.status === 'ready' && !!shot.videoUrl;
                return (
                  <div
                    key={shot.id}
                    draggable
                    onDragStart={() => setDragShotIdx(idx)}
                    onDragOver={e => e.preventDefault()}
                    onDrop={() => {
                      if (dragShotIdx !== null && dragShotIdx !== idx) handleReorderShots(dragShotIdx, idx);
                      setDragShotIdx(null);
                    }}
                    onClick={() => {
                      setActiveShotIdx(idx);
                      setEditingShotModalOpen(true);
                    }}
                    className={`p-2.5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                      isActive
                        ? 'bg-[#161B24] border-[#E5B869]'
                        : 'bg-[#090B0E] border-[#1E2430] hover:border-[#344052]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className={isActive ? 'text-[#E5B869] font-bold' : 'text-[#A8B0B7]'}>
                        SHOT 0{shot.shotNumber}
                      </span>
                      <span className="flex items-center gap-1 text-[#8E98A8] tabular-nums">
                        {isReady && <CheckCircle2 size={10} className="text-emerald-400" />}
                        {shot.durationSec}s
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white truncate">{shot.title}</div>
                    <div className="text-[11px] text-[#8E98A8] line-clamp-1">{shot.visualPrompt}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* ================================================================= */}
      {/* SHOT INSPECTOR MODAL (PROMPT, START/END FRAMES, +5S, RE-SHOOT)    */}
      {/* ================================================================= */}
      {editingShotModalOpen && currentShot && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0E1117] border border-[#2B3543] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
              <div className="font-mono text-xs text-[#E5B869] font-bold">
                SHOT 0{currentShot.shotNumber} INSPECTOR · {currentShot.title}
              </div>
              <button onClick={() => setEditingShotModalOpen(false)} className="p-1 text-[#8E98A8] hover:text-white cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-mono text-[#8E98A8] mb-1">Shot Visual Prompt</label>
                <textarea
                  rows={3}
                  value={currentShot.visualPrompt}
                  onChange={e => {
                    const val = e.target.value;
                    setShots(prev => prev.map((s, i) => (i === activeShotIdx ? { ...s, visualPrompt: val } : s)));
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs text-white outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#8E98A8] mb-1">Narration / Lip-Sync Dialogue Cue</label>
                <input
                  type="text"
                  value={currentShot.dialogueText ?? currentShot.narrationCue}
                  onChange={e => {
                    const val = e.target.value;
                    setShots(prev => prev.map((s, i) => (i === activeShotIdx ? { ...s, dialogueText: val, narrationCue: val } : s)));
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0E] border border-[#232A36] focus:border-[#E5B869] text-xs text-white outline-none"
                />
              </div>

              {/* Shot-Specific Start & End Keyframes */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: 'startFrameUrl' as const, label: 'Shot Start Frame', val: currentShot.startFrameUrl, refObj: shotStartInputRef },
                  { key: 'endFrameUrl' as const, label: 'Shot End Frame', val: currentShot.endFrameUrl, refObj: shotEndInputRef },
                ].map(frame => (
                  <div key={frame.key} className="p-3 rounded-xl bg-[#090B0E] border border-[#232A36] flex items-center gap-3">
                    <div className="w-16 h-12 rounded-lg bg-[#141820] border border-[#232A36] overflow-hidden shrink-0 flex items-center justify-center text-[10px] font-mono text-[#7D8794]">
                      {frame.val ? <img src={frame.val} alt={frame.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" /> : 'NONE'}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-[11px] font-mono text-white">{frame.label}</div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => frame.refObj.current?.click()}
                          className="px-2.5 py-1 rounded bg-[#161B24] hover:bg-[#1E2533] text-[11px] text-[#E5B869] cursor-pointer"
                        >
                          Upload Image
                        </button>
                        {frame.val && (
                          <button
                            onClick={() =>
                              setShots(prev => prev.map((s, i) => (i === activeShotIdx ? { ...s, [frame.key]: '' } : s)))
                            }
                            className="text-[11px] text-[#7D8794] hover:text-rose-400 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <input
                        ref={frame.refObj}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={e => {
                          handleActiveShotFrame(frame.key, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#1E2430]">
              <button
                onClick={() => {
                  setEditingShotModalOpen(false);
                  setShowVfxModal(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#141820] border border-[#232A36] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Brush size={13} className="text-[#E5B869]" />
                <span>Open VFX Inpaint Brush</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingShotModalOpen(false);
                    handleExtendShot(activeShotIdx);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#141820] border border-[#232A36] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle size={13} className="text-[#E5B869]" />
                  <span>+5s Extend ({TokenPricing.features.cinemaExtendScene} Credits)</span>
                </button>
                <button
                  onClick={() => {
                    setEditingShotModalOpen(false);
                    handleReshootShot(activeShotIdx);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#E5B869] text-[#0A0B0E] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={13} />
                  <span>Re-Shoot Shot ({TokenPricing.features.cinemaDirectorReshoot} Credits)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* CHARACTER CONSISTENCY LIBRARY MODAL                               */}
      {/* ================================================================= */}
      {showCharacterModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-5xl rounded-2xl bg-[#0A0B0E] border border-[#2B3543] p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
              <span className="text-sm font-bold text-white">Character Consistency Studio &amp; Library</span>
              <button onClick={() => setShowCharacterModal(false)} className="p-1 text-[#8E98A8] hover:text-white cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <CharacterStudioPanel
              userId={user?.uid}
              characters={characters}
              isLoading={isLoadingCharacters}
              onSaveCharacter={handleSaveCharacter}
              onDeleteCharacter={handleDeleteCharacter}
              onBindReferenceAsset={asset => {
                setSubjectSlots(prev => ({
                  ...prev,
                  '@Subject1': { dataUrl: asset.dataUrl, fileName: asset.fileName, strength: 90 },
                }));
                setShowCharacterModal(false);
                showToast('Bound character portrait to @Subject1 lock.', 'success');
              }}
              onInsertTagToBrief={tag => {
                insertTagIntoBrief(tag);
                setShowCharacterModal(false);
              }}
              requireSignIn={requireSignIn}
            />
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VFX INPAINTING & REGION REPAIR MODAL                              */}
      {/* ================================================================= */}
      {showVfxModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-5xl rounded-2xl bg-[#0A0B0E] border border-[#2B3543] p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
              <span className="text-sm font-bold text-white">Video Inpainting, Weather &amp; Relighting</span>
              <button onClick={() => setShowVfxModal(false)} className="p-1 text-[#8E98A8] hover:text-white cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <VfxInpaintPanel
              shot={currentShot}
              onUpdateShot={updates =>
                setShots(prev => prev.map((s, i) => (i === activeShotIdx ? { ...s, ...updates } : s)))
              }
              onRunInpaintFix={handleRunInpaintFix}
              isProcessing={isInpainting}
            />
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SAVED CINEMA VAULT MODAL                                          */}
      {/* ================================================================= */}
      {showVaultDrawer && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-[#0E1117] border border-[#2B3543] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E2430] pb-3">
              <span className="text-sm font-bold text-white">Saved Cinema Vault ({vaultProductions.length})</span>
              <button onClick={() => setShowVaultDrawer(false)} className="p-1 text-[#8E98A8] hover:text-white cursor-pointer">
                <X size={16} />
              </button>
            </div>
            {!user ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-[#9AA4B2]">Sign in to access saved cinema productions.</p>
                <button
                  onClick={() => requireSignIn()}
                  className="px-4 py-2 rounded-xl bg-[#E5B869] text-[#0A0B0E] text-xs font-bold cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            ) : isLoadingVault ? (
              <div className="py-8 flex justify-center">
                <Loader2 size={18} className="animate-spin text-[#E5B869]" />
              </div>
            ) : vaultProductions.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#8E98A8]">No saved productions yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                {vaultProductions.map(prod => (
                  <div key={prod.id} className="p-3.5 rounded-xl bg-[#090B0E] border border-[#232A36] flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-mono text-[#E5B869]">{prod.brandName} · {prod.aspectRatio}</div>
                      <h4 className="text-sm font-bold text-white truncate">{prod.title}</h4>
                      <p className="text-xs text-[#8E98A8] line-clamp-2 mt-0.5">{prod.brief}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#1E2430]">
                      <button
                        onClick={() => handleLoadProduction(prod)}
                        className="px-3 py-1 rounded-lg bg-[#E5B869] text-[#0A0B0E] text-xs font-bold cursor-pointer"
                      >
                        Load Project
                      </button>
                      <button
                        onClick={() => handleDeleteProduction(prod.id)}
                        className="p-1 text-[#7D8794] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* CREDIT CONFIRMATION MODAL                                         */}
      {/* ================================================================= */}
      {confirmModal.open && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0E1117] border border-[#2B3543] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {confirmModal.mode === '480p-preview' ? 'Confirm 480p Draft Preview' : 'Confirm 4K Master Render'}
                </h3>
                <p className="text-xs text-[#9AA4B2] mt-0.5">
                  Credits deduct only after successful clip compilation.
                </p>
              </div>
              <button onClick={() => setConfirmModal(prev => ({ ...prev, open: false }))} className="p-1 text-[#8E98A8] hover:text-white cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <div className="p-3.5 rounded-xl bg-[#090B0E] border border-[#232A36] space-y-1.5 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-[#8E98A8]">Mode</span>
                <span className="text-white">{generationMode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E98A8]">Engine</span>
                <span className="text-white">{CINEMA_MODEL_OPTIONS.find(m => m.id === modelId)?.name}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#1E2430] font-bold text-[#E5B869]">
                <span>Settlement</span>
                <span className="tabular-nums">{confirmModal.creditCost} Credits</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmModal(prev => ({ ...prev, open: false }))}
                className="px-4 py-2 rounded-xl bg-[#141820] border border-[#232A36] text-xs font-semibold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => executeProductionRun(confirmModal.mode, confirmModal.creditCost)}
                className="px-4 py-2 rounded-xl bg-[#E5B869] text-[#0A0B0E] text-xs font-black cursor-pointer"
              >
                Confirm &amp; Render ({confirmModal.creditCost} Credits)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CinemaDirectorStudio;
