import { TokenPricing } from './tokenPricingConfig';

export type CinemaFormat =
  | 'corporate-film'
  | 'feature-film'
  | 'commercial-spot'
  | 'product-launch'
  | 'documentary';

export type CinemaTierId = 'commercial-75' | 'corporate-120' | 'feature-180';

export type MovieWorkspaceId =
  | 'movie-generator'
  | 'character-studio'
  | 'storyboard-studio'
  | 'director-controls'
  | 'scene-builder'
  | 'vfx-studio'
  | 'audio-studio'
  | 'final-production';

export type GenerationMode =
  | 'text-to-video'
  | 'image-to-video'
  | 'video-to-video'
  | 'reference-to-video'
  | 'motion-transfer'
  | 'script-to-video'
  | 'storyboard-to-video'
  | 'multi-image-to-video'
  | 'audio-driven-video';

export type CinemaModelId =
  | 'auto-router'
  | 'google-veo-3.1'
  | 'sora-2-pro'
  | 'kling-3.0-pro'
  | 'runway-gen-4.5'
  | 'seedance-2.5'
  | 'minimax-h3-max'
  | 'wan-3.0'
  | 'flux-3-keyframes';

export interface CinemaModelOption {
  id: CinemaModelId;
  name: string;
  falEndpoint: string;
  specialty: string;
  creditTier: 'Low' | 'Medium' | 'High' | 'Very High';
}

export const CINEMA_MODEL_OPTIONS: CinemaModelOption[] = [
  {
    id: 'auto-router',
    name: 'Auto Smart Router (Best Fal.ai Match)',
    falEndpoint: 'auto',
    specialty: 'Selects & cascades optimal Fal.ai models for input & quality',
    creditTier: 'High',
  },
  {
    id: 'google-veo-3.1',
    name: 'Google Veo 3.1 Cinema',
    falEndpoint: 'fal-ai/veo/v3.1',
    specialty: 'Photorealistic physics & theatrical lighting',
    creditTier: 'Very High',
  },
  {
    id: 'sora-2-pro',
    name: 'Sora 2 Pro Theatrical',
    falEndpoint: 'fal-ai/sora/v2-pro',
    specialty: 'Ultra-high coherence 4K cinematic scenes',
    creditTier: 'Very High',
  },
  {
    id: 'kling-3.0-pro',
    name: 'Kling 3.0 Pro (Lip-Sync & Keyframes)',
    falEndpoint: 'fal-ai/kling-video/v3',
    specialty: 'Start/End frames, motion & native dialogue sync',
    creditTier: 'High',
  },
  {
    id: 'seedance-2.5',
    name: 'Seedance 2.5 Reference-to-Video',
    falEndpoint: 'fal-ai/luma-dream-machine',
    specialty: 'Multi-image/video identity consistency anchors',
    creditTier: 'High',
  },
  {
    id: 'minimax-h3-max',
    name: 'MiniMax H3 Max Reference',
    falEndpoint: 'fal-ai/kling-video',
    specialty: 'Subject & wardrobe consistency lock',
    creditTier: 'High',
  },
  {
    id: 'runway-gen-4.5',
    name: 'Runway Gen-4.5 Director',
    falEndpoint: 'fal-ai/wan-video',
    specialty: 'Controlled camera rig & motion brush',
    creditTier: 'High',
  },
  {
    id: 'wan-3.0',
    name: 'Wan 3.0 Fast & Lip-Sync',
    falEndpoint: 'fal-ai/wan-video',
    specialty: 'Fast 480p previews & multilingual speech acting',
    creditTier: 'Medium',
  },
  {
    id: 'flux-3-keyframes',
    name: 'FLUX 3 Keyframes-to-Video',
    falEndpoint: 'fal-ai/flux/pro',
    specialty: 'Exact first-frame to end-frame bridge',
    creditTier: 'Medium',
  },
];

export type FrameSizePresetId =
  | '2.39:1-scope'
  | '16:9-4k'
  | '16:9-hd'
  | '9:16-vertical'
  | '1:1-square'
  | '4:3-cinema'
  | 'custom';

export interface CinemaFramePreset {
  id: FrameSizePresetId;
  label: string;
  shortLabel: string;
  aspectRatio: '2.39:1' | '16:9' | '9:16' | '1:1' | '4:3';
  width: number;
  height: number;
}

export const CINEMA_FRAME_PRESETS: CinemaFramePreset[] = [
  { id: '2.39:1-scope', label: '2.39:1 Anamorphic Scope (2560x1072)', shortLabel: '2.39:1', aspectRatio: '2.39:1', width: 2560, height: 1072 },
  { id: '16:9-4k', label: '16:9 Cinema 4K UHD (3840x2160)', shortLabel: '16:9 4K', aspectRatio: '16:9', width: 3840, height: 2160 },
  { id: '16:9-hd', label: '16:9 Broadcast HD (1920x1080)', shortLabel: '16:9 HD', aspectRatio: '16:9', width: 1920, height: 1080 },
  { id: '9:16-vertical', label: '9:16 Vertical Mobile (1080x1920)', shortLabel: '9:16', aspectRatio: '9:16', width: 1080, height: 1920 },
  { id: '1:1-square', label: '1:1 Square Social (1080x1080)', shortLabel: '1:1', aspectRatio: '1:1', width: 1080, height: 1080 },
  { id: '4:3-cinema', label: '4:3 Classic Academy (1440x1080)', shortLabel: '4:3', aspectRatio: '4:3', width: 1440, height: 1080 },
  { id: 'custom', label: 'Custom Pixel Frame Size', shortLabel: 'Custom', aspectRatio: '16:9', width: 1920, height: 1080 },
];

