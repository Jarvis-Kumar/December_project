
import React from 'react';
import { FeaturePageId } from '../types';
import { TokenPricing } from '../services/tokenPricingConfig';
import { 
  Home, 
  Image as ImageIcon, 
  Video, 
  Wand2, 
  Palette, 
  Layout, 
  Folder, 
  Heart,
  Zap, 
  Users, 
  Settings, 
  Star, 
  GraduationCap, 
  Binary, 
  BookOpen, 
  Presentation, 
  ClipboardList,
  Cpu,
  Layers,
  Sparkles,
  MousePointer2,
  Box,
  HardDrive,
  CreditCard,
  Mail,
  Film,
  Boxes,
  ShieldCheck,
  Grid3X3,
  Headphones,
  Compass,
  SplitSquareVertical,
  Paintbrush,
  Maximize2,
  SunMedium,
  Layers2,
  Repeat,
  SlidersHorizontal,
  Crop,
  Eraser,
  UserCheck,
  ShoppingBag,
  Smile,
  Tv,
  Clock,
  Shirt,
  Languages,
  Package,
  Mic,
  Waves,
  Tag,
  Workflow,
  Bot,
  Music,
  Volume2,
  Scissors,
  Aperture,
  Type,
  Eye,
  Activity,
  Monitor,
  Play,
  Sliders
} from 'lucide-react';

export interface FeatureDefinition {
  id: FeaturePageId;
  name: string;
  icon: React.ReactElement;
  description: string;
  longDescription: string;
  tokenCost: number;
  isTopFeature?: boolean;
  toolComponent?: 'CreativeStudio' | 'AvatarStudio' | 'ShortsStudio' | 'Placeholder';
  whyCool: { title: string; description: string }[];
  howItWorks: string;
  galleryImages: string[];
  useCases: { title: string; description: string }[];
  faqs: { question: string; answer: string }[];
}

export interface SidebarItemConfig {
    type: 'button-primary' | 'button-secondary' | 'link' | 'header' | 'divider' | 'socials';
    id?: FeaturePageId;
    name?: string;
    icon?: React.ReactElement;
    beta?: boolean;
    featureCount?: number;
    badge?: string;
}

const placeholderContent = (name: string) => ({
  longDescription: `Explore the full potential of ${name} and unlock new creative possibilities. This tool is designed for excellence.`,
  whyCool: [{ title: "Powerful", description: "Utilizes state-of-the-art AI for top-tier results." }, { title: "Fast", description: "Optimized for speed, delivering results in seconds." }, { title: "Versatile", description: "Perfect for a wide range of creative projects." }],
  howItWorks: `Our advanced AI analyzes your input and leverages vast datasets of linguistic information to generate a unique, high-quality result that matches your creative vision with ${name}.`,
  galleryImages: [],
  useCases: [{ title: "Business", description: `Create professional ${name} content for your brand.` }, { title: "Academic", description: "Perfect for students and researchers." }, { title: "Creative", description: "Bring your writing ideas to life." }],
  faqs: [{ question: `Is ${name} easy to use?`, answer: "Yes, our tools are designed with a user-friendly interface to be intuitive for both beginners and professionals." }, { question: "What can I create?", answer: "Anything you can imagine! From optimized emails to rephrased manuscripts." }],
});

