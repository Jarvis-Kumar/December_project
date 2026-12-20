
import React, { useState, useEffect } from 'react';
import { Page, User, Asset, FeaturePageId, StudioTab, PreloadedAssetState, OnNavigateType, Project, CollaboratorPresence } from '../types';
import { CollaborationService } from '../services/CollaborationService';
import CollaborationPanel from './CollaborationPanel';
import { Users, History, Share2, MoreHorizontal, Shield, Settings, Activity, Sparkles, ChevronRight, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

import ImageGenerator from './ImageGenerator';
import ImageEditor from './ImageEditor';
import ImageStyleTransfer from './ImageStyleTransfer';
import BatchEditor from './BatchEditor';
import IdeationAssistant from './IdeationAssistant';

import VideoGenerator from './VideoGenerator';
import VideoEditor from './VideoEditor';
import VideoStyleTransfer from './VideoStyleTransfer';
import VideoBatchEditor from './VideoBatchEditor';

import WritingAssistant from './WritingAssistant';
import AutomationStudio from './AutomationStudio';
import WallpaperStudio from './WallpaperStudio';
import InteriorStudio from './InteriorStudio';
import PosterAutomationStudio from './PosterAutomationStudio';
import NeuralEditingEngine from './NeuralEditingEngine';
import SmartDrawToEdit from './SmartDrawToEdit';
import FalModelShowcase from './FalModelShowcase';
import BrandIdentityEngine from './BrandIdentityEngine';
import CinemaDirectorStudio from './CinemaDirectorStudio';
import AgentLabs from './AgentLabs';
import AITutorStudio from './AITutorStudio';
import InnovationHub from './InnovationHub';
import StudioDashboard from './StudioDashboard';
import ProjectCanvasesWorkspace from './ProjectCanvasesWorkspace';
import WorkflowPresetsStudio from './WorkflowPresetsStudio';
import FavoritesPage from './FavoritesPage';
import AccountSettingsPage from './AccountSettingsPage';
import FeatureIntro from './FeatureIntro';
import { SpecializedPlayground } from './SpecializedPlayground';
import AdvancedAISuite from './AdvancedAISuite';
import IntelligentPipelinesStudio from './IntelligentPipelinesStudio';
import EverydayMediaStudio from './EverydayMediaStudio';
import AdvancedCreativeMarketingStudio from './AdvancedCreativeMarketingStudio';
import { EditingSuiteWorkbenches } from './EditingSuiteWorkbenches';
import { featuresData } from '../data/features';
import { useToast } from './ui/Toast';

type CreativeToolId = 'dashboard' | 'advanced-suite' | 'intelligent-pipelines' | 'sketch-to-video' | 'multi-layer-inpaint' | 'vector-brand-kit' | 'pipeline-engine' | 'brand-safe-guardrail' | 'product-customizer' | 'video-soundscaping' | 'prompt-builder' | 'progressive-rendering' | 'unified-canvas' | 'enterprise-credit-pool' | 'vector-outpainting' | 'product-shadow-staging' | 'neural-layer-depth' | 'temporal-video-swap' | 'identity-animation' | 'studio-enhance' | 'smart-crop-framing' | 'watermark-eraser' | 'pro-headshot' | 'ecommerce-white-bg' | 'anime-cartoon-pop' | 'video-stabilization' | 'video-aspect-converter' | 'cinematic-slow-mo' | 'virtual-try-on' | 'text-to-texture' | 'face-variant-studio' | 'visual-translator' | 'vector-icon-kit' | 'lip-sync-video' | 'cinemagraph-studio' | 'camera-fly-through' | 'auto-tagging-metadata' | 'anim-keyframe-tween' | 'anim-puppet-rig' | 'anim-sprite-forge' | 'anim-parallax-depth' | 'anim-kinetic-type' | 'anim-onion-skin' | 'edit-timeline-composer' | 'edit-transcript-cut' | 'edit-kinetic-captions' | 'edit-scene-detector' | 'edit-broll-matcher' | 'edit-master-exporter' | 'color-lut-grader' | 'color-shot-match' | 'color-skin-retouch' | 'color-hdr-scopes' | 'color-film-texture' | 'audio-stem-splitter' | 'audio-music-forge' | 'audio-voice-master' | 'audio-beat-sync' | 'audio-dubbing-sync' | 'batch-csv-generator' | 'batch-3d-mockup' | 'batch-brand-vault' | 'batch-reverse-prompt' | 'batch-compare-slider' | 'generate' | 'edit' | 'style' | 'compose' | 'background' | 'upscale' | 'batch' | 'ideation' | 'automation' | 'wallpaper' | 'interior' | 'smart-edit' | 'neural-hub' | 'brand-engine' | 'movie-studio' | 'agent-labs' | 'innovation-hub' | 'projects' | 'favorites' | 'settings' | 'templates' | 'neural-editing' | 'poster-engine';
type MediaType = 'image' | 'video' | 'text';

const TABS: { id: CreativeToolId, name: string, supportsVideo: boolean, icon: string }[] = [
    { id: 'dashboard', name: 'Dashboard', supportsVideo: false, icon: '🏠' },
    { id: 'virtual-try-on', name: 'Virtual Try-On', supportsVideo: false, icon: '👗' },
    { id: 'text-to-texture', name: 'Text-to-Texture', supportsVideo: false, icon: '🧱' },
    { id: 'face-variant-studio', name: 'Face Variant', supportsVideo: false, icon: '🎭' },
    { id: 'visual-translator', name: 'Visual Translator', supportsVideo: false, icon: '🌐' },
    { id: 'vector-icon-kit', name: 'Vector Icon Kit', supportsVideo: false, icon: '📦' },
    { id: 'lip-sync-video', name: 'Lip-Sync Video', supportsVideo: true, icon: '🎙️' },
    { id: 'cinemagraph-studio', name: 'Cinemagraph Studio', supportsVideo: true, icon: '🌊' },
    { id: 'camera-fly-through', name: 'Camera Fly-Through', supportsVideo: true, icon: '🚁' },
    { id: 'auto-tagging-metadata', name: 'Auto-Tagging & Alt-Text', supportsVideo: false, icon: '🏷️' },
    { id: 'studio-enhance', name: 'Studio Enhance', supportsVideo: false, icon: '✨' },
    { id: 'smart-crop-framing', name: 'Smart Crop & Framing', supportsVideo: false, icon: '📐' },
    { id: 'watermark-eraser', name: 'Watermark Eraser', supportsVideo: false, icon: '🪄' },
    { id: 'pro-headshot', name: 'Pro Headshot', supportsVideo: false, icon: '👔' },
    { id: 'ecommerce-white-bg', name: 'E-Commerce White BG', supportsVideo: false, icon: '🛍️' },
    { id: 'anime-cartoon-pop', name: 'Anime & Cartoon Pop', supportsVideo: false, icon: '🎨' },
    { id: 'video-stabilization', name: 'Video Stabilization', supportsVideo: true, icon: '📹' },
    { id: 'video-aspect-converter', name: 'Video Aspect Converter', supportsVideo: true, icon: '📱' },
    { id: 'cinematic-slow-mo', name: 'Cinematic Slow-Mo', supportsVideo: true, icon: '⏱️' },
    { id: 'vector-outpainting', name: 'Vector & Outpaint', supportsVideo: false, icon: '📐' },
    { id: 'product-shadow-staging', name: 'Product Shadows', supportsVideo: false, icon: '☀️' },
    { id: 'neural-layer-depth', name: 'Neural Depth Layers', supportsVideo: false, icon: '🔮' },
    { id: 'temporal-video-swap', name: 'Temporal Video Swap', supportsVideo: true, icon: '🔄' },
    { id: 'identity-animation', name: 'Identity Animation', supportsVideo: true, icon: '🎭' },
    { id: 'brand-safe-guardrail', name: 'Brand Guardrail', supportsVideo: false, icon: '🛡️' },
    { id: 'product-customizer', name: 'Product Studio', supportsVideo: false, icon: '🛍️' },
    { id: 'video-soundscaping', name: 'Soundscaping', supportsVideo: true, icon: '🎵' },
    { id: 'prompt-builder', name: 'Prompt Builder', supportsVideo: false, icon: '🧭' },
    { id: 'progressive-rendering', name: 'Progressive Render', supportsVideo: false, icon: '⚡' },
    { id: 'unified-canvas', name: 'Unified Canvas', supportsVideo: false, icon: '🎨' },
    { id: 'enterprise-credit-pool', name: 'Credit Pool', supportsVideo: false, icon: '💳' },
    { id: 'sketch-to-video', name: 'Sketch-to-Video Studio', supportsVideo: true, icon: '🎬' },
    { id: 'multi-layer-inpaint', name: 'Infinite Canvas Inpaint', supportsVideo: false, icon: '🖌️' },
    { id: 'vector-brand-kit', name: 'Vector Brand Kit', supportsVideo: false, icon: '📐' },
    { id: 'pipeline-engine', name: 'Pipeline Engine', supportsVideo: true, icon: '⚙️' },
    { id: 'intelligent-pipelines', name: 'All 11 Pipelines', supportsVideo: true, icon: '🔄' },
    { id: 'advanced-suite', name: '43 AI Models', supportsVideo: true, icon: '⚡' },
    { id: 'neural-editing', name: 'Neural Engine', supportsVideo: true, icon: '🧠' },
    { id: 'neural-hub', name: 'Neural Hub', supportsVideo: true, icon: '🚀' },
    { id: 'movie-studio', name: 'Movie Forge', supportsVideo: true, icon: '🎬' },
    { id: 'agent-labs', name: 'Agent Labs', supportsVideo: false, icon: '🤖' },
    { id: 'innovation-hub', name: 'Innovator', supportsVideo: true, icon: '💡' },
    { id: 'generate', name: 'Synthesize', supportsVideo: true, icon: '✨' },
    { id: 'compose', name: 'Compose', supportsVideo: false, icon: '✍️' },
    { id: 'edit', name: 'Refine', supportsVideo: true, icon: '🪄' },
    { id: 'style', name: 'Style', supportsVideo: true, icon: '🎨' },
    { id: 'batch', name: 'Automate', supportsVideo: true, icon: '⚙️' },
    { id: 'automation', name: 'Pro Studio', supportsVideo: true, icon: '🚀' },
    { id: 'wallpaper', name: 'Wallpaper', supportsVideo: false, icon: '📱' },
    { id: 'poster-engine', name: 'Poster Forge', supportsVideo: false, icon: '🖼️' },
    { id: 'smart-edit', name: 'Smart Edit', supportsVideo: false, icon: '🎯' },
    { id: 'interior', name: 'Interior', supportsVideo: false, icon: '🏠' },
    { id: 'ideation', name: 'Nexus AI', supportsVideo: false, icon: '🧠' },
    { id: 'projects', name: 'Project Canvases', supportsVideo: false, icon: '📐' },
    { id: 'templates', name: 'Workflow Presets', supportsVideo: false, icon: '🔗' },
    { id: 'anim-keyframe-tween', name: 'Keyframe Motion', supportsVideo: true, icon: '🎞️' },
    { id: 'anim-puppet-rig', name: '2D Puppet Rig', supportsVideo: true, icon: '🦴' },
    { id: 'anim-sprite-forge', name: 'Sprite Sheet Forge', supportsVideo: false, icon: '🎮' },
    { id: 'anim-parallax-depth', name: '2.5D Parallax Camera', supportsVideo: true, icon: '🎥' },
    { id: 'anim-kinetic-type', name: 'Kinetic Typography', supportsVideo: true, icon: '🔤' },
    { id: 'anim-onion-skin', name: 'Frame Onion-Skin', supportsVideo: false, icon: '🧅' },
    { id: 'edit-timeline-composer', name: 'Timeline Composer', supportsVideo: true, icon: '✂️' },
    { id: 'edit-transcript-cut', name: 'Transcript Cutter', supportsVideo: true, icon: '📝' },
    { id: 'edit-kinetic-captions', name: 'Kinetic Captions', supportsVideo: true, icon: '💬' },
    { id: 'edit-scene-detector', name: 'Scene Cut & J/L-Cut', supportsVideo: true, icon: '🎞️' },
    { id: 'edit-broll-matcher', name: 'Auto B-Roll Matcher', supportsVideo: true, icon: '🎬' },
    { id: 'edit-master-exporter', name: 'Multi-Aspect Export', supportsVideo: true, icon: '📤' },
    { id: 'color-lut-grader', name: 'LUT Color Grader', supportsVideo: false, icon: '🎨' },
    { id: 'color-shot-match', name: 'Shot Color Matcher', supportsVideo: false, icon: '⚖️' },
    { id: 'color-skin-retouch', name: 'Portrait Retouch Lab', supportsVideo: false, icon: '✨' },
    { id: 'color-hdr-scopes', name: 'RGB Parade & Scopes', supportsVideo: false, icon: '📊' },
    { id: 'color-film-texture', name: '35mm Film Grain', supportsVideo: false, icon: '🎞️' },
    { id: 'audio-stem-splitter', name: '4-Stem Splitter', supportsVideo: false, icon: '🎚️' },
    { id: 'audio-music-forge', name: 'Soundtrack Forge', supportsVideo: false, icon: '🎹' },
    { id: 'audio-voice-master', name: 'Voice Clean & LUFS', supportsVideo: false, icon: '🎙️' },
    { id: 'audio-beat-sync', name: 'BPM Beat-Sync', supportsVideo: true, icon: '🥁' },
    { id: 'audio-dubbing-sync', name: 'Multilingual Dub', supportsVideo: false, icon: '🌍' },
    { id: 'batch-csv-generator', name: 'CSV Batch Ads', supportsVideo: false, icon: '🗂️' },
    { id: 'batch-3d-mockup', name: 'Smart 3D Mockup', supportsVideo: false, icon: '📦' },
    { id: 'batch-brand-vault', name: 'Brand Kit Guard', supportsVideo: false, icon: '🛡️' },
    { id: 'batch-reverse-prompt', name: 'Image-to-Prompt', supportsVideo: false, icon: '🔍' },
    { id: 'batch-compare-slider', name: 'Before/After Compare', supportsVideo: false, icon: '🌗' },
];

const featureToToolMap: Partial<Record<FeaturePageId, { tab: CreativeToolId, type: MediaType }>> = {
    'home-main': { tab: 'dashboard', type: 'image' },
    'advanced-ai-suite': { tab: 'advanced-suite', type: 'image' },
    'sketch-to-video': { tab: 'sketch-to-video', type: 'video' },
    'multi-layer-inpaint': { tab: 'multi-layer-inpaint', type: 'image' },
    'vector-brand-kit': { tab: 'vector-brand-kit', type: 'image' },
    'pipeline-engine': { tab: 'pipeline-engine', type: 'video' },
    'brand-safe-guardrail': { tab: 'brand-safe-guardrail', type: 'image' },
    'product-customizer': { tab: 'product-customizer', type: 'image' },
    'video-soundscaping': { tab: 'video-soundscaping', type: 'video' },
    'prompt-builder': { tab: 'prompt-builder', type: 'image' },
    'progressive-rendering': { tab: 'progressive-rendering', type: 'image' },
    'unified-canvas': { tab: 'unified-canvas', type: 'image' },
    'enterprise-credit-pool': { tab: 'enterprise-credit-pool', type: 'image' },
    'vector-outpainting': { tab: 'vector-outpainting', type: 'image' },
    'product-shadow-staging': { tab: 'product-shadow-staging', type: 'image' },
    'neural-layer-depth': { tab: 'neural-layer-depth', type: 'image' },
    'temporal-video-swap': { tab: 'temporal-video-swap', type: 'video' },
    'identity-animation': { tab: 'identity-animation', type: 'video' },
    'studio-enhance': { tab: 'studio-enhance', type: 'image' },
    'smart-crop-framing': { tab: 'smart-crop-framing', type: 'image' },
    'watermark-eraser': { tab: 'watermark-eraser', type: 'image' },
    'pro-headshot': { tab: 'pro-headshot', type: 'image' },
    'ecommerce-white-bg': { tab: 'ecommerce-white-bg', type: 'image' },
    'anime-cartoon-pop': { tab: 'anime-cartoon-pop', type: 'image' },
    'video-stabilization': { tab: 'video-stabilization', type: 'video' },
    'video-aspect-converter': { tab: 'video-aspect-converter', type: 'video' },
    'cinematic-slow-mo': { tab: 'cinematic-slow-mo', type: 'video' },
    'virtual-try-on': { tab: 'virtual-try-on', type: 'image' },
    'text-to-texture': { tab: 'text-to-texture', type: 'image' },
    'face-variant-studio': { tab: 'face-variant-studio', type: 'image' },
    'visual-translator': { tab: 'visual-translator', type: 'image' },
    'vector-icon-kit': { tab: 'vector-icon-kit', type: 'image' },
    'lip-sync-video': { tab: 'lip-sync-video', type: 'video' },
    'cinemagraph-studio': { tab: 'cinemagraph-studio', type: 'video' },
    'camera-fly-through': { tab: 'camera-fly-through', type: 'video' },
    'auto-tagging-metadata': { tab: 'auto-tagging-metadata', type: 'image' },
    'ai-tools': { tab: 'neural-hub', type: 'image' },
    'all-ai-models': { tab: 'neural-hub', type: 'image' },
    
    'ai-image-generator': { tab: 'generate', type: 'image' },
    'ai-video-generator': { tab: 'generate', type: 'video' },
    'ai-editing-suite': { tab: 'edit', type: 'image' },
    'ai-design-studio': { tab: 'automation', type: 'image' },
    'ai-thumbnail-maker': { tab: 'generate', type: 'image' },
    'ai-template-hub': { tab: 'automation', type: 'image' },
    'adaptive-design': { tab: 'smart-edit', type: 'image' },
    'interactive-editing': { tab: 'edit', type: 'image' },

    'ai-tutor': { tab: 'compose', type: 'text' },
    'homework-helper': { tab: 'compose', type: 'text' },
    'diagram-creator': { tab: 'ideation', type: 'image' },
    'quiz-generator': { tab: 'compose', type: 'text' },
    'visual-learning': { tab: 'innovation-hub', type: 'video' },

    'image-studio': { tab: 'generate', type: 'image' },
    'video-studio': { tab: 'generate', type: 'video' },
    'avatar-studio': { tab: 'generate', type: 'image' },
    'shorts-studio': { tab: 'automation', type: 'video' },
    'image-generator': { tab: 'generate', type: 'image' },
    'prompt-to-image': { tab: 'generate', type: 'image' },
    'image-enhancer': { tab: 'edit', type: 'image' },
    'style-transfer': { tab: 'style', type: 'image' },
    'video-generator': { tab: 'generate', type: 'video' },
    'video-editor': { tab: 'edit', type: 'video' },
    'style-transfer-video': { tab: 'style', type: 'video' },
    'batch-edit': { tab: 'batch', type: 'image' },
    'ideation': { tab: 'ideation', type: 'image' },
    
    'writing-assistant': { tab: 'compose', type: 'text' },
    'contextual-optimization': { tab: 'compose', type: 'text' },
    'intelligent-rephrasing': { tab: 'compose', type: 'text' },
    'style-adaptation': { tab: 'compose', type: 'text' },
    'multi-language-edit': { tab: 'compose', type: 'text' },
    
    'auto-shorts-maker': { tab: 'automation', type: 'video' },
    'auto-caption-generator': { tab: 'automation', type: 'video' },
    'video-cleanup': { tab: 'automation', type: 'video' },
    'shorts-cut-detection': { tab: 'automation', type: 'video' },
    'wallpaper-generator': { tab: 'wallpaper', type: 'image' },
    'smart-draw-to-edit': { tab: 'smart-edit', type: 'image' },
    'interior-redesign': { tab: 'interior', type: 'image' },
    'my-projects': { tab: 'projects', type: 'image' },
    'my-templates': { tab: 'templates', type: 'image' },
    'favorites': { tab: 'favorites', type: 'image' },
    'workspace-settings': { tab: 'settings', type: 'image' },
    'automation-studio': { tab: 'automation', type: 'video' },
    'poster-automation': { tab: 'poster-engine', type: 'image' },
    'neural-editing': { tab: 'neural-editing', type: 'image' },
    'anim-keyframe-tween': { tab: 'anim-keyframe-tween', type: 'video' },
    'anim-puppet-rig': { tab: 'anim-puppet-rig', type: 'video' },
    'anim-sprite-forge': { tab: 'anim-sprite-forge', type: 'image' },
    'anim-parallax-depth': { tab: 'anim-parallax-depth', type: 'video' },
    'anim-kinetic-type': { tab: 'anim-kinetic-type', type: 'video' },
    'anim-onion-skin': { tab: 'anim-onion-skin', type: 'image' },
    'edit-timeline-composer': { tab: 'edit-timeline-composer', type: 'video' },
    'edit-transcript-cut': { tab: 'edit-transcript-cut', type: 'video' },
    'edit-kinetic-captions': { tab: 'edit-kinetic-captions', type: 'video' },
    'edit-scene-detector': { tab: 'edit-scene-detector', type: 'video' },
    'edit-broll-matcher': { tab: 'edit-broll-matcher', type: 'video' },
    'edit-master-exporter': { tab: 'edit-master-exporter', type: 'video' },
    'color-lut-grader': { tab: 'color-lut-grader', type: 'image' },
    'color-shot-match': { tab: 'color-shot-match', type: 'image' },
    'color-skin-retouch': { tab: 'color-skin-retouch', type: 'image' },
    'color-hdr-scopes': { tab: 'color-hdr-scopes', type: 'image' },
    'color-film-texture': { tab: 'color-film-texture', type: 'image' },
    'audio-stem-splitter': { tab: 'audio-stem-splitter', type: 'text' },
    'audio-music-forge': { tab: 'audio-music-forge', type: 'text' },
    'audio-voice-master': { tab: 'audio-voice-master', type: 'text' },
    'audio-beat-sync': { tab: 'audio-beat-sync', type: 'video' },
    'audio-dubbing-sync': { tab: 'audio-dubbing-sync', type: 'text' },
    'batch-csv-generator': { tab: 'batch-csv-generator', type: 'image' },
    'batch-3d-mockup': { tab: 'batch-3d-mockup', type: 'image' },
    'batch-brand-vault': { tab: 'batch-brand-vault', type: 'image' },
    'batch-reverse-prompt': { tab: 'batch-reverse-prompt', type: 'image' },
    'batch-compare-slider': { tab: 'batch-compare-slider', type: 'image' },
};

interface CreativeStudioProps {
  initialActiveTool: FeaturePageId;
  user: User | null;
  onNavigate: OnNavigateType;
  onUpdateUser: (updates: Partial<User>) => Promise<void>;
  requireSignIn: () => boolean;
  userTokens: number;
  hasTokens: (amount: number) => boolean;
  deductTokens: (amount: number, description?: string) => boolean;
  onMediaGenerated: (name: string, type: Asset['type'], size: number, url: string) => void;
  preloadedAssetState: PreloadedAssetState | null;
}

const MediaTypeToggle: React.FC<{
    value: MediaType;
    onChange: (value: MediaType) => void;
    disabled: boolean;
}> = ({ value, onChange, disabled }) => (
    <div className="flex p-1 rounded-xl bg-black/60 border border-white/5">
        <button 
            onClick={() => onChange('image')}
            className={`flex-1 px-6 py-2.5 text-[11px] sm:text-xs font-black uppercase tracking-widest rounded-lg transition-all ${value === 'image' ? 'bg-white/15 text-white shadow-inner' : 'text-slate-400 hover:text-slate-200'}`}
        >
            Image
        </button>
        <button
            onClick={() => onChange('video')}
            disabled={disabled}
            className={`flex-1 px-6 py-2.5 text-[11px] sm:text-xs font-black uppercase tracking-widest rounded-lg transition-all ${value === 'video' ? 'bg-white/15 text-white shadow-inner' : 'text-slate-400 hover:text-slate-200 disabled:opacity-20'}`}
        >
            Motion
        </button>
    </div>
);

const CreativeStudio: React.FC<CreativeStudioProps> = (props) => {
    const { showToast } = useToast();
    const [activeTab, setActiveTab] = useState<CreativeToolId>('dashboard');
    const [mediaType, setMediaType] = useState<MediaType>('image');
    const [showCollabPanel, setShowCollabPanel] = useState(false);
    const [currentProject, setCurrentProject] = useState<Project | null>(null);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [overrideTokenCost, setOverrideTokenCost] = useState<number | null>(null);

    useEffect(() => {
        setOverrideTokenCost(null);
    }, [activeTab, mediaType]);

    useEffect(() => {
        // Initialize or fetch current project
        const projects = CollaborationService.getProjects();
        let project = projects[0]; // For demo, just take the first one

        if (!project && props.user) {
            project = {
                id: 'demo-project-1',
                workspaceId: 'demo-workspace-1',
                name: 'Synthesized Vision 2026',
                lastUpdate: new Date().toISOString(),
                members: [
                    { id: props.user.email, name: props.user.name, email: props.user.email, role: 'Owner' }
                ],
                versionHistory: [],
                activityLogs: [],
                currentState: {}
            };
            CollaborationService.saveProject(project);
        }
        setCurrentProject(project || null);
    }, [props.user]);

    useEffect(() => {
        const mapping = featureToToolMap[props.initialActiveTool];
        if (mapping) {
            setActiveTab(mapping.tab);
            setMediaType(mapping.type);
        }
    }, [props.initialActiveTool]);

    const renderContent = () => {
        // Handle all specialized professional AI tools
        if ([
          'effects-studio', 'lora-studio', 'face-swap', 'background-remover', 'green-screen', 
          'sketch-to-image', 'image-upscaler', 'photo-restoration', 'photo-colorizer', 'magic-eraser', 
          'image-expand', 'object-replace', 'canvas-expand', 'prompt-builder', 'product-studio', 
          'logo-creator', 'interior-designer', 'character-creator', 'anime-creator', 'pixel-studio', 
          'cinematic-fx', 'light-studio', 'world-builder', 'scene-creator', 'landscape-studio', 
          'motion-fx', 'video-enhancer', 'video-upscaler', 'lip-sync-studio', 'voice-clone', 
          'voice-generator', 'speech-transcriber', 'thumbnail-creator', 'poster-creator', 
          'social-studio', 'background-creator', 'depth-creator', '3d-creator', 'animation-studio', 
          'smart-reframe',
          
          // Image Categories
          'background-remover-image', 'object-remover-image', 'image-enhancer', 'upscale-2k', 'upscale-4k', 
          'style-transfer', 'replace-background', 'replace-object', 'face-restore-image', 'color-correction', 
          'lighting-fix', 'anime-convert', 'sketch-to-photo', 'pencil-sketch-convert',

          // Video Categories
          'video-background-removal', 'video-upscale', 'slow-motion', 'speed-ramp', 'lip-sync-fix', 
          'motion-retarget', 'video-color-grade', 'video-cleanup',

          // Avatar Categories
          'talking-avatar', 'lip-sync-avatar', '3d-avatar-maker', 'cartoon-avatar', 'corporate-avatar',

          // Social Categories
          'auto-shorts-maker', 'auto-caption-generator', 'tiktok-style-edits', 'reels-enhancer', 'shorts-cut-detection',

          // Filter Categories
          'ai-gta-filter', 'ai-jojo-filter', 'comic-filter', 'neon-filter', 'pixel-filter', 
          'manga-shadows', 'glitch-fx', 'bollywood-style', 'hollywood-cinematic', 'vaporwave', 'retro-vhs',

          // Restore Categories
          'image-restore', 'video-restore', 'noise-removal', 'denoiser-remaster', 'super-resolution',

          // Multi-model Categories
          'multi-model-render', '4k-video-generator', 'ultra-enhance', 'raw-image-processor',

          // Fun/Activity Categories
          'cartoonify', 'old-age-filter', 'baby-filter', 'zombie-filter', 'cartoon-video', 
          'ai-dance-generator', 'anime-video-enhancer', 'music-beat-sync',

          // Design/Palette Categories
          'prompt-to-image', 'concept-art', 'logo-generator', 'prompt-to-video', 
          'scene-generator', 'character-animation', 'talking-portrait', 'anime-character', 
          'game-character', 'mascot-character', '3d-character', 'image-to-animation-gen', 
          'video-to-animation-gen', 'motion-animation', 'digital-dance'
        ].includes(props.initialActiveTool)) {
            return (
                <SpecializedPlayground 
                    toolId={props.initialActiveTool}
                    user={props.user}
                    deductTokens={props.deductTokens}
                    onMediaGenerated={props.onMediaGenerated}
                    requireSignIn={props.requireSignIn}
                    onNavigate={props.onNavigate}
                />
            );
        }

        switch (activeTab) {
            case 'dashboard':
                return <StudioDashboard onLaunch={(id) => setActiveTab(id as any)} onNavigate={props.onNavigate} />;
            case 'neural-editing':
                return <NeuralEditingEngine user={props.user} deductTokens={props.deductTokens} onMediaGenerated={props.onMediaGenerated} />;
            case 'neural-hub':
                return (
                    <FalModelShowcase 
                        mediaType={mediaType} 
                        user={props.user}
                        userTokens={props.userTokens}
                        hasTokens={props.hasTokens}
                        deductTokens={props.deductTokens}
                        requireSignIn={props.requireSignIn}
                    />
                );
            case 'brand-engine':
                return <BrandIdentityEngine />;
            case 'movie-studio':
                return (
                    <CinemaDirectorStudio
                        user={props.user}
                        onNavigate={props.onNavigate}
                        requireSignIn={props.requireSignIn}
                        userTokens={props.userTokens}
                        hasTokens={props.hasTokens}
                        deductTokens={props.deductTokens}
                        onMediaGenerated={props.onMediaGenerated}
                        preloadedAssetState={props.preloadedAssetState}
                    />
                );
            case 'agent-labs':
                return <AgentLabs />;
            case 'innovation-hub':
                return <InnovationHub />;
            case 'generate':
                return mediaType === 'image' 
                    ? <ImageGenerator {...props} onCostChange={setOverrideTokenCost} /> 
                    : <VideoGenerator {...props} onCostChange={setOverrideTokenCost} />;
            case 'edit':
                return mediaType === 'image' ? <ImageEditor {...props} /> : <VideoEditor {...props} />;
            case 'style':
                return mediaType === 'image' ? <ImageStyleTransfer {...props} likedPresets={new Set()} followedAuthors={new Set()} onToggleLike={()=>{}} onToggleFollow={()=>{}} allPresets={[]} purchasedPresets={new Set()} onPurchasePreset={()=>{}} onStripePurchase={()=>{}} currency='USD' /> : <VideoStyleTransfer {...props} />;
            case 'compose':
                return props.initialActiveTool === 'ai-tutor' ? <AITutorStudio /> : <WritingAssistant {...props} />;
            case 'batch':
                return mediaType === 'image' ? <BatchEditor {...props} /> : <VideoBatchEditor {...props} />;
            case 'ideation':
                return <IdeationAssistant {...props} />;
            case 'automation':
                return <AutomationStudio {...props} />;
            case 'wallpaper':
                return <WallpaperStudio {...props} />;
            case 'poster-engine':
                return <PosterAutomationStudio {...props} />;
            case 'interior':
                return <InteriorStudio {...props} />;
            case 'advanced-suite':
                return <AdvancedAISuite {...props} />;
            case 'intelligent-pipelines':
                return <IntelligentPipelinesStudio {...props} />;
            case 'sketch-to-video':
                return <IntelligentPipelinesStudio {...props} initialPipeline="sketch-to-video" />;
            case 'multi-layer-inpaint':
                return <IntelligentPipelinesStudio {...props} initialPipeline="multi-layer-inpaint" />;
            case 'vector-brand-kit':
                return <IntelligentPipelinesStudio {...props} initialPipeline="vector-brand-kit" />;
            case 'pipeline-engine':
                return <IntelligentPipelinesStudio {...props} initialPipeline="pipeline-engine" />;
            case 'brand-safe-guardrail':
                return <IntelligentPipelinesStudio {...props} initialPipeline="brand-safe-guardrail" />;
            case 'product-customizer':
                return <IntelligentPipelinesStudio {...props} initialPipeline="product-customizer" />;
            case 'video-soundscaping':
                return <IntelligentPipelinesStudio {...props} initialPipeline="video-soundscaping" />;
            case 'prompt-builder':
                return <IntelligentPipelinesStudio {...props} initialPipeline="prompt-builder" />;
            case 'progressive-rendering':
                return <IntelligentPipelinesStudio {...props} initialPipeline="progressive-rendering" />;
            case 'unified-canvas':
                return <IntelligentPipelinesStudio {...props} initialPipeline="unified-canvas" />;
            case 'enterprise-credit-pool':
                return <IntelligentPipelinesStudio {...props} initialPipeline="enterprise-credit-pool" />;
            case 'vector-outpainting':
                return <IntelligentPipelinesStudio {...props} initialPipeline="vector-outpainting" />;
            case 'product-shadow-staging':
                return <IntelligentPipelinesStudio {...props} initialPipeline="product-shadow-staging" />;
            case 'neural-layer-depth':
                return <IntelligentPipelinesStudio {...props} initialPipeline="neural-layer-depth" />;
            case 'temporal-video-swap':
                return <IntelligentPipelinesStudio {...props} initialPipeline="temporal-video-swap" />;
            case 'identity-animation':
                return <IntelligentPipelinesStudio {...props} initialPipeline="identity-animation" />;
            case 'studio-enhance':
                return <EverydayMediaStudio {...props} initialTool="studio-enhance" />;
            case 'smart-crop-framing':
                return <EverydayMediaStudio {...props} initialTool="smart-crop-framing" />;
            case 'watermark-eraser':
                return <EverydayMediaStudio {...props} initialTool="watermark-eraser" />;
            case 'pro-headshot':
                return <EverydayMediaStudio {...props} initialTool="pro-headshot" />;
            case 'ecommerce-white-bg':
                return <EverydayMediaStudio {...props} initialTool="ecommerce-white-bg" />;
            case 'anime-cartoon-pop':
                return <EverydayMediaStudio {...props} initialTool="anime-cartoon-pop" />;
            case 'video-stabilization':
                return <EverydayMediaStudio {...props} initialTool="video-stabilization" />;
            case 'video-aspect-converter':
                return <EverydayMediaStudio {...props} initialTool="video-aspect-converter" />;
            case 'cinematic-slow-mo':
                return <EverydayMediaStudio {...props} initialTool="cinematic-slow-mo" />;
            case 'virtual-try-on':
                return <AdvancedCreativeMarketingStudio {...props} initialTool="virtual-try-on" />;
            case 'text-to-texture':
                return <AdvancedCreativeMarketingStudio {...props} initialTool="text-to-texture" />;
            case 'face-variant-studio':
                return <AdvancedCreativeMarketingStudio {...props} initialTool="face-variant-studio" />;
            case 'visual-translator':
                return <AdvancedCreativeMarketingStudio {...props} initialTool="visual-translator" />;
            case 'vector-icon-kit':
                return <AdvancedCreativeMarketingStudio {...props} initialTool="vector-icon-kit" />;
            case 'lip-sync-video':
                return <AdvancedCreativeMarketingStudio {...props} initialTool="lip-sync-video" />;
            case 'cinemagraph-studio':
                return <AdvancedCreativeMarketingStudio {...props} initialTool="cinemagraph-studio" />;
            case 'camera-fly-through':
                return <AdvancedCreativeMarketingStudio {...props} initialTool="camera-fly-through" />;
            case 'auto-tagging-metadata':
                return <AdvancedCreativeMarketingStudio {...props} initialTool="auto-tagging-metadata" />;
            case 'smart-edit':
                return <SmartDrawToEdit {...props} />;
            case 'projects':
                return <ProjectCanvasesWorkspace user={props.user} onNavigate={props.onNavigate} />;
            case 'favorites':
                return <FavoritesPage user={props.user} onNavigate={props.onNavigate} />;
            case 'settings':
                return <AccountSettingsPage user={props.user} onUpdateUser={props.onUpdateUser} onNavigate={props.onNavigate} />;
            case 'templates':
                return <WorkflowPresetsStudio user={props.user} onNavigate={props.onNavigate} />;
            case 'anim-keyframe-tween':
            case 'anim-puppet-rig':
            case 'anim-sprite-forge':
            case 'anim-parallax-depth':
            case 'anim-kinetic-type':
            case 'anim-onion-skin':
            case 'edit-timeline-composer':
            case 'edit-transcript-cut':
            case 'edit-kinetic-captions':
            case 'edit-scene-detector':
            case 'edit-broll-matcher':
            case 'edit-master-exporter':
            case 'color-lut-grader':
            case 'color-shot-match':
            case 'color-skin-retouch':
            case 'color-hdr-scopes':
            case 'color-film-texture':
            case 'audio-stem-splitter':
            case 'audio-music-forge':
            case 'audio-voice-master':
            case 'audio-beat-sync':
            case 'audio-dubbing-sync':
            case 'batch-csv-generator':
            case 'batch-3d-mockup':
            case 'batch-brand-vault':
            case 'batch-reverse-prompt':
            case 'batch-compare-slider':
                return (
                    <EditingSuiteWorkbenches
                        toolId={activeTab as FeaturePageId}
                        user={props.user}
                        onNavigate={props.onNavigate}
                        requireSignIn={props.requireSignIn}
                        deductTokens={props.deductTokens}
                        onMediaGenerated={props.onMediaGenerated}
                    />
                );
            default:
                return <ImageGenerator {...props} />;
        }
    };

    const handleRestore = (versionId: string) => {
        if (!currentProject || !props.user) return;
        const updated = CollaborationService.restoreVersion(currentProject, versionId, props.user);
        setCurrentProject(updated);
        showToast('Project restored to selected version.', 'success');
    };

    const handleAction = (summary: string) => {
        if (!currentProject || !props.user) return;
        const updated = CollaborationService.createSnapshot(currentProject, props.user, summary);
        setCurrentProject(updated);
    };

    const toolToFeatureMap: Record<CreativeToolId, FeaturePageId> = {
        'dashboard': 'home-main',
        'advanced-suite': 'advanced-ai-suite',
        'intelligent-pipelines': 'advanced-ai-suite',
        'sketch-to-video': 'sketch-to-video',
        'multi-layer-inpaint': 'multi-layer-inpaint',
        'vector-brand-kit': 'vector-brand-kit',
        'pipeline-engine': 'pipeline-engine',
        'brand-safe-guardrail': 'brand-safe-guardrail',
        'product-customizer': 'product-customizer',
        'video-soundscaping': 'video-soundscaping',
        'prompt-builder': 'prompt-builder',
        'progressive-rendering': 'progressive-rendering',
        'unified-canvas': 'unified-canvas',
        'enterprise-credit-pool': 'enterprise-credit-pool',
        'vector-outpainting': 'vector-outpainting',
        'product-shadow-staging': 'product-shadow-staging',
        'neural-layer-depth': 'neural-layer-depth',
        'temporal-video-swap': 'temporal-video-swap',
        'identity-animation': 'identity-animation',
        'studio-enhance': 'studio-enhance',
        'smart-crop-framing': 'smart-crop-framing',
        'watermark-eraser': 'watermark-eraser',
        'pro-headshot': 'pro-headshot',
        'ecommerce-white-bg': 'ecommerce-white-bg',
        'anime-cartoon-pop': 'anime-cartoon-pop',
        'video-stabilization': 'video-stabilization',
        'video-aspect-converter': 'video-aspect-converter',
        'cinematic-slow-mo': 'cinematic-slow-mo',
        'virtual-try-on': 'virtual-try-on',
        'text-to-texture': 'text-to-texture',
        'face-variant-studio': 'face-variant-studio',
        'visual-translator': 'visual-translator',
        'vector-icon-kit': 'vector-icon-kit',
        'lip-sync-video': 'lip-sync-video',
        'cinemagraph-studio': 'cinemagraph-studio',
        'camera-fly-through': 'camera-fly-through',
        'auto-tagging-metadata': 'auto-tagging-metadata',
        'generate': mediaType === 'image' ? 'ai-image-generator' : 'ai-video-generator',
        'edit': mediaType === 'image' ? 'ai-editing-suite' : 'video-editor',
        'style': mediaType === 'image' ? 'style-transfer' : 'style-transfer-video',
        'batch': mediaType === 'image' ? 'batch-edit' : 'video-batch-editor',
        'compose': 'writing-assistant',
        'automation': 'automation-studio',
        'poster-engine': 'poster-automation',
        'neural-editing': 'neural-editing',
        'wallpaper': 'wallpaper-generator',
        'interior': 'interior-redesign',
        'smart-edit': 'smart-draw-to-edit',
        'neural-hub': 'all-ai-models',
        'brand-engine': 'ai-design-studio',
        'movie-studio': 'movie-studio',
        'agent-labs': 'agent-labs',
        'innovation-hub': 'innovation-hub',
        'ideation': 'ideation',
        'background': 'replace-background',
        'upscale': 'upscale-4k',
        'projects': 'my-projects',
        'favorites': 'favorites',
        'settings': 'workspace-settings',
        'templates': 'my-templates',
        'anim-keyframe-tween': 'anim-keyframe-tween',
        'anim-puppet-rig': 'anim-puppet-rig',
        'anim-sprite-forge': 'anim-sprite-forge',
        'anim-parallax-depth': 'anim-parallax-depth',
        'anim-kinetic-type': 'anim-kinetic-type',
        'anim-onion-skin': 'anim-onion-skin',
        'edit-timeline-composer': 'edit-timeline-composer',
        'edit-transcript-cut': 'edit-transcript-cut',
        'edit-kinetic-captions': 'edit-kinetic-captions',
        'edit-scene-detector': 'edit-scene-detector',
        'edit-broll-matcher': 'edit-broll-matcher',
        'edit-master-exporter': 'edit-master-exporter',
        'color-lut-grader': 'color-lut-grader',
        'color-shot-match': 'color-shot-match',
        'color-skin-retouch': 'color-skin-retouch',
        'color-hdr-scopes': 'color-hdr-scopes',
        'color-film-texture': 'color-film-texture',
        'audio-stem-splitter': 'audio-stem-splitter',
        'audio-music-forge': 'audio-music-forge',
        'audio-voice-master': 'audio-voice-master',
        'audio-beat-sync': 'audio-beat-sync',
        'audio-dubbing-sync': 'audio-dubbing-sync',
        'batch-csv-generator': 'batch-csv-generator',
        'batch-3d-mockup': 'batch-3d-mockup',
        'batch-brand-vault': 'batch-brand-vault',
        'batch-reverse-prompt': 'batch-reverse-prompt',
        'batch-compare-slider': 'batch-compare-slider',
    };

    const currentFeatureId = toolToFeatureMap[activeTab];
    const featureData = featuresData[currentFeatureId] || featuresData[props.initialActiveTool] || featuresData['ai-image-generator'];
    const [showInfo, setShowInfo] = useState(true);

    return (
        <div className="flex flex-col min-h-screen bg-studio-gradient relative selection:bg-white/20">
            <AnimatePresence>
                {showCollabPanel && currentProject && props.user && (
                    <CollaborationPanel 
                        project={currentProject}
                        user={props.user}
                        onRestore={handleRestore}
                        onClose={() => setShowCollabPanel(false)}
                        onUpdateProject={setCurrentProject}
                    />
                )}
            </AnimatePresence>

            {/* Feature Info Sidebar (Integrated Explanation) */}
            <AnimatePresence>
                {showInfo && featureData && activeTab !== 'dashboard' && (
                    <motion.div 
                        initial={{ opacity: 0, x: -300 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -300 }}
                        className="fixed left-0 top-1/2 -translate-y-1/2 z-[100] w-[280px] p-6 bg-black/60 backdrop-blur-3xl border-y border-r border-white/10 rounded-r-[40px] shadow-[40px_0_100px_rgba(0,0,0,0.8)] hidden xl:block"
                    >
                        <button 
                            onClick={() => setShowInfo(false)}
                            className="absolute top-6 right-6 w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-slate-500 hover:text-white transition-colors"
                        >
                            <MoreHorizontal size={14} />
                        </button>

                        <div className="space-y-6">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-xl bg-[#10161B] border border-[#26313A] flex items-center justify-center p-1.5 shadow-lg text-[#8DB8CC]">
                                    {React.cloneElement(featureData.icon as React.ReactElement<any>, { size: 16, className: 'text-[#8DB8CC]' } as any)}
                                </div>
                                <h3 className="text-xs font-black text-white uppercase tracking-widest leading-tight">{featureData.name}</h3>
                            </div>
                            
                            <p className="text-[11px] text-slate-400 font-medium leading-relaxed">
                                {featureData.description}
                            </p>

                            <div className="space-y-4 pt-4 border-t border-white/5">
                                <div className="flex items-center gap-2 text-[9px] font-black text-white uppercase tracking-widest">
                                    <Sparkles size={12} className="text-[#8DB8CC]" />
                                    Key Capabilities
                                </div>
                                <ul className="space-y-2">
                                    {['Neural Synthesis', 'Recursive Refinement', 'Style Transfer'].map((cap, i) => (
                                        <li key={i} className="flex items-center gap-2 text-[9px] text-slate-500 font-mono">
                                            <div className="w-1 h-1 rounded-full bg-[#8DB8CC]" />
                                            {cap}
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#10161B] border border-[#26313A]">
                                <p className="text-[9px] text-[#AFC3CF] font-bold tracking-wide italic">Pro Tip: Use the 'Neural_Link' command for localized context synthesis.</p>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {!showInfo && activeTab !== 'dashboard' && (
                <button 
                    onClick={() => setShowInfo(true)}
                    className="fixed left-0 top-1/2 -translate-y-1/2 z-[99] w-8 h-20 bg-black/40 backdrop-blur-md border border-white/10 rounded-r-2xl flex items-center justify-center text-slate-500 hover:text-studio-accent-cyan transition-all group hidden xl:flex"
                >
                    <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
                </button>
            )}

            <header className="sticky top-0 z-30 bg-[#0a0a14]/85 border-b border-white/12 min-h-16 py-2.5 flex flex-wrap items-center px-6 shadow-[0_15px_40px_rgba(0,0,0,0.5)] backdrop-blur-3xl transition-all duration-300">
                <div className="flex flex-wrap items-center gap-2 flex-grow">
                    <div className="flex items-center gap-2.5 mr-4 pr-4 border-r border-white/10">
                        <div className="w-6.5 h-6.5 rounded-lg bg-[#10161B] border border-[#26313A] flex items-center justify-center p-1 shadow-[0_0_15px_rgba(141,184,204,0.2)]">
                             <Activity size={15} className="text-[#8DB8CC]" />
                        </div>
                        <span className="text-[12px] sm:text-xs font-black text-white uppercase tracking-[0.2em] italic">NEURAL_OS</span>
                    </div>
                    
                    <div className="relative">
                        <button
                            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                            className="px-4.5 h-10 rounded-xl bg-gradient-to-b from-[#10161B] to-[#0A0E12] border border-[#26313A] hover:border-[#AFC3CF]/40 text-white font-black text-xs uppercase tracking-widest flex items-center gap-2.5 transition-all shadow-[0_4px_20px_rgba(0,0,0,0.3)] active:scale-98 cursor-pointer hover:-translate-y-0.5"
                        >
                            <span className="text-[#8DB8CC]">⚡</span>
                            <span>Workspace</span>
                            <ChevronDown size={14} className={`text-slate-400 transition-transform duration-300 ${isDropdownOpen ? 'rotate-180 text-white' : ''}`} />
                        </button>

                        <AnimatePresence>
                            {isDropdownOpen && (
                                <>
                                    <div 
                                        className="fixed inset-0 z-40" 
                                        onClick={() => setIsDropdownOpen(false)} 
                                    />
                                    <motion.div
                                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                        transition={{ duration: 0.15, ease: 'easeOut' }}
                                        className="absolute left-0 mt-2.5 z-50 w-72 bg-[#09090f]/95 backdrop-blur-2xl border border-white/15 rounded-2xl p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] grid grid-cols-1 gap-1 max-h-[80vh] overflow-y-auto custom-scrollbar"
                                    >
                                        <div className="px-3.5 py-1.5 border-b border-white/5 mb-1.5 flex justify-between items-center">
                                            <span className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Active Core Modules</span>
                                        </div>
                                        {TABS.map(tab => {
                                            const isSelected = activeTab === tab.id;
                                            return (
                                                <button
                                                    key={tab.id}
                                                    onClick={() => {
                                                        setActiveTab(tab.id);
                                                        setIsDropdownOpen(false);
                                                        if (props.user) {
                                                            handleAction(`Switched to ${tab.name} tool`);
                                                        }
                                                    }}
                                                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-black tracking-wider transition-all flex items-center justify-between border cursor-pointer ${
                                                        isSelected 
                                                        ? 'bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF] text-[#050709] border-transparent shadow-[0_4px_20px_rgba(255,255,255,0.3)] font-black scale-[1.02]' 
                                                        : 'text-slate-300 border-transparent hover:bg-white/5 hover:text-white hover:-translate-y-0.5'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-sm opacity-90">{tab.icon}</span>
                                                        <span className="font-mono uppercase">{tab.name}</span>
                                                    </div>
                                                    {isSelected && (
                                                        <span className="w-1.5 h-1.5 rounded-full bg-[#050709] shadow-[0_0_8px_rgba(0,0,0,0.5)]" />
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </motion.div>
                                </>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Quick indicator of currently selected workspace next to button */}
                    <div className="flex items-center gap-2 pl-3 border-l border-white/10 text-slate-500 text-[10px] sm:text-xs font-mono uppercase tracking-widest">
                        <span>/</span>
                        <span className="text-white font-extrabold">{TABS.find(t => t.id === activeTab)?.name}</span>
                    </div>

                </div>
                
                <div className="flex items-center gap-4 ml-4">
                    {activeTab !== 'dashboard' && activeTab !== 'compose' && activeTab !== 'ideation' && activeTab !== 'projects' && activeTab !== 'templates' && !activeTab.startsWith('anim-') && !activeTab.startsWith('edit-') && !activeTab.startsWith('color-') && !activeTab.startsWith('audio-') && !activeTab.startsWith('batch-') && (
                        <div className="glass-panel p-0.5 rounded-xl border border-white/10 shadow-lg">
                            <MediaTypeToggle value={mediaType as any} onChange={setMediaType as any} disabled={!TABS.find(t=>t.id===activeTab)?.supportsVideo} />
                        </div>
                    )}
                </div>
            </header>
            
            <main className={`flex-grow ${activeTab === 'dashboard' ? 'p-0' : 'p-4 lg:p-6'} max-w-screen-2xl mx-auto w-full`}>
                <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={`${activeTab}-${mediaType}`}
                    className={`${activeTab === 'dashboard' ? '' : 'glass-panel p-4 lg:p-6 border-white/10'} min-h-[80vh] relative transition-all duration-700`}
                >
                    {/* Ambient Background Glows */}
                    {activeTab !== 'dashboard' && (
                        <>
                            <div className="absolute top-0 right-0 w-96 h-96 bg-[#8DB8CC]/5 blur-[120px] -z-10 pointer-events-none" />
                            <div className="absolute bottom-0 left-0 w-96 h-96 bg-white/[0.02] blur-[120px] -z-10 pointer-events-none" />
                        </>
                    )}
                    
                    <div className="relative z-10">
                        {activeTab !== 'dashboard' && activeTab !== 'poster-engine' && activeTab !== 'projects' && activeTab !== 'templates' && !activeTab.startsWith('anim-') && !activeTab.startsWith('edit-') && !activeTab.startsWith('color-') && !activeTab.startsWith('audio-') && !activeTab.startsWith('batch-') && currentFeatureId && featuresData[currentFeatureId] && (
                            <FeatureIntro feature={featuresData[currentFeatureId]!} overrideTokenCost={overrideTokenCost} />
                        )}
                        {renderContent()}
                    </div>
                </motion.div>
            </main>
        </div>
    );
};

export default CreativeStudio;