export interface CinemaProductionTier {
  id: CinemaTierId;
  name: string;
  subtitle: string;
  tokenCost: number;
  sceneCount: number;
  resolution: '480p Draft' | '1080p HD' | '4K UHD' | '4K DCI Master';
  fps: number;
  deliverables: string[];
}

export const CINEMA_PRODUCTION_TIERS: CinemaProductionTier[] = [
  {
    id: 'commercial-75',
    name: 'Commercial Spot',
    subtitle: '3-Scene Broadcast & Brand Spot',
    tokenCost: TokenPricing.features.cinemaDirectorCommercial,
    sceneCount: 3,
    resolution: '1080p HD',
    fps: 24,
    deliverables: ['3 Sequenced Scenes', '1080p 24fps Mastering', 'Optical LUT & Title Slate'],
  },
  {
    id: 'corporate-120',
    name: 'Corporate Brand Film',
    subtitle: '4-Scene Executive & Keynote Reel',
    tokenCost: TokenPricing.features.cinemaDirectorCorporate,
    sceneCount: 4,
    resolution: '4K UHD',
    fps: 24,
    deliverables: ['4 Sequenced Scenes', '4K UHD Mastering', 'Executive Lower-Thirds & Brand Bug'],
  },
  {
    id: 'feature-180',
    name: 'Feature Cinema Master',
    subtitle: '6-Scene Theatrical Director Cut',
    tokenCost: TokenPricing.features.cinemaDirectorFeature,
    sceneCount: 6,
    resolution: '4K DCI Master',
    fps: 24,
    deliverables: ['6 Sequenced Scenes', '4K DCI Anamorphic Matte', 'Full LUT & Master Reel Export'],
  },
];

export type VisualReferenceRole =
  | 'character'
  | 'wardrobe'
  | 'product'
  | 'location'
  | 'style-anchor'
  | 'motion-clip'
  | 'audio-ref';

export interface VisualReferenceAsset {
  id: string;
  tag: string; // e.g. "@Character1", "@Outfit2", "@LocationA", "@Subject1"
  label: string;
  role: VisualReferenceRole;
  dataUrl: string;
  fileName: string;
  mediaType: 'image' | 'video' | 'audio';
  motionMode?: 'camera-transfer' | 'choreography-transfer';
  consistencyStrength?: number; // 0 to 100
}

export interface CharacterProfile {
  id: string;
  ownerId: string;
  name: string;
  tag: string;
  description: string;
  outfit: string;
  hairstyle: string;
  actingAction: 'walking' | 'running' | 'fighting' | 'dancing' | 'speaking' | 'standing';
  expression: 'determined' | 'calm' | 'intense' | 'warm' | 'mysterious';
  gaze: 'camera' | 'off-camera-left' | 'off-camera-right' | 'horizon';
  voiceProfile: string;
  frontImageUrl?: string;
  sideImageUrl?: string;
  backImageUrl?: string;
  createdAt: number;
}

export type ShotTransitionType = 'cut' | 'crossfade' | 'whip-pan' | 'dissolve' | 'dip-to-black';

export interface CinemaShot {
  id: string;
  shotNumber: number;
  title: string;
  beatType: string;
  visualPrompt: string;
  narrationCue: string;
  dialogueText?: string;
  cameraMove: string;
  cameraAngle?: string;
  cameraSpeed?: number;
  lensSpec: string;
  lightingSetup: string;
  durationSec: number;
  videoUrl?: string;
  previewImageUrl?: string;
  engineUsed?: string;
  routingChain?: string[];
  routingReason?: string;
  status: 'storyboarded' | 'rendering' | 'ready' | 'error';
  isPreviewDraft?: boolean;
  startFrameUrl?: string;
  endFrameUrl?: string;
  motionRefUrl?: string;
  inpaintMaskDataUrl?: string;
  inpaintPrompt?: string;
  vfxWeather?: 'none' | 'rain' | 'snow' | 'fog' | 'storm';
  relightingPreset?: 'none' | 'golden-hour' | 'neon-rim' | 'moonlight' | 'studio-key';
  dayToNight?: boolean;
  stabilize?: boolean;
  upscale4k?: boolean;
  transition?: ShotTransitionType;
  voiceActor?: string;
  language?: string;
  customAudioUrl?: string;
  customAudioName?: string;
  scoreIntensity?: 'none' | 'low' | 'balanced' | 'dramatic';
  sfxCues?: string[];
  altTakes?: string[];
  extendedSeconds?: number;
}