export const featuresData: Partial<Record<FeaturePageId, FeatureDefinition>> = {
    'home-main': { id: 'home-main', name: 'Dashboard', icon: <Home />, description: 'Central Command for your AI automation.', tokenCost: 0, ...placeholderContent('Home') },
    'explore': { id: 'explore', name: 'Templates', icon: <Layout />, description: 'Pre-built automation workflows.', tokenCost: 0, ...placeholderContent('Explore') },
    'projects': { id: 'projects', name: 'Active Canvases', icon: <Folder />, description: 'Your current projects.', tokenCost: 0, ...placeholderContent('Projects') },
    'ai-tools': { id: 'ai-tools', name: 'Toolbox', icon: <Cpu />, description: 'Deep access to all AI engines.', tokenCost: 0, ...placeholderContent('AI Tools') },
    
    'ai-image-generator': { id: 'ai-image-generator', name: 'AI Image Generator', icon: <ImageIcon />, description: 'Generate unique images instantly.', tokenCost: TokenPricing.features.imageGeneration, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Image Engine') },
    'cinema-director': {
        id: 'cinema-director',
        name: 'Cinema & Enterprise Movie Studio',
        icon: <Film className="text-amber-300" />,
        description: 'High-end multi-scene movie & corporate film director suite with ARRI/RED optics, Kodak LUT mastering, and continuous master reel export.',
        tokenCost: TokenPricing.features.cinemaDirectorCorporate,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Cinema & Enterprise Movie Studio')
    },
    'blueprint-studio': {
        id: 'blueprint-studio',
        name: 'Blueprint CAD Studio',
        icon: <Compass className="text-sky-400" />,
        description: 'Multi-page architectural, structural, MEP & industrial blueprint converter. Upload 1 or multiple images to generate annotated cyanotype blueprint pages.',
        tokenCost: TokenPricing.features.blueprintPerPage,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Blueprint CAD Studio')
    },
    'algo-assistant': {
        id: 'algo-assistant',
        name: 'Algo Assistant',
        icon: <Bot className="text-emerald-400" />,
        description: 'Expert AlgoEdit platform guide, credit-saving advisor, prompt architect, and general AI assistant with persistent saved history and floating companion toggle.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Algo Assistant')
    },
    'ai-video-generator': { id: 'ai-video-generator', name: 'AI Video Generator', icon: <Video />, description: 'Cinematic clips from text prompts.', tokenCost: TokenPricing.features.videoGeneration, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Video Engine') },
    'ai-editing-suite': { id: 'ai-editing-suite', name: 'AI Editing Suite', icon: <Wand2 />, description: 'Complete AI-powered video and image editing.', tokenCost: TokenPricing.features.imageEdit, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Editing Suite') },
    'ai-design-studio': { id: 'ai-design-studio', name: 'AI Design Studio', icon: <Palette />, description: 'Collaborative AI design environment.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Design Studio') },
    'ai-thumbnail-maker': { id: 'ai-thumbnail-maker', name: 'AI Thumbnail Maker', icon: <ImageIcon />, description: 'High-CTR YouTube thumbnails with AI.', tokenCost: TokenPricing.features.imageGeneration, toolComponent: 'CreativeStudio', ...placeholderContent('Thumbnail Maker') },
    'ai-template-hub': { id: 'ai-template-hub', name: 'AI Template Hub', icon: <Layout />, description: 'Professional AI-ready templates.', tokenCost: 5, toolComponent: 'Placeholder', ...placeholderContent('Template Hub') },
    'adaptive-design': { id: 'adaptive-design', name: 'Adaptive Design', icon: <Palette />, description: 'Design that responds to user intent.', tokenCost: 8, toolComponent: 'Placeholder', ...placeholderContent('Adaptive Design') },
    'interactive-editing': { id: 'interactive-editing', name: 'Interactive Editing', icon: <Wand2 />, description: 'Real-time interactive AI editing.', tokenCost: 6, toolComponent: 'CreativeStudio', ...placeholderContent('Interactive Editing') },

    'ai-tutor': { id: 'ai-tutor', name: 'AI Tutor', icon: <GraduationCap />, description: 'Personalized learning through AI.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('AI Tutor') },
    'homework-helper': { id: 'homework-helper', name: 'Homework Helper', icon: <Layers />, description: 'AI-assisted academic problem solving.', tokenCost: 5, toolComponent: 'CreativeStudio', ...placeholderContent('Homework Helper') },
    'diagram-creator': { id: 'diagram-creator', name: 'Diagram Creator', icon: <Binary />, description: 'Visual diagrams from natural language.', tokenCost: 15, toolComponent: 'CreativeStudio', ...placeholderContent('Diagram Creator') },
    'quiz-generator': { id: 'quiz-generator', name: 'Quiz & Exam Generator', icon: <ClipboardList />, description: 'Automate assessment creation.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Quiz Generator') },
    'visual-learning': { id: 'visual-learning', name: 'Visual Learning AI', icon: <Presentation />, description: 'Convert concepts to visual explainers.', tokenCost: 20, toolComponent: 'CreativeStudio', ...placeholderContent('Visual Learning') },

    'all-ai-models': { id: 'all-ai-models', name: 'Neural Hub', icon: <Box />, description: 'Access and compare various AI models.', tokenCost: 5, toolComponent: 'CreativeStudio', ...placeholderContent('Neural Hub') },
    'advanced-ai-suite': { 
        id: 'advanced-ai-suite', 
        name: 'Advanced AI Suite', 
        icon: <Sparkles className="text-cyan-400" />, 
        description: '20 Production-grade AI editing models for inpainting, object removal, 4K restoration, video element swapping, and marketing generation.', 
        tokenCost: 10, 
        isTopFeature: true, 
        toolComponent: 'CreativeStudio', 
        ...placeholderContent('Advanced AI Suite') 
    },
    'neural-editing': { 
        id: 'neural-editing', 
        name: 'AI Neural Engine', 
        icon: <Cpu />, 
        description: 'Advanced Media Understanding and automatic cinematic style recreation.', 
        tokenCost: 15, 
        isTopFeature: true, 
        toolComponent: 'CreativeStudio', 
        ...placeholderContent('AI Neural Engine') 
    },
    'poster-automation': { 
        id: 'poster-automation', 
        name: 'AI Poster Forge', 
        icon: <ImageIcon />, 
        description: 'Automated high-quality poster & banner generation.', 
        tokenCost: 20, 
        isTopFeature: true, 
        toolComponent: 'CreativeStudio', 
        ...placeholderContent('Poster Forge') 
    },
    'my-projects': { id: 'my-projects', name: 'Project Canvases', icon: <Layers />, description: 'Spatial multi-layer artboards with resolution presets, color profiles, and revision snapshots.', tokenCost: 0, toolComponent: 'Placeholder', ...placeholderContent('Project Canvases') },
    'my-templates': { id: 'my-templates', name: 'Workflow Presets', icon: <Workflow />, description: 'Reusable multi-step AI pipeline chains with batch execution, model bindings, and JSON recipes.', tokenCost: 0, toolComponent: 'Placeholder', ...placeholderContent('Workflow Presets') },
    'favorites': { id: 'favorites', name: 'Bookmarked Tools', icon: <Heart />, description: 'Quick access to your preferred studio tools.', tokenCost: 0, toolComponent: 'Placeholder', ...placeholderContent('Bookmarked Tools') },
    'team-management': { id: 'team-management' as any, name: 'Production Team Hub', icon: <Users />, description: 'Multi-editor workspace, real-time collaboration, and asset version history.', tokenCost: 0, toolComponent: 'Placeholder', ...placeholderContent('Production Team Hub') },
    'workspace-settings': { id: 'workspace-settings', name: 'Studio Preferences', icon: <Settings />, description: 'Studio configuration, layout, and workspace preferences.', tokenCost: 0, toolComponent: 'Placeholder', ...placeholderContent('Studio Preferences') },
    'r2-storage': { id: 'r2-storage' as any, name: 'Studio Media Vault', icon: <HardDrive />, description: 'High-performance cloud media storage with dedicated user directories and 4K asset hosting.', tokenCost: 0, toolComponent: 'Placeholder', ...placeholderContent('Studio Media Vault') },
    'razorpay-billing': { id: 'razorpay-billing' as any, name: 'Studio Credits & Invoicing', icon: <CreditCard />, description: 'Manage compute credit bundles, studio tier upgrades, and automated invoice records.', tokenCost: 0, toolComponent: 'Placeholder', ...placeholderContent('Studio Credits & Invoicing') },
    'email-testing': { id: 'email-testing' as any, name: 'Client Dispatch & Alerts', icon: <Mail />, description: 'Automated client delivery dispatches, render notifications, and delivery telemetry logs.', tokenCost: 0, toolComponent: 'Placeholder', ...placeholderContent('Client Dispatch & Alerts') },
    
    'sketch-to-video': { 
        id: 'sketch-to-video', 
        name: 'Sketch-to-Commercial Video Studio', 
        icon: <Film className="text-cyan-400" />, 
        description: 'Convert sketches and brand assets into professional 4K commercial promotional videos (ControlNet + FLUX Redux + AuraSR + Kling Video).', 
        tokenCost: 35, 
        isTopFeature: true, 
        toolComponent: 'CreativeStudio', 
        ...placeholderContent('Sketch-to-Commercial Video Studio') 
    },
    'multi-layer-inpaint': { 
        id: 'multi-layer-inpaint', 
        name: 'Infinite Canvas Multi-Layer Inpainting', 
        icon: <Layers className="text-purple-400" />, 
        description: 'Automatically separate image objects into editable layers with SAM-3 & BiRefNet v2 for non-destructive AI inpainting.', 
        tokenCost: 15, 
        isTopFeature: true, 
        toolComponent: 'CreativeStudio', 
        ...placeholderContent('Infinite Canvas Multi-Layer Inpainting') 
    },
    'vector-brand-kit': { 
        id: 'vector-brand-kit', 
        name: 'Automated Vector Brand Kit Generator', 
        icon: <Palette className="text-emerald-400" />, 
        description: 'Generate scalable vector brand packages including SVG logos, color palettes, typography, and commercial mockups with Recraft v4 & FLUX.', 
        tokenCost: 20, 
        isTopFeature: true, 
        toolComponent: 'CreativeStudio', 
        ...placeholderContent('Automated Vector Brand Kit Generator') 
    },
    'pipeline-engine': { 
        id: 'pipeline-engine', 
        name: 'Shared Multi-Model Pipeline Engine', 
        icon: <Boxes className="text-amber-400" />, 
        description: 'Autonomous multi-model graph execution, sequential & parallel orchestration, async job tracking, and credit ledger.', 
        tokenCost: 25, 
        isTopFeature: true, 
        toolComponent: 'CreativeStudio', 
        ...placeholderContent('Shared Multi-Model Pipeline Engine') 
    },
    'brand-safe-guardrail': {
        id: 'brand-safe-guardrail',
        name: 'Automated Brand-Safe Guardrail',
        icon: <ShieldCheck className="text-cyan-400" />,
        description: 'Autonomous visual defect analysis, brand guideline verification, and masked inpainting with FLUX.1 [pro], Llama-3-Vision, and FLUX Fill.',
        tokenCost: 16,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Automated Brand-Safe Guardrail')
    },
    'product-customizer': {
        id: 'product-customizer',
        name: 'Multi-Angle AI Product Customizer',
        icon: <Grid3X3 className="text-emerald-400" />,
        description: 'Generate 6 photorealistic product camera angles with lighting and background variations using SAM-3, FLUX.1 Redux, and FLUX Fill.',
        tokenCost: 25,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Multi-Angle AI Product Customizer')
    },
    'video-soundscaping': {
        id: 'video-soundscaping',
        name: 'Contextual AI Video Soundscaping',
        icon: <Headphones className="text-purple-400" />,
        description: 'Timeline-aligned Foley sound effects and cinematic background audio generation using Kling, vision scene analysis, Stable Audio, and FFmpeg.',
        tokenCost: 20,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Contextual AI Video Soundscaping')
    },
    'prompt-builder': {
        id: 'prompt-builder',
        name: 'AI-Guided Prompt Builder',
        icon: <Compass className="text-amber-400" />,
        description: 'Curated industry, visual style, mood, aspect ratio, and platform selectors with automatic LLM prompt synthesis and FLUX.1 generation.',
        tokenCost: 2,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI-Guided Prompt Builder')
    },
    'progressive-rendering': {
        id: 'progressive-rendering',
        name: 'Progressive AI Preview & Rendering',
        icon: <SplitSquareVertical className="text-cyan-400" />,
        description: 'Instant sub-second draft preview with FLUX Schnell evolving seamlessly into high-fidelity FLUX Pro final renders with split comparison.',
        tokenCost: 14,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Progressive AI Preview & Rendering')
    },
    'unified-canvas': {
        id: 'unified-canvas',
        name: 'Unified Non-Destructive AI Editing Canvas',
        icon: <Paintbrush className="text-pink-400" />,
        description: 'Single-session non-destructive editing canvas with SAM-3 object selection, object removal, FLUX Fill inpainting, BiRefNet background cutout, and Fabric.js.',
        tokenCost: 18,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Unified Non-Destructive AI Editing Canvas')
    },
    'enterprise-credit-pool': {
        id: 'enterprise-credit-pool',
        name: 'Shared Enterprise AI Credit Pool',
        icon: <CreditCard className="text-emerald-400" />,
        description: 'Shared workspace credit balance, centralized Stripe billing, team member invitations, role permissions, and model-specific cost ledger.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Shared Enterprise AI Credit Pool')
    },
    'vector-outpainting': {
        id: 'vector-outpainting',
        name: 'Vectorized Brand Layouts & Infinite Canvas Outpainting',
        icon: <Maximize2 className="text-cyan-400" />,
        description: 'AI vector graphic generation with recraft/v4-pro, infinite canvas expansion, AI background outpainting, editable typography layers, brand consistency, and SVG export.',
        tokenCost: 20,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Vectorized Brand Layouts & Infinite Canvas Outpainting')
    },
    'product-shadow-staging': {
        id: 'product-shadow-staging',
        name: 'Multi-View Product Staging with Consistent Shadows',
        icon: <SunMedium className="text-amber-400" />,
        description: 'Multi-angle product staging with bria/fibo-2/edit, SAM-3 segmentation, BiRefNet cutout, front/45°/flat-lay staging, consistent lighting presets, and realistic contact shadows.',
        tokenCost: 22,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Multi-View Product Staging with Consistent Shadows')
    },
    'neural-layer-depth': {
        id: 'neural-layer-depth',
        name: 'Neural Layer Deconstruction & Depth Isolation',
        icon: <Layers2 className="text-purple-400" />,
        description: 'Automatic image layer deconstruction with SAM-3, BiRefNet alpha matting, depth estimation maps, depth-aware layer organization, brightness/contrast controls, and JSON metadata.',
        tokenCost: 18,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Neural Layer Deconstruction & Depth Isolation')
    },
    'temporal-video-swap': {
        id: 'temporal-video-swap',
        name: 'Direct Temporal Video Element Swapping & Continuity',
        icon: <Repeat className="text-emerald-400" />,
        description: 'Video-to-video editing with Kling O3 Pro, moving object tracking across frames, temporal consistency processing, clothing & appearance modification, and background preservation.',
        tokenCost: 28,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Direct Temporal Video Element Swapping & Continuity')
    },
    'identity-animation': {
        id: 'identity-animation',
        name: 'Multi-Frame Identity Consistency for Animation',
        icon: <Users className="text-pink-400" />,
        description: 'Reference-to-video character generation using Alibaba Wan 3.0 Prime, reusable character profile library, multi-scene character animation, and identity consistency verification.',
        tokenCost: 25,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Multi-Frame Identity Consistency for Animation')
    },
    'studio-enhance': {
        id: 'studio-enhance',
        name: 'One-Click Studio Quality Enhance',
        icon: <SlidersHorizontal className="text-cyan-400" />,
        description: 'Automatic image enhancement, exposure correction, dynamic range HDR adjustment, image sharpening, white balance calibration, and real-time before-and-after preview.',
        tokenCost: 10,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('One-Click Studio Quality Enhance')
    },
    'smart-crop-framing': {
        id: 'smart-crop-framing',
        name: 'Smart Crop & Auto-Framing',
        icon: <Crop className="text-teal-400" />,
        description: 'Automatic subject detection, subject-aware framing, 1:1 square crop, 4:5 portrait crop, 16:9 landscape crop, custom aspect ratios, and manual crop adjustments.',
        tokenCost: 8,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Smart Crop & Auto-Framing')
    },
    'watermark-eraser': {
        id: 'watermark-eraser',
        name: 'Text & Watermark Eraser',
        icon: <Eraser className="text-amber-400" />,
        description: 'Text removal, watermark removal for authorized content, date stamp removal, unwanted typography removal, brush-based selection, and before-and-after preview.',
        tokenCost: 12,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Text & Watermark Eraser')
    },
    'pro-headshot': {
        id: 'pro-headshot',
        name: 'AI Professional Headshot Generator',
        icon: <UserCheck className="text-purple-400" />,
        description: 'Convert casual selfies into executive headshots, wardrobe swapping (suits, blazers, smart casual), studio backdrop selection, and professional studio lighting adjustments.',
        tokenCost: 16,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Professional Headshot Generator')
    },
    'ecommerce-white-bg': {
        id: 'ecommerce-white-bg',
        name: 'E-Commerce White-Background Automator',
        icon: <ShoppingBag className="text-emerald-400" />,
        description: 'Pure white (#FFFFFF) background isolation, realistic contact shadow generation, auto-centering and 85% margin padding, batch processing toggle, and high-CTR export.',
        tokenCost: 14,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('E-Commerce White-Background Automator')
    },
    'anime-cartoon-pop': {
        id: 'anime-cartoon-pop',
        name: 'Anime & Cartoon Pop Filters',
        icon: <Smile className="text-pink-400" />,
        description: 'Transform photos with Shinkai anime style, Western cartoon pop, comic cel-shaded, and 3D claymation filters with fine-grained stylization strength and comparison slider.',
        tokenCost: 12,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Anime & Cartoon Pop Filters')
    },
    'video-stabilization': {
        id: 'video-stabilization',
        name: 'AI Video Stabilization',
        icon: <Tv className="text-blue-400" />,
        description: 'Automatic shake and camera jitter reduction, trajectory motion smoothing, high/medium/low stabilization modes, and real-time side-by-side shaky vs stabilized comparison.',
        tokenCost: 20,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Video Stabilization')
    },
    'video-aspect-converter': {
        id: 'video-aspect-converter',
        name: 'Smart Video Aspect Ratio Converter',
        icon: <Maximize2 className="text-indigo-400" />,
        description: 'Horizontal (16:9) to Vertical (9:16) & Square (1:1) conversion, AI auto-reframe tracking primary speaker or moving subject, dynamic camera trajectory, and safe-zone guides.',
        tokenCost: 18,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Smart Video Aspect Ratio Converter')
    },
    'cinematic-slow-mo': {
        id: 'cinematic-slow-mo',
        name: 'Cinematic AI Slow-Motion Generator',
        icon: <Clock className="text-rose-400" />,
        description: 'Frame interpolation with fal-ai/film and FFmpeg, 2x, 4x, and 8x speed reduction without stutter, optical flow interpolation, motion blur controls, and smooth video export.',
        tokenCost: 24,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Cinematic AI Slow-Motion Generator')
    },
    'virtual-try-on': {
        id: 'virtual-try-on',
        name: 'AI Virtual Try-On & Apparel Model Swapping',
        icon: <Shirt className="text-violet-400" />,
        description: 'Virtual clothing try-on and apparel replacement powered by fal-ai/flux/v1/apparel and bria/fibo-2/edit. Fabric texture preservation, realistic garment folds, and pose preservation.',
        tokenCost: 22,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Virtual Try-On & Apparel Model Swapping')
    },
    'text-to-texture': {
        id: 'text-to-texture',
        name: 'AI Text-to-Texture & Pattern Generator',
        icon: <Layers2 className="text-amber-400" />,
        description: 'Text-to-texture generation with black-forest-labs/flux/1.1-pro. Seamless repeating patterns, carbon fiber, metallic, wood, fabric textures, and 1K/2K/4K seamless tiling.',
        tokenCost: 16,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Text-to-Texture & Pattern Generator')
    },
    'face-variant-studio': {
        id: 'face-variant-studio',
        name: 'AI Face Variant Studio',
        icon: <Smile className="text-pink-400" />,
        description: 'Facial expression modification, smile generation, age appearance adjustment, emotion shifts, head pose controls, and facial identity preservation with fal-ai/face-swap.',
        tokenCost: 18,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Face Variant Studio')
    },
    'visual-translator': {
        id: 'visual-translator',
        name: 'Multilingual Text-in-Image Visual Translator',
        icon: <Languages className="text-cyan-400" />,
        description: 'Automatic text detection, OCR extraction, multilingual translation, text removal, background reconstruction, font matching, and perspective-matched editable text layers with recraft/v4-pro and SAM-3.',
        tokenCost: 20,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Multilingual Text-in-Image Visual Translator')
    },
    'vector-icon-kit': {
        id: 'vector-icon-kit',
        name: 'AI Vector Icon Multi-Style Kit Generator',
        icon: <Package className="text-emerald-400" />,
        description: 'Generate multi-icon kits and SVG scalable icons with recraft/v4-pro. Consistent icon styling across Minimalist, Neon, Isometric, and Flat styles, with ZIP and SVG export.',
        tokenCost: 18,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Vector Icon Multi-Style Kit Generator')
    },
    'lip-sync-video': {
        id: 'lip-sync-video',
        name: 'AI Audio-Synchronized Lip-Sync Video',
        icon: <Mic className="text-rose-400" />,
        description: 'Audio-driven lip synchronization, natural blinking, facial expression animation, TTS generation, and talking character video synthesis powered by dedicated audio lip-sync pipelines.',
        tokenCost: 26,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Audio-Synchronized Lip-Sync Video')
    },
    'cinemagraph-studio': {
        id: 'cinemagraph-studio',
        name: 'AI Cinemagraph Studio',
        icon: <Waves className="text-blue-400" />,
        description: 'Selective motion masking with brush selection, water, cloud, hair, and neon animation, static background preservation, seamless looping MP4 and GIF export via fal-ai/kling-video and SAM-3.',
        tokenCost: 24,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Cinemagraph Studio')
    },
    'camera-fly-through': {
        id: 'camera-fly-through',
        name: 'AI First-Person Camera Fly-Through Generator',
        icon: <Compass className="text-indigo-400" />,
        description: 'First-person camera movement, drone-style fly-throughs, forward/backward motion, pan/tilt controls, and scene depth estimation powered by camera-controlled video models.',
        tokenCost: 28,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI First-Person Camera Fly-Through Generator')
    },
    'auto-tagging-metadata': {
        id: 'auto-tagging-metadata',
        name: 'AI Auto-Tagging & Alt-Text Metadata Generator',
        icon: <Tag className="text-teal-400" />,
        description: 'Image and video auto-tagging, WCAG-compliant accessibility alt-text, SEO metadata, object identification, keyword suggestions, batch processing, and JSON/CSV export via moondream-next/detection.',
        tokenCost: 12,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Auto-Tagging & Alt-Text Metadata Generator')
    },
    'section-intelligent-pipelines': {
        id: 'section-intelligent-pipelines',
        name: 'Intelligent AI Pipelines',
        icon: <Boxes className="text-cyan-400" />,
        description: 'Chained AI pipelines connecting sketch, vector, and commercial video synthesis engines.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Intelligent AI Pipelines')
    },
    'section-automation-ux': {
        id: 'section-automation-ux',
        name: 'Advanced AI Automation & UX',
        icon: <ShieldCheck className="text-emerald-400" />,
        description: 'Automated brand-safe guardrails, multi-angle product staging, video soundscaping, and credit pool.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Advanced AI Automation & UX')
    },
    'section-neural-vision': {
        id: 'section-neural-vision',
        name: 'Neural Vision & Temporal Video',
        icon: <Layers2 className="text-purple-400" />,
        description: 'Vector layout expansion, multi-view product shadows, depth isolation, and temporal video swaps.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Neural Vision & Temporal Video')
    },
    'section-everyday-essentials': {
        id: 'section-everyday-essentials',
        name: 'Everyday Image & Video Essentials',
        icon: <SlidersHorizontal className="text-cyan-400" />,
        description: 'One-click enhance, smart framing, watermark erasing, headshots, stabilization, and slow-mo.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Everyday Image & Video Essentials')
    },
    'section-ecommerce-motion': {
        id: 'section-ecommerce-motion',
        name: 'Advanced E-Commerce, Motion & Pipelines',
        icon: <Shirt className="text-violet-400" />,
        description: 'Virtual apparel try-on, seamless textures, visual translator, icon kits, lip-sync, and cinemagraphs.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Advanced E-Commerce, Motion & Pipelines')
    },
    'section-creator-suite': {
        id: 'section-creator-suite',
        name: 'AI Creator Suite',
        icon: <Sparkles className="text-pink-400" />,
        description: 'Flagship synthesis engines: text-to-image, text-to-video, editing, posters, and adaptive layouts.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Creator Suite')
    },
    'section-education-suite': {
        id: 'section-education-suite',
        name: 'AI Education Suite',
        icon: <GraduationCap className="text-amber-400" />,
        description: 'Specialized educational tools for interactive learning, homework assistance, diagrams, and quizzes.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Education Suite')
    },
    'section-model-hub': {
        id: 'section-model-hub',
        name: 'AI Model Hub',
        icon: <Box className="text-sky-400" />,
        description: 'Complete directory of 41 specialized neural engines, LoRA tuners, face tools, upscalers, and media studios.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Model Hub')
    },
    'section-ai-animator': {
        id: 'section-ai-animator',
        name: 'AI Animator',
        icon: <Play className="text-cyan-400" />,
        description: 'Dedicated motion studio for keyframe tweening, 2D puppet rigging, sprite sheets, 2.5D parallax, kinetic type, and onion-skin animation.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('AI Animator')
    },
    'section-timeline-editor': {
        id: 'section-timeline-editor',
        name: 'Timeline & Cut Editor',
        icon: <Scissors className="text-rose-400" />,
        description: 'Multi-track timeline editing, transcript-driven video cutting, kinetic captions, scene detection, B-roll matching, and master exports.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Timeline & Cut Editor')
    },
    'section-color-finishing': {
        id: 'section-color-finishing',
        name: 'Color & Finishing Lab',
        icon: <Aperture className="text-amber-400" />,
        description: '3D LUT film emulation, shot-to-shot color matching, portrait skin retouching, HDR waveform scopes, and optical film grain.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Color & Finishing Lab')
    },
    'section-ai-audio-studio': {
        id: 'section-ai-audio-studio',
        name: 'Audio & Music Studio',
        icon: <Music className="text-emerald-400" />,
        description: '4-stem vocal/instrument isolation, AI music generation, broadcast voice mastering, beat-sync transient alignment, and multilingual dubbing.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Audio & Music Studio')
    },
    'section-brand-batch': {
        id: 'section-brand-batch',
        name: 'Brand & Batch Engine',
        icon: <Grid3X3 className="text-violet-400" />,
        description: 'Bulk CSV creative generation, 3D packaging mockups, brand kit WCAG guardrails, image-to-prompt extraction, and before/after compare.',
        tokenCost: 0,
        isTopFeature: true,
        toolComponent: 'CreativeStudio',
        ...placeholderContent('Brand & Batch Engine')
    },

    // AI Animator (6 Features)
    'anim-keyframe-tween': { id: 'anim-keyframe-tween', name: 'Keyframe Motion Interpolator', icon: <Play className="text-cyan-400" />, description: 'Interpolate start and end pose keyframes with custom easing curves, motion blur, and smooth frame synthesis.', tokenCost: 14, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Keyframe Motion Interpolator') },
    'anim-puppet-rig': { id: 'anim-puppet-rig', name: '2D Rig & Puppet Animator', icon: <Users className="text-cyan-400" />, description: 'Pin skeletal joints onto any character artwork and drive walk cycles, wave gestures, and breathing loops.', tokenCost: 16, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('2D Rig & Puppet Animator') },
    'anim-sprite-forge': { id: 'anim-sprite-forge', name: 'Sprite Sheet & Stop-Motion Forge', icon: <Grid3X3 className="text-cyan-400" />, description: 'Build and preview frame-aligned 4x2 and 8x1 game sprite sheets and stop-motion frame strips.', tokenCost: 12, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Sprite Sheet & Stop-Motion Forge') },
    'anim-parallax-depth': { id: 'anim-parallax-depth', name: 'Parallax 2.5D Photo Animator', icon: <Layers2 className="text-cyan-400" />, description: 'Separate foreground and background depth planes to animate smooth camera dolly, sway, and orbit motion.', tokenCost: 15, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Parallax 2.5D Photo Animator') },
    'anim-kinetic-type': { id: 'anim-kinetic-type', name: 'Text & Logo Kinetic Animator', icon: <Type className="text-cyan-400" />, description: 'Animate headlines, brand marks, and lower-thirds with slide reveals, elastic bounce, and glitch motion.', tokenCost: 8, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Text & Logo Kinetic Animator') },
    'anim-onion-skin': { id: 'anim-onion-skin', name: 'Frame-by-Frame Onion Skin Studio', icon: <Layers className="text-cyan-400" />, description: 'Draw and composite frame-by-frame cel animations with translucent onion-skin ghost overlays and FPS playback.', tokenCost: 6, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Frame-by-Frame Onion Skin Studio') },

    // Timeline & Cut Editor (6 Features)
    'edit-timeline-composer': { id: 'edit-timeline-composer', name: 'Multi-Track AI Timeline Composer', icon: <Film className="text-rose-400" />, description: 'Assemble video, B-roll, audio, and caption tracks on a precision non-linear timeline with clip splitting.', tokenCost: 12, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Multi-Track AI Timeline Composer') },
    'edit-transcript-cut': { id: 'edit-transcript-cut', name: 'Transcript-Based Text Video Editor', icon: <Scissors className="text-rose-400" />, description: 'Edit video footage by deleting transcript words, removing filler pauses and dead air in one click.', tokenCost: 10, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Transcript-Based Text Video Editor') },
    'edit-kinetic-captions': { id: 'edit-kinetic-captions', name: 'Dynamic Kinetic Subtitle Studio', icon: <Type className="text-rose-400" />, description: 'Generate word-highlighted social captions with custom typography, contrast pills, and SRT/VTT export.', tokenCost: 8, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Dynamic Kinetic Subtitle Studio') },
    'edit-scene-detector': { id: 'edit-scene-detector', name: 'AI Scene Cut & Continuity Matcher', icon: <SplitSquareVertical className="text-rose-400" />, description: 'Detect shot boundaries automatically and align J-cuts, L-cuts, and cross-dissolve transition curves.', tokenCost: 10, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('AI Scene Cut & Continuity Matcher') },
    'edit-broll-matcher': { id: 'edit-broll-matcher', name: 'Smart B-Roll Auto-Inserter', icon: <Layers className="text-rose-400" />, description: 'Analyze spoken script beats and insert timed B-roll cutaways and picture-in-picture overlays.', tokenCost: 14, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Smart B-Roll Auto-Inserter') },
    'edit-master-exporter': { id: 'edit-master-exporter', name: '4K Multi-Format Master Exporter', icon: <Monitor className="text-rose-400" />, description: 'Batch render simultaneous 16:9 4K masters, 9:16 vertical cuts, and 1:1 square deliverables.', tokenCost: 15, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('4K Multi-Format Master Exporter') },

    // Color & Finishing Lab (5 Features)
    'color-lut-grader': { id: 'color-lut-grader', name: '3D LUT & Film Emulation Grader', icon: <Aperture className="text-amber-400" />, description: 'Apply Kodak 2383, Fuji Eterna, and Teal & Orange grades with lift/gamma/gain controls and .cube export.', tokenCost: 10, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('3D LUT & Film Emulation Grader') },
    'color-shot-match': { id: 'color-shot-match', name: 'AI Color Match & Palette Transfer', icon: <Palette className="text-amber-400" />, description: 'Sample luminance and chroma statistics from a reference still and match target footage automatically.', tokenCost: 12, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('AI Color Match & Palette Transfer') },
    'color-skin-retouch': { id: 'color-skin-retouch', name: 'Skin Tone & Portrait Retouch Lab', icon: <UserCheck className="text-amber-400" />, description: 'Frequency-separation skin softening, blemish cleanup, and natural skin tone vectorscope preservation.', tokenCost: 12, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Skin Tone & Portrait Retouch Lab') },
    'color-hdr-scopes': { id: 'color-hdr-scopes', name: 'HDR Tone Mapping & RGB Scopes', icon: <Activity className="text-amber-400" />, description: 'Inspect live RGB histogram and luma parade scopes while balancing highlight rolloff and shadow lift.', tokenCost: 8, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('HDR Tone Mapping & RGB Scopes') },
    'color-film-texture': { id: 'color-film-texture', name: 'Film Grain, Halation & Lens Bloom', icon: <Sparkles className="text-amber-400" />, description: 'Add authentic 16mm/35mm silver halide grain, red-channel halation, and optical lens bloom.', tokenCost: 8, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Film Grain, Halation & Lens Bloom') },

    // Audio & Music Studio (5 Features)
    'audio-stem-splitter': { id: 'audio-stem-splitter', name: 'AI Stem Splitter & Vocal Isolator', icon: <Sliders className="text-emerald-400" />, description: 'Separate audio tracks into Vocals, Drums, Bass, and Instruments with individual solo, mute, and gain faders.', tokenCost: 14, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('AI Stem Splitter & Vocal Isolator') },
    'audio-music-forge': { id: 'audio-music-forge', name: 'AI Music & Beat Generator', icon: <Music className="text-emerald-400" />, description: 'Compose royalty-free background scores and rhythmic loops with customizable BPM, key, and instrument layers.', tokenCost: 16, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('AI Music & Beat Generator') },
    'audio-voice-master': { id: 'audio-voice-master', name: 'Podcast & Voice Denoise Mastering', icon: <Mic className="text-emerald-400" />, description: 'Eliminate room echo, hum, and plosives while leveling speech clarity to -14 LUFS broadcast standards.', tokenCost: 10, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Podcast & Voice Denoise Mastering') },
    'audio-beat-sync': { id: 'audio-beat-sync', name: 'Auto-Beat Sync & Cut Alignment', icon: <Activity className="text-emerald-400" />, description: 'Detect musical transient peaks on any audio track and generate beat-locked cut timestamps for editors.', tokenCost: 8, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Auto-Beat Sync & Cut Alignment') },
    'audio-dubbing-sync': { id: 'audio-dubbing-sync', name: 'Multilingual AI Dubbing Studio', icon: <Languages className="text-emerald-400" />, description: 'Translate spoken scripts into multiple languages with synchronized voice pacing and localized caption timing.', tokenCost: 18, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Multilingual AI Dubbing Studio') },

    // Brand & Batch Engine (5 Features)
    'batch-csv-generator': { id: 'batch-csv-generator', name: 'Bulk CSV-to-Creative Batch Engine', icon: <Grid3X3 className="text-violet-400" />, description: 'Turn tabular SKU and headline spreadsheets into dozens of ready-to-publish visual ad variations.', tokenCost: 18, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Bulk CSV-to-Creative Batch Engine') },
    'batch-3d-mockup': { id: 'batch-3d-mockup', name: 'Smart Mockup & Packaging Studio', icon: <Package className="text-violet-400" />, description: 'Wrap logos and artwork onto apparel, packaging boxes, cans, and displays with perspective lighting.', tokenCost: 14, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Smart Mockup & Packaging Studio') },
    'batch-brand-vault': { id: 'batch-brand-vault', name: 'Brand Kit & Typography Guard', icon: <ShieldCheck className="text-violet-400" />, description: 'Manage brand palettes, font pairings, WCAG contrast ratios, and safe-zone compliance across creatives.', tokenCost: 6, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Brand Kit & Typography Guard') },
    'batch-reverse-prompt': { id: 'batch-reverse-prompt', name: 'Image-to-Prompt Reverse Engineer', icon: <Eye className="text-violet-400" />, description: 'Analyze any reference image to extract camera optics, lighting setup, color palette, and reusable prompts.', tokenCost: 6, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Image-to-Prompt Reverse Engineer') },
    'batch-compare-slider': { id: 'batch-compare-slider', name: 'Before/After Interactive Compare Lab', icon: <SplitSquareVertical className="text-violet-400" />, description: 'Inspect edits with a draggable split-wipe slider, side-by-side loupe, and pixel-difference overlay.', tokenCost: 0, isTopFeature: true, toolComponent: 'CreativeStudio', ...placeholderContent('Before/After Interactive Compare Lab') },
    'effects-studio': { id: 'effects-studio', name: 'Effects Studio', icon: <Sparkles />, description: 'AI layered overlay effects, glitch filters, and atmospheric particles.', tokenCost: 8, toolComponent: 'CreativeStudio', ...placeholderContent('Effects Studio') },
    'lora-studio': { id: 'lora-studio', name: 'LoRA Studio', icon: <Cpu />, description: 'Train and blend fine-tuned character and style adaptors.', tokenCost: 15, toolComponent: 'CreativeStudio', ...placeholderContent('LoRA Studio') },
    'face-swap': { id: 'face-swap', name: 'Face Swap', icon: <Users />, description: 'High-fidelity face blending with auto-expression matching.', tokenCost: 12, toolComponent: 'CreativeStudio', ...placeholderContent('Face Swap') },
    'background-remover': { id: 'background-remover', name: 'Background Remover', icon: <Layers />, description: 'Isolate subjects with extreme detail precision.', tokenCost: 4, toolComponent: 'CreativeStudio', ...placeholderContent('Background Remover') },
    'green-screen': { id: 'green-screen', name: 'Green Screen', icon: <Layers />, description: 'Extract chroma key backings or swap background environments.', tokenCost: 8, toolComponent: 'CreativeStudio', ...placeholderContent('Green Screen') },
    'sketch-to-image': { id: 'sketch-to-image', name: 'Sketch to Image', icon: <Wand2 />, description: 'Convert sketch drawings into hyper-realistic textured photographic renders.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Sketch to Image') },
    'image-upscaler': { id: 'image-upscaler', name: 'Image Upscaler', icon: <Wand2 />, description: 'Enhance and upscale raster graphics to high-CTR 4K fidelity.', tokenCost: 6, toolComponent: 'CreativeStudio', ...placeholderContent('Image Upscaler') },
    'photo-restoration': { id: 'photo-restoration', name: 'Photo Restoration', icon: <Wand2 />, description: 'De-scratch, fix color fade, and denoise ancient photographic records.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Photo Restoration') },
    'photo-colorizer': { id: 'photo-colorizer', name: 'Photo Colorizer', icon: <Palette />, description: 'Breathe vivid, realistic color tones into black and white captures.', tokenCost: 8, toolComponent: 'CreativeStudio', ...placeholderContent('Photo Colorizer') },
    'magic-eraser': { id: 'magic-eraser', name: 'Magic Eraser', icon: <Wand2 />, description: 'Erase unwanted artifacts or objects with seamless contextual filling.', tokenCost: 5, toolComponent: 'CreativeStudio', ...placeholderContent('Magic Eraser') },
    'image-expand': { id: 'image-expand', name: 'Image Expand', icon: <Layout />, description: 'Outpaint and extend the viewport boundaries of any photograph.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Image Expand') },
    'object-replace': { id: 'object-replace', name: 'Object Replace', icon: <Wand2 />, description: 'Selectively repaint or swap objects inside an image.', tokenCost: 8, toolComponent: 'CreativeStudio', ...placeholderContent('Object Replace') },
    'canvas-expand': { id: 'canvas-expand', name: 'Canvas Expand', icon: <Layout />, description: 'Extend and expand borders of portraits or landscapes to infinite sizes.', tokenCost: 12, toolComponent: 'CreativeStudio', ...placeholderContent('Canvas Expand') },
    'product-studio': { id: 'product-studio', name: 'Product Studio', icon: <Layout />, description: 'Isolate products and position them into studio-grade setups.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Product Studio') },
    'logo-creator': { id: 'logo-creator', name: 'Logo Creator', icon: <Palette />, description: 'Synthesize high-contrast minimalist, flat, or 3D vector logo assets.', tokenCost: 8, toolComponent: 'CreativeStudio', ...placeholderContent('Logo Creator') },
    'interior-designer': { id: 'interior-designer', name: 'Interior Designer', icon: <Palette />, description: 'Reimagine raw layouts or empty rooms with custom decor schemes.', tokenCost: 12, toolComponent: 'CreativeStudio', ...placeholderContent('Interior Designer') },
    'character-creator': { id: 'character-creator', name: 'Character Creator', icon: <Users />, description: 'Formulate bespoke character rigs or gaming portraits from ideas.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Character Creator') },
    'anime-creator': { id: 'anime-creator', name: 'Anime Creator', icon: <Palette />, description: 'Transform real life photos or cinematic frames into Japanese illustrations.', tokenCost: 8, toolComponent: 'CreativeStudio', ...placeholderContent('Anime Creator') },
    'pixel-studio': { id: 'pixel-studio', name: 'Pixel Studio', icon: <Layout />, description: 'Convert raster assets into retro 8-bit or 16-bit pixel-art tiles.', tokenCost: 6, toolComponent: 'CreativeStudio', ...placeholderContent('Pixel Studio') },
    'cinematic-fx': { id: 'cinematic-fx', name: 'Cinematic FX', icon: <Video />, description: 'Overlay high-end anamorphic lens flares, color grades, and digital mist.', tokenCost: 12, toolComponent: 'CreativeStudio', ...placeholderContent('Cinematic FX') },
    'light-studio': { id: 'light-studio', name: 'Light Studio', icon: <Palette />, description: 'Relight photographs dynamically by positioning a virtual light source.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Light Studio') },
    'world-builder': { id: 'world-builder', name: 'World Builder', icon: <Layout />, description: 'Design sweeping, high-fidelity fantasy concepts or panoramic scapes.', tokenCost: 15, toolComponent: 'CreativeStudio', ...placeholderContent('World Builder') },
    'scene-creator': { id: 'scene-creator', name: 'Scene Creator', icon: <Layout />, description: 'Synthesize custom environments or physical sets from descriptions.', tokenCost: 12, toolComponent: 'CreativeStudio', ...placeholderContent('Scene Creator') },
    'landscape-studio': { id: 'landscape-studio', name: 'Landscape Studio', icon: <Layout />, description: 'Generate immersive atmospheric outdoor environments and vistas.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Landscape Studio') },
    'motion-fx': { id: 'motion-fx', name: 'Motion FX', icon: <Video />, description: 'Apply fluid frame interpolation and recursive frame speed ramps.', tokenCost: 12, toolComponent: 'CreativeStudio', ...placeholderContent('Motion FX') },
    'video-enhancer': { id: 'video-enhancer', name: 'Video Enhancer', icon: <Video />, description: 'Deband, denoise, and reconstruct frame details on video clips.', tokenCost: 15, toolComponent: 'CreativeStudio', ...placeholderContent('Video Enhancer') },
    'video-upscaler': { id: 'video-upscaler', name: 'Video Upscaler', icon: <Video />, description: 'Upscale video files to native 4K UHD with frame temporal stability.', tokenCost: 20, toolComponent: 'CreativeStudio', ...placeholderContent('Video Upscaler') },
    'lip-sync-studio': { id: 'lip-sync-studio', name: 'Lip Sync Studio', icon: <Video />, description: 'Force lip contours of videos to perfectly sync to spoken audio tracks.', tokenCost: 15, toolComponent: 'CreativeStudio', ...placeholderContent('Lip Sync Studio') },
    'voice-clone': { id: 'voice-clone', name: 'Voice Clone', icon: <Cpu />, description: 'Extract tone harmonics and spectral maps to clone voice nodes.', tokenCost: 15, toolComponent: 'CreativeStudio', ...placeholderContent('Voice Clone') },
    'voice-generator': { id: 'voice-generator', name: 'Voice Generator', icon: <Cpu />, description: 'Generate expressive text-to-speech audio with emotive cadence guides.', tokenCost: 5, toolComponent: 'CreativeStudio', ...placeholderContent('Voice Generator') },
    'speech-transcriber': { id: 'speech-transcriber', name: 'Speech Transcriber', icon: <Cpu />, description: 'Transcribe high-fidelity audio speech records into text nodes.', tokenCost: 5, toolComponent: 'CreativeStudio', ...placeholderContent('Speech Transcriber') },
    'thumbnail-creator': { id: 'thumbnail-creator', name: 'Thumbnail Creator', icon: <ImageIcon />, description: 'Synthesize high-conversion visual thumbnails with layered text layouts.', tokenCost: 8, toolComponent: 'CreativeStudio', ...placeholderContent('Thumbnail Creator') },
    'poster-creator': { id: 'poster-creator', name: 'Poster Creator', icon: <ImageIcon />, description: 'Auto-compose beautiful layered posters and commercial banners.', tokenCost: 12, toolComponent: 'CreativeStudio', ...placeholderContent('Poster Creator') },
    'social-studio': { id: 'social-studio', name: 'Social Studio', icon: <Video />, description: 'Crop, segment, add active captions, and format videos into aspect sizes.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Social Studio') },
    'background-creator': { id: 'background-creator', name: 'Background Creator', icon: <Layers />, description: 'Synthesize detailed structural backings based on subject context.', tokenCost: 8, toolComponent: 'CreativeStudio', ...placeholderContent('Background Creator') },
    'depth-creator': { id: 'depth-creator', name: 'Depth Creator', icon: <Cpu />, description: 'Generate complete 16-bit depth mapping projections from 2D layouts.', tokenCost: 10, toolComponent: 'CreativeStudio', ...placeholderContent('Depth Creator') },
    '3d-creator': { id: '3d-creator', name: '3D Creator', icon: <Layers />, description: 'Formulate low-poly 3D assets or panoramic stereoscopic frames.', tokenCost: 15, toolComponent: 'CreativeStudio', ...placeholderContent('3D Creator') },
    'animation-studio': { id: 'animation-studio', name: 'Animation Studio', icon: <Video />, description: 'Animate stationary visual subjects or mimic complex motion rigs.', tokenCost: 15, toolComponent: 'CreativeStudio', ...placeholderContent('Animation Studio') },
    'smart-reframe': { id: 'smart-reframe', name: 'Smart Reframe', icon: <Wand2 />, description: 'Reframer & Aspect Ratio Expander. Auto-detect visual action centers.', tokenCost: 12, toolComponent: 'CreativeStudio', ...placeholderContent('Smart Reframe') },
};

export const sidebarData: SidebarItemConfig[] = [
    { type: 'link', id: 'home-main', name: 'Dashboard', icon: <Home /> },
    { type: 'link', id: 'cinema-director', name: 'Cinema Movie Studio', icon: <Film className="text-amber-300" /> },
    { type: 'link', id: 'blueprint-studio', name: 'Blueprint CAD Studio', icon: <Compass className="text-sky-400" /> },
    { type: 'link', id: 'algo-assistant', name: 'Algo Assistant', icon: <Bot className="text-emerald-400" /> },
    { type: 'header', name: 'STUDIO SECTIONS' },
    { type: 'link', id: 'section-creator-suite', name: 'AI Creator Suite', icon: <Sparkles className="text-rose-400" />, featureCount: 11 },
    { type: 'link', id: 'section-education-suite', name: 'AI Education Suite', icon: <GraduationCap className="text-amber-400" />, featureCount: 5 },
    { type: 'link', id: 'section-model-hub', name: 'AI Model Hub', icon: <Box className="text-sky-400" />, featureCount: 41 },
    { type: 'link', id: 'section-ai-animator', name: 'AI Animator', icon: <Play className="text-cyan-400" />, featureCount: 6 },
    { type: 'link', id: 'section-timeline-editor', name: 'Timeline & Cut Editor', icon: <Scissors className="text-rose-400" />, featureCount: 6 },
    { type: 'link', id: 'section-color-finishing', name: 'Color & Finishing Lab', icon: <Aperture className="text-amber-400" />, featureCount: 5 },
    { type: 'link', id: 'section-ai-audio-studio', name: 'Audio & Music Studio', icon: <Music className="text-emerald-400" />, featureCount: 5 },
    { type: 'link', id: 'section-brand-batch', name: 'Brand & Batch Engine', icon: <Grid3X3 className="text-violet-400" />, featureCount: 5 },
    { type: 'divider' },
    { type: 'link', id: 'my-projects', name: 'Project Canvases', icon: <Layers className="text-[#8DB8CC]" /> },
    { type: 'link', id: 'my-templates', name: 'Workflow Presets', icon: <Workflow className="text-emerald-400" /> },
    { type: 'link', id: 'team-management' as any, name: 'Production Team Hub', icon: <Users className="text-[#8DB8CC]" /> },
    { type: 'link', id: 'r2-storage' as any, name: 'Studio Media Vault', icon: <HardDrive className="text-[#AFC3CF]" /> },
    { type: 'link', id: 'razorpay-billing' as any, name: 'Studio Credits & Invoicing', icon: <CreditCard className="text-[#E8F0F4]" /> },
    { type: 'link', id: 'email-testing' as any, name: 'Client Dispatch & Alerts', icon: <Mail className="text-[#8DB8CC]" /> },
    { type: 'link', id: 'favorites', name: 'Bookmarked Tools', icon: <Heart className="text-slate-400" /> },
    { type: 'link', id: 'workspace-settings', name: 'Studio Preferences', icon: <Settings className="text-slate-400" /> },
    { type: 'divider' },
    { type: 'button-secondary', name: 'Pro Plan', icon: <Zap /> },
];

export const getStudioForFeature = (featureId: FeaturePageId): 'Creative' | 'Avatar' | 'Shorts' | 'Workspace' | 'Account' | 'Placeholder' => {
    const feature = featuresData[featureId];
    if (feature?.toolComponent) {
        switch (feature.toolComponent) {
            case 'CreativeStudio': return 'Creative';
            case 'AvatarStudio': return 'Avatar';
            case 'ShortsStudio': return 'Shorts';
            case 'Placeholder':
                if (featureId.startsWith('workspace-')) return 'Workspace';
                if (featureId.startsWith('account-')) return 'Account';
                return 'Placeholder';
            default: return 'Placeholder';
        }
    }
    return 'Placeholder';
};