export interface CinemaProductionRecord {
  id: string;
  ownerId: string;
  title: string;
  brandName: string;
  closingCta: string;
  format: CinemaFormat;
  tier: CinemaTierId;
  tokenCost: number;
  brief: string;
  cameraRig: string;
  lensFocal: string;
  motionRig: string;
  colorLut: string;
  aspectRatio: '2.39:1' | '16:9' | '9:16' | '1:1' | '4:3';
  framePresetId?: FrameSizePresetId;
  frameWidth?: number;
  frameHeight?: number;
  fps?: 24 | 30 | 60;
  resolution?: '480p' | '720p' | '1080p' | '4K';
  modelId?: CinemaModelId;
  generationMode?: GenerationMode;
  shots: CinemaShot[];
  status: 'draft' | 'rendered';
  createdAt: number;
  updatedAt: number;
}

export interface ContinuityIssue {
  shotNumber: number;
  category: 'character' | 'wardrobe' | 'lighting' | 'prop' | 'weather';
  severity: 'info' | 'warning';
  message: string;
  suggestedFix: string;
}

export interface ContinuityReport {
  overallScore: string;
  summary: string;
  issues: ContinuityIssue[];
}

export interface AiDirectorRecommendation {
  cameraRig: string;
  lensFocal: string;
  motionRig: string;
  cameraAngle: string;
  colorLut: string;
  lightingMood: string;
  aspectRatio: '2.39:1' | '16:9' | '9:16';
  rationale: string;
}

export interface CinemaStarterBrief {
  id: string;
  label: string;
  format: CinemaFormat;
  tier: CinemaTierId;
  title: string;
  brandName: string;
  brief: string;
  closingCta: string;
  cameraRig: string;
  lensFocal: string;
  motionRig: string;
  colorLut: string;
  aspectRatio: '2.39:1' | '16:9' | '9:16';
}

export const CINEMA_STARTER_BRIEFS: CinemaStarterBrief[] = [
  {
    id: 'corporate-keynote',
    label: 'Corporate Vision Film',
    format: 'corporate-film',
    tier: 'corporate-120',
    title: 'ARCHITECTURE OF TOMORROW',
    brandName: 'AETHERIS ROBOTICS',
    brief: 'An executive corporate brand film showcasing autonomous precision engineering, architectural glass laboratories bathed in golden hour light, engineers collaborating around robotic assemblies, and a visionary keynote finale.',
    closingCta: 'ENGINEERING THE NEXT CENTURY',
    cameraRig: 'ARRI Alexa 35',
    lensFocal: '50mm Master Prime',
    motionRig: 'Steadicam Push',
    colorLut: 'Corporate Clean Neutral',
    aspectRatio: '2.39:1',
  },
  {
    id: 'luxury-automotive',
    label: 'Luxury Flagship Spot',
    format: 'commercial-spot',
    tier: 'commercial-75',
    title: 'SILENCE AT 300 KM/H',
    brandName: 'VALKYRIE MOTORS',
    brief: 'High-contrast coastal cliffside twilight commercial featuring an obsidian electric hypercar carving mountain switchbacks above breaking ocean mist, sculpted aerodynamic carbon fiber reflections, and an unforgettable badge reveal.',
    closingCta: 'RESERVE SERIES ONE',
    cameraRig: 'RED V-Raptor XL',
    lensFocal: '35mm Anamorphic',
    motionRig: 'Crane Shot',
    colorLut: 'Teal & Orange',
    aspectRatio: '2.39:1',
  },
  {
    id: 'noir-feature',
    label: 'Sci-Fi Feature Trailer',
    format: 'feature-film',
    tier: 'feature-180',
    title: 'MERIDIAN ZERO',
    brandName: 'SILVERLINE PICTURES',
    brief: 'Theatrical neo-noir motion picture trailer set in a rain-drenched neon metropolis at midnight: wet reflections on dark asphalt, high-altitude skylines shrouded in atmospheric fog, tension-building temporal anomalies, and a dramatic final confrontation.',
    closingCta: 'IN THEATERS THIS WINTER',
    cameraRig: 'IMAX 70mm Digital',
    lensFocal: '35mm Anamorphic',
    motionRig: 'Orbit',
    colorLut: 'Cyberpunk Neon',
    aspectRatio: '2.39:1',
  },
  {
    id: 'enterprise-impact',
    label: 'Global Summit Documentary',
    format: 'documentary',
    tier: 'corporate-120',
    title: 'HORIZON CLEAN GRID',
    brandName: 'SOLARIS CAPITAL GROUP',
    brief: 'Prestige ESG impact film for institutional investors capturing sweeping aerial mountain vistas at sunrise, high-speed time-lapse clouds over metropolitan hubs, and human stories driving clean infrastructure.',
    closingCta: 'ANNUAL SUMMIT EDITION',
    cameraRig: 'Sony VENICE 2',
    lensFocal: '24mm Wide',
    motionRig: 'FPV Drone',
    colorLut: 'Golden Hour',
    aspectRatio: '16:9',
  },
];
