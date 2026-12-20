import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Sparkles, 
  Video, 
  Image as ImageIcon, 
  Zap, 
  Cpu, 
  Box, 
  Brain, 
  Monitor, 
  PenTool, 
  ChevronRight,
  Search,
  Filter,
  Mic,
  Smartphone,
  GraduationCap,
  Wand2,
  ArrowRight,
  Layers,
  Activity,
  Tv,
  Scissors,
  ArrowUp,
  Plus,
  Palette,
  Award,
  LayoutGrid,
  SunMedium,
  Crop,
  Eraser,
  UserCheck,
  ShoppingBag,
  Smile,
  Shirt,
  Layers2,
  Languages,
  Package,
  Maximize2,
  Repeat,
  Boxes,
  ShieldCheck,
  Grid3X3,
  Headphones,
  Compass,
  SplitSquareVertical,
  Paintbrush,
  Tag,
  Film,
  Clock,
  Waves,
  Coins,
  CheckCircle2,
  Play,
  Aperture,
  Music
} from 'lucide-react';
import { AlgoEditLogo } from './AlgoEditLogo';
import { CinemaShowcaseBanner } from './CinemaShowcaseBanner';
import { BlueprintShowcaseBanner } from './BlueprintShowcaseBanner';

interface StudioDashboardProps {
  onLaunch: (toolId: string) => void;
  onNavigate: (page: any) => void;
}

interface FeatureCardItem {
  id: string;
  name: string;
  model: string;
  desc: string;
  tokenCost: number;
  badge?: string;
  icon: React.ReactNode;
}

const StudioDashboard: React.FC<StudioDashboardProps> = ({ onLaunch, onNavigate }) => {
  const [promptInput, setPromptInput] = useState('');
  const [activeTab, setActiveTab] = useState<'video' | 'image' | 'voice'>('video');
  const [dashboardSearch, setDashboardSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'image' | 'video'>('all');

  // Top Feature Banners Section (Screenshot 1 top, AlgoEdit 3.0 etc)
  const topBanners = [
    {
      title: 'AlgoEdit 3.0',
      desc: 'Cinematic High-speed Video outputs',
      tag: 'HOT',
      bgImg: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=400&auto=format&fit=crop',
      id: 'ai-video-generator'
    },
    {
      title: 'AlgoEdit Agent',
      desc: 'Realistic Face Clones & Voice Syncs',
      tag: 'BETA',
      bgImg: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=400&auto=format&fit=crop',
      id: 'neural-editing'
    },
    {
      title: 'Video Effects',
      desc: '300+ Premium Visual Overlays',
      tag: 'NEW',
      bgImg: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?q=80&w=400&auto=format&fit=crop',
      id: 'ai-editing-suite'
    },
    {
      title: 'AI Transition',
      desc: 'Smart and fluid frame morphing',
      tag: 'NEW',
      bgImg: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?q=80&w=400&auto=format&fit=crop',
      id: 'ai-template-hub'
    },
    {
      title: 'Camera Control',
      desc: 'Precision camera tracking and scale',
      tag: 'STABLE',
      bgImg: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=400&auto=format&fit=crop',
      id: 'ai-design-studio'
    }
  ];

  // Foundation Models Matrix
  const aiModelsList = [
    {
      name: 'Seedance 2.0',
      badge: 'New',
      badge2: '50% OFF',
      desc: 'Fluid, cohesive multi-shot video outputs',
      id: 'ai-video-generator',
      icon: <Video size={18} className="text-[#8DB8CC]" />
    },
    {
      name: 'Sora 2',
      badge: 'Audio',
      desc: 'Realistic visuals & audio (supports face uploads)',
      id: 'ai-video-generator',
      icon: <Sparkles size={18} className="text-[#AFC3CF]" />
    },
    {
      name: 'Veo 3',
      badge: 'PRO',
      desc: 'Realistic outputs with natural audio synthesis',
      id: 'ai-video-generator',
      icon: <Cpu size={18} className="text-white" />
    },
    {
      name: 'Veo 3.1',
      badge: 'Audio',
      desc: 'Crisp 4K frame continuity and dynamic physics',
      id: 'ai-video-generator',
      icon: <Video size={18} className="text-[#8DB8CC]" />
    }
  ];

  // ==========================================
  // COMPLETE 52 IMAGE CREATION & EDITING FEATURES
  // ==========================================
  const imageFeaturesList: FeatureCardItem[] = [
    {
      id: 'blueprint-studio',
      name: 'Blueprint CAD Studio (Multi-Page)',
      model: 'Gemini Vision + CAD Edge Engine',
      desc: 'Upload 1 or multiple images to analyze geometry and draft multi-page cyanotype blueprints with callouts & PDF export.',
      tokenCost: 8,
      badge: 'NEW',
      icon: <Compass size={20} className="text-sky-400" />
    },
    {
      id: 'ai-image-generator',
      name: 'AI Image Generator',
      model: 'FLUX.1 [pro] / SDXL',
      desc: 'Generate photorealistic artwork, product mockups, and illustrations from natural prompts.',
      tokenCost: 5,
      badge: 'CORE',
      icon: <ImageIcon size={20} className="text-cyan-400" />
    },
    {
      id: 'studio-enhance',
      name: 'One-Click Studio Quality Enhance',
      model: 'fal-ai/image-restoration',
      desc: 'Automatic exposure correction, dynamic range HDR, sharpening, and white balance calibration.',
      tokenCost: 10,
      badge: 'POPULAR',
      icon: <SunMedium size={20} className="text-cyan-400" />
    },
    {
      id: 'smart-crop-framing',
      name: 'Smart Crop & Auto-Framing',
      model: 'fal-ai/sam-3/image',
      desc: 'Subject-aware framing, 1:1 square, 4:5 portrait, and 16:9 dynamic composition with zero cutoff.',
      tokenCost: 8,
      icon: <Crop size={20} className="text-teal-400" />
    },
    {
      id: 'watermark-eraser',
      name: 'Text & Watermark Eraser',
      model: 'fal-ai/object-removal',
      desc: 'Brush-based typography, watermark, and timestamp removal with seamless neural reconstruction.',
      tokenCost: 12,
      badge: 'ESSENTIAL',
      icon: <Eraser size={20} className="text-amber-400" />
    },
    {
      id: 'pro-headshot',
      name: 'AI Professional Headshot Generator',
      model: 'FLUX Pro / Face Match',
      desc: 'Convert casual selfies into executive portraits with business wardrobe and studio lighting.',
      tokenCost: 16,
      badge: 'PRO',
      icon: <UserCheck size={20} className="text-purple-400" />
    },
    {
      id: 'ecommerce-white-bg',
      name: 'E-Commerce White-Background Automator',
      model: 'fal-ai/birefnet/v2',
      desc: 'Pure #FFFFFF isolation, contact shadow generation, auto-centering, and 85% marketplace margin.',
      tokenCost: 14,
      icon: <ShoppingBag size={20} className="text-emerald-400" />
    },
    {
      id: 'anime-cartoon-pop',
      name: 'Anime & Cartoon Pop Filters',
      model: 'Neural Style Engine',
      desc: 'Shinkai anime, comic cel-shaded, Western cartoon pop, and 3D claymation filters with sliders.',
      tokenCost: 12,
      icon: <Smile size={20} className="text-pink-400" />
    },
    {
      id: 'virtual-try-on',
      name: 'AI Virtual Try-On & Apparel Swapping',
      model: 'fal-ai/flux/v1/apparel',
      desc: 'Photorealistic apparel replacement, fabric drape preservation, realistic garment folds, and pose retention.',
      tokenCost: 22,
      badge: 'STUDIO',
      icon: <Shirt size={20} className="text-violet-400" />
    },
    {
      id: 'text-to-texture',
      name: 'AI Text-to-Texture & Pattern Generator',
      model: 'FLUX 1.1 Pro Tiling',
      desc: 'Seamless repeating carbon fiber, metallic, wood, fabric, and geometric textures with 4K tiling.',
      tokenCost: 16,
      icon: <Layers2 size={20} className="text-amber-400" />
    },
    {
      id: 'face-variant-studio',
      name: 'AI Face Variant Studio',
      model: 'fal-ai/face-swap',
      desc: 'Facial expression modification, smile generation, age appearance adjustment, and emotion shifts.',
      tokenCost: 18,
      icon: <Smile size={20} className="text-pink-400" />
    },
    {
      id: 'visual-translator',
      name: 'Multilingual Text-in-Image Visual Translator',
      model: 'recraft/v4-pro + OCR',
      desc: 'Translate in-image text into 20+ languages while reconstructing backgrounds and matching fonts.',
      tokenCost: 20,
      icon: <Languages size={20} className="text-cyan-400" />
    },
    {
      id: 'vector-icon-kit',
      name: 'AI Vector Icon Multi-Style Kit Generator',
      model: 'recraft/v4-pro SVG',
      desc: 'Generate complete multi-icon kits in minimalist, neon, isometric, and flat styles with SVG export.',
      tokenCost: 18,
      icon: <Package size={20} className="text-emerald-400" />
    },
    {
      id: 'vector-outpainting',
      name: 'Vectorized Brand Layouts & Outpainting',
      model: 'recraft/v4-pro + Inpaint',
      desc: 'AI vector graphic generation, infinite canvas expansion, editable typography layers, and SVG export.',
      tokenCost: 20,
      icon: <Maximize2 size={20} className="text-cyan-400" />
    },
    {
      id: 'product-shadow-staging',
      name: 'Multi-View Product Staging with Shadows',
      model: 'bria/fibo-2/edit',
      desc: 'Front, 45°, and flat-lay product staging with consistent lighting presets and realistic shadows.',
      tokenCost: 22,
      icon: <SunMedium size={20} className="text-amber-400" />
    },
    {
      id: 'neural-layer-depth',
      name: 'Neural Layer Deconstruction & Depth',
      model: 'fal-ai/sam-3/image',
      desc: 'Automatic image layer deconstruction with SAM-3 segmentation, BiRefNet alpha matting, and depth maps.',
      tokenCost: 18,
      icon: <Layers2 size={20} className="text-purple-400" />
    },
    {
      id: 'multi-layer-inpaint',
      name: 'Infinite Canvas Multi-Layer Inpainting',
      model: 'fal-ai/sam-3/image',
      desc: 'Separate image objects into editable layers for independent, non-destructive AI inpainting.',
      tokenCost: 15,
      icon: <Layers size={20} className="text-purple-400" />
    },
    {
      id: 'vector-brand-kit',
      name: 'Automated Vector Brand Kit Generator',
      model: 'Recraft v4 + FLUX',
      desc: 'Generate scalable vector brand packages including SVG logos, color palettes, and commercial mockups.',
      tokenCost: 20,
      icon: <Palette size={20} className="text-emerald-400" />
    },
    {
      id: 'brand-safe-guardrail',
      name: 'Automated Brand-Safe Guardrail',
      model: 'Llama-3-Vision + Fill',
      desc: 'Visual defect inspection, brand guideline auditing, and automated masked inpainting repair.',
      tokenCost: 16,
      icon: <ShieldCheck size={20} className="text-cyan-400" />
    },
    {
      id: 'product-customizer',
      name: 'Multi-Angle AI Product Customizer',
      model: 'FLUX Redux + SAM-3',
      desc: '6 photorealistic camera angles, studio lighting variations, and contextual background customization.',
      tokenCost: 25,
      icon: <Grid3X3 size={20} className="text-emerald-400" />
    },
    {
      id: 'prompt-builder',
      name: 'AI-Guided Prompt Builder',
      model: 'Gemini 2.5 Flash Synth',
      desc: 'Curated style, mood, aspect ratio, and lighting selectors with synthesized prompt engineering.',
      tokenCost: 2,
      icon: <Compass size={20} className="text-amber-400" />
    },
    {
      id: 'progressive-rendering',
      name: 'Progressive AI Preview & Rendering',
      model: 'FLUX Schnell to Pro',
      desc: 'Sub-second draft previews transitioning smoothly into high-fidelity production renders with split preview.',
      tokenCost: 14,
      icon: <SplitSquareVertical size={20} className="text-cyan-400" />
    },
    {
      id: 'unified-canvas',
      name: 'Unified Non-Destructive AI Canvas',
      model: 'Fabric.js + FLUX Fill',
      desc: 'Single-session non-destructive editing canvas with SAM-3 selection, cutouts, and generative fill.',
      tokenCost: 18,
      icon: <Paintbrush size={20} className="text-pink-400" />
    },
    {
      id: 'auto-tagging-metadata',
      name: 'AI Auto-Tagging & Alt-Text Metadata',
      model: 'Moondream Vision',
      desc: 'WCAG-compliant accessibility alt-text, keyword suggestions, object identification, and JSON/CSV export.',
      tokenCost: 12,
      icon: <Tag size={20} className="text-teal-400" />
    },
    {
      id: 'ai-editing-suite',
      name: 'AI Editing Suite',
      model: 'Full Creative Suite',
      desc: 'Complete suite for neural object manipulation, color grades, and generative photographic touch-ups.',
      tokenCost: 10,
      icon: <Wand2 size={20} className="text-cyan-400" />
    },
    {
      id: 'poster-automation',
      name: 'AI Poster Forge',
      model: 'FLUX Marketing Engine',
      desc: 'High-CTR marketing posters, event banners, and commercial print compositions with automated typography.',
      tokenCost: 20,
      icon: <ImageIcon size={20} className="text-emerald-400" />
    },
    {
      id: 'ai-thumbnail-maker',
      name: 'AI Thumbnail Maker',
      model: 'Click-Optimized AI',
      desc: 'High-conversion YouTube & social video thumbnails with bold typography overlays and subject cutout.',
      tokenCost: 5,
      icon: <ImageIcon size={20} className="text-amber-400" />
    },
    {
      id: 'ai-design-studio',
      name: 'AI Design Studio',
      model: 'Vector Design Canvas',
      desc: 'Collaborative AI design environment for vector shapes, brand templates, and generative layouts.',
      tokenCost: 10,
      icon: <Palette size={20} className="text-purple-400" />
    },
    {
      id: 'diagram-creator',
      name: 'Diagram Creator',
      model: 'Architecture Synthesis',
      desc: 'Generate system architectures, flowcharts, technical schematics, and concept diagrams from natural text.',
      tokenCost: 15,
      icon: <Box size={20} className="text-blue-400" />
    },
    {
      id: 'background-remover',
      name: 'Background Remover',
      model: 'BiRefNet v2 Matting',
      desc: 'Instant sub-pixel precision background cutouts with edge feathering and delicate hair matting.',
      tokenCost: 4,
      icon: <Layers size={20} className="text-emerald-400" />
    },
    {
      id: 'image-upscaler',
      name: 'Image Upscaler',
      model: 'fal-ai/aura-sr 4K',
      desc: 'Scale raster images up to 4K/8K resolution with ultra-crisp detail synthesis and texture recovery.',
      tokenCost: 6,
      icon: <Monitor size={20} className="text-cyan-400" />
    },
    {
      id: 'photo-restoration',
      name: 'Photo Restoration',
      model: 'Historical Denoise AI',
      desc: 'De-scratch, fix color fade, remove film grain, and sharpen vintage photographic memories.',
      tokenCost: 10,
      icon: <Wand2 size={20} className="text-rose-400" />
    },
    {
      id: 'photo-colorizer',
      name: 'Photo Colorizer',
      model: 'Spectral Colorizer',
      desc: 'Breathe vivid, realistic, and historically accurate color palettes into black-and-white photographs.',
      tokenCost: 8,
      icon: <Palette size={20} className="text-pink-400" />
    },
    {
      id: 'sketch-to-image',
      name: 'Sketch to Image',
      model: 'ControlNet Canny/HED',
      desc: 'Convert pencil sketches, line art, or wireframes into fully rendered hyper-realistic photographic art.',
      tokenCost: 10,
      icon: <PenTool size={20} className="text-amber-400" />
    },
    {
      id: 'magic-eraser',
      name: 'Magic Eraser',
      model: 'Contextual Inpainter',
      desc: 'Erase power lines, photobombers, and unwanted objects with seamless contextual background fill.',
      tokenCost: 5,
      icon: <Scissors size={20} className="text-teal-400" />
    },
    {
      id: 'image-expand',
      name: 'Image Expand',
      model: 'FLUX Outpaint Engine',
      desc: 'Outpaint and extend photo borders outward in any direction to fit wider widescreen or banner formats.',
      tokenCost: 10,
      icon: <Box size={20} className="text-purple-400" />
    },
    {
      id: 'object-replace',
      name: 'Object Replace',
      model: 'SAM-3 Mask Inpainter',
      desc: 'Select any object inside an image and replace it seamlessly with a new item described in text.',
      tokenCost: 8,
      icon: <Wand2 size={20} className="text-emerald-400" />
    },
    {
      id: 'canvas-expand',
      name: 'Canvas Expand',
      model: 'Infinite Extender AI',
      desc: 'Extend and expand borders of portraits or landscapes to infinite canvas dimensions.',
      tokenCost: 12,
      icon: <Box size={20} className="text-cyan-400" />
    },
    {
      id: 'product-studio',
      name: 'Product Studio',
      model: '3D Studio Lighting Rig',
      desc: 'Isolate products and position them into studio-grade commercial setups with realistic lighting reflections.',
      tokenCost: 10,
      icon: <LayoutGrid size={20} className="text-amber-400" />
    },
    {
      id: 'logo-creator',
      name: 'Logo Creator',
      model: 'Recraft Vector Engine',
      desc: 'Synthesize high-contrast minimalist, flat, geometric, or 3D vector logo assets with SVG output.',
      tokenCost: 8,
      icon: <Award size={20} className="text-teal-400" />
    },
    {
      id: 'interior-designer',
      name: 'Interior Designer',
      model: 'Arch-Vision AI',
      desc: 'Reimagine raw room layouts or empty living spaces with custom modern and Scandinavian decor schemes.',
      tokenCost: 12,
      icon: <Palette size={20} className="text-indigo-400" />
    },
    {
      id: 'character-creator',
      name: 'Character Creator',
      model: 'Consistent IP Character',
      desc: 'Formulate bespoke character rigs, gaming avatars, and concept art portraits from descriptions.',
      tokenCost: 10,
      icon: <UserCheck size={20} className="text-purple-400" />
    },
    {
      id: 'anime-creator',
      name: 'Anime Creator',
      model: 'Japanese Cel Diffusion',
      desc: 'Transform real life photos or cinematic frames into authentic Japanese anime illustrations.',
      tokenCost: 8,
      icon: <Smile size={20} className="text-rose-400" />
    },
    {
      id: 'pixel-studio',
      name: 'Pixel Studio',
      model: 'Retro Sprite Renderer',
      desc: 'Convert raster assets into authentic retro 8-bit, 16-bit, and 32-bit pixel-art tiles and game sprites.',
      tokenCost: 6,
      icon: <Box size={20} className="text-amber-400" />
    },
    {
      id: 'light-studio',
      name: 'Light Studio',
      model: 'Dynamic Relighting AI',
      desc: 'Relight photographs dynamically by positioning a virtual light source with ambient shadows.',
      tokenCost: 10,
      icon: <SunMedium size={20} className="text-amber-400" />
    },
    {
      id: 'world-builder',
      name: 'World Builder',
      model: 'Panoramic Sci-Fi Scapes',
      desc: 'Design sweeping, high-fidelity fantasy concepts, futuristic cityscapes, and panoramic alien scapes.',
      tokenCost: 15,
      icon: <Box size={20} className="text-emerald-400" />
    },
    {
      id: 'scene-creator',
      name: 'Scene Creator',
      model: 'Cinematic Physical Sets',
      desc: 'Synthesize custom film sets, architectural facades, and physical environments from descriptions.',
      tokenCost: 12,
      icon: <LayoutGrid size={20} className="text-blue-400" />
    },
    {
      id: 'landscape-studio',
      name: 'Landscape Studio',
      model: 'Photorealistic Nature',
      desc: 'Generate immersive atmospheric outdoor environments, mountains, oceans, and dramatic vistas.',
      tokenCost: 10,
      icon: <SunMedium size={20} className="text-teal-400" />
    },
    {
      id: 'depth-creator',
      name: 'Depth Creator',
      model: 'Depth-Anything v2',
      desc: 'Generate complete 16-bit depth mapping projections from 2D images for parallax and 3D modeling.',
      tokenCost: 10,
      icon: <Cpu size={20} className="text-purple-400" />
    },
    {
      id: '3d-creator',
      name: '3D Creator',
      model: 'Low-Poly 3D Synthesizer',
      desc: 'Formulate textured 3D mesh assets, stereoscopic frames, and low-poly models from 2D prompts.',
      tokenCost: 15,
      icon: <Layers size={20} className="text-cyan-400" />
    },
    {
      id: 'thumbnail-creator',
      name: 'Thumbnail Creator',
      model: 'Click-Magnet Layouts',
      desc: 'Synthesize high-conversion visual thumbnails with layered text layouts and vibrant graphics.',
      tokenCost: 8,
      icon: <ImageIcon size={20} className="text-rose-400" />
    },
    {
      id: 'poster-creator',
      name: 'Poster Creator',
      model: 'Layered Graphic Banner',
      desc: 'Auto-compose beautiful layered posters, festival banners, and commercial marketing graphics.',
      tokenCost: 12,
      icon: <ImageIcon size={20} className="text-emerald-400" />
    },
    {
      id: 'background-creator',
      name: 'Background Creator',
      model: 'Contextual Ambient Rig',
      desc: 'Synthesize detailed structural backings and studio backdrops based on subject lighting context.',
      tokenCost: 8,
      icon: <Layers size={20} className="text-blue-400" />
    }
  ];

  // ==========================================
  // COMPLETE 24 VIDEO GENERATION & MOTION FEATURES
  // ==========================================
  const videoFeaturesList: FeatureCardItem[] = [
    {
      id: 'cinema-director',
      name: 'Cinema & Enterprise Movie Studio',
      model: '4K DCI · Multi-Scene Director',
      desc: 'Produce complete multi-scene films, commercials & corporate keynote movies with ARRI/RED optics and Kodak LUTs.',
      tokenCost: 120,
      badge: 'ENTERPRISE',
      icon: <Film size={20} className="text-amber-300" />
    },
    {
      id: 'ai-video-generator',
      name: 'AI Video Generator',
      model: 'Kling 3.0 / Sora 2 / Veo 3',
      desc: 'Generate high-definition cinematic video clips from text prompts and initial reference frames.',
      tokenCost: 20,
      badge: 'FLAGSHIP',
      icon: <Video size={20} className="text-cyan-400" />
    },
    {
      id: 'sketch-to-video',
      name: 'Sketch-to-Commercial Video Studio',
      model: 'ControlNet + Kling 3.0',
      desc: 'Convert sketches and brand assets into professional 4K commercial promotional videos.',
      tokenCost: 35,
      badge: 'STUDIO',
      icon: <Film size={20} className="text-cyan-400" />
    },
    {
      id: 'video-stabilization',
      name: 'AI Video Stabilization',
      model: 'fal-ai/video-stabilization',
      desc: 'Automatic shake and camera jitter reduction, trajectory motion smoothing, and real-time comparison.',
      tokenCost: 20,
      badge: 'POPULAR',
      icon: <Tv size={20} className="text-blue-400" />
    },
    {
      id: 'video-aspect-converter',
      name: 'Smart Video Aspect Ratio Converter',
      model: 'Smart-Reframe AI',
      desc: '16:9 horizontal to 9:16 vertical & 1:1 conversion with dynamic speaker and subject tracking.',
      tokenCost: 18,
      icon: <Maximize2 size={20} className="text-indigo-400" />
    },
    {
      id: 'cinematic-slow-mo',
      name: 'Cinematic AI Slow-Motion Generator',
      model: 'fal-ai/film + FFmpeg',
      desc: '2x, 4x, and 8x speed reduction without stutter via optical flow interpolation and motion blur.',
      tokenCost: 24,
      badge: 'CINEMATIC',
      icon: <Clock size={20} className="text-rose-400" />
    },
    {
      id: 'lip-sync-video',
      name: 'AI Audio-Synchronized Lip-Sync Video',
      model: 'fal-ai/lip-sync-video',
      desc: 'Audio-driven lip synchronization, natural blinking, facial expressions, and talking characters.',
      tokenCost: 26,
      icon: <Mic size={20} className="text-rose-400" />
    },
    {
      id: 'cinemagraph-studio',
      name: 'AI Cinemagraph Studio',
      model: 'fal-ai/kling-video + SAM-3',
      desc: 'Selective motion masking with brush selection for looping motion in water, hair, smoke, or light.',
      tokenCost: 24,
      icon: <Waves size={20} className="text-blue-400" />
    },
    {
      id: 'camera-fly-through',
      name: 'AI First-Person Camera Fly-Through',
      model: 'Camera-Control Video',
      desc: 'Drone-style first-person fly-throughs, forward/backward trajectory motion, pan, and tilt controls.',
      tokenCost: 28,
      icon: <Compass size={20} className="text-indigo-400" />
    },
    {
      id: 'video-soundscaping',
      name: 'Contextual AI Video Soundscaping',
      model: 'Stable Audio + Kling',
      desc: 'Timeline-aligned Foley sound effects and cinematic background audio generated from video context.',
      tokenCost: 20,
      icon: <Headphones size={20} className="text-purple-400" />
    },
    {
      id: 'temporal-video-swap',
      name: 'Direct Temporal Video Element Swapping',
      model: 'Kling O3 Pro Tracking',
      desc: 'Moving object tracking across frames, clothing modification, and temporal appearance consistency.',
      tokenCost: 28,
      icon: <Repeat size={20} className="text-emerald-400" />
    },
    {
      id: 'identity-animation',
      name: 'Multi-Frame Identity Consistency Animation',
      model: 'Alibaba Wan 3.0 Prime',
      desc: 'Reference-to-video character generation preserving identity across animated scenes and expressions.',
      tokenCost: 25,
      icon: <UserCheck size={20} className="text-pink-400" />
    },
    {
      id: 'pipeline-engine',
      name: 'Shared Multi-Model Pipeline Engine',
      model: 'Autonomous Multi-Model Graph',
      desc: 'Chained multi-model workflows, sequential execution, async job tracking, and unified credit ledger.',
      tokenCost: 25,
      icon: <Boxes size={20} className="text-amber-400" />
    },
    {
      id: 'video-enhancer',
      name: 'Video Enhancer',
      model: 'Temporal Frame Filter',
      desc: 'Deband, denoise, and reconstruct fine frame details on compressed or historical video clips.',
      tokenCost: 15,
      icon: <Video size={20} className="text-cyan-400" />
    },
    {
      id: 'video-upscaler',
      name: 'Video Upscaler',
      model: 'Native 4K Video SR',
      desc: 'Upscale video files to native 4K UHD with strict temporal frame consistency and zero jitter.',
      tokenCost: 20,
      icon: <Monitor size={20} className="text-indigo-400" />
    },
    {
      id: 'lip-sync-studio',
      name: 'Lip Sync Studio',
      model: 'Wav2Lip Neural Sync',
      desc: 'Force lip contours of actors in video clips to perfectly match spoken audio tracks and accents.',
      tokenCost: 15,
      icon: <Mic size={20} className="text-rose-400" />
    },
    {
      id: 'voice-clone',
      name: 'Voice Clone',
      model: 'Spectral Voice Cloning',
      desc: 'Extract tone harmonics and spectral maps from audio clips to synthesize a reusable voice persona.',
      tokenCost: 15,
      icon: <Cpu size={20} className="text-amber-400" />
    },
    {
      id: 'voice-generator',
      name: 'Voice Generator',
      model: 'ElevenLabs / Emotive TTS',
      desc: 'Generate expressive text-to-speech voiceovers with natural cadence, mood, and pace controls.',
      tokenCost: 5,
      icon: <Mic size={20} className="text-teal-400" />
    },
    {
      id: 'speech-transcriber',
      name: 'Speech Transcriber',
      model: 'Whisper Large v3',
      desc: 'Transcribe high-fidelity audio speech records into word-level time-stamped text and SRT captions.',
      tokenCost: 5,
      icon: <Cpu size={20} className="text-purple-400" />
    },
    {
      id: 'social-studio',
      name: 'Social Studio',
      model: 'Reels & TikTok Auto-Captions',
      desc: 'Auto-crop, segment, add animated karaoke captions, and format videos for TikTok, Reels, and Shorts.',
      tokenCost: 10,
      icon: <Smartphone size={20} className="text-rose-400" />
    },
    {
      id: 'animation-studio',
      name: 'Animation Studio',
      model: 'Skeletal Motion Mimic',
      desc: 'Animate stationary visual subjects or mimic complex motion rigs with physics-based kinematics.',
      tokenCost: 15,
      icon: <Film size={20} className="text-violet-400" />
    },
    {
      id: 'smart-reframe',
      name: 'Smart Reframe',
      model: 'Subject Focal Tracker',
      desc: 'Auto-detect visual action centers, subject focal points, and reframe videos for any display size.',
      tokenCost: 12,
      icon: <Wand2 size={20} className="text-cyan-400" />
    },
    {
      id: 'motion-fx',
      name: 'Motion FX',
      model: 'Fluid Speed Ramping',
      desc: 'Apply fluid frame interpolation, speed ramps, whip pans, and optical motion blur transitions.',
      tokenCost: 12,
      icon: <Video size={20} className="text-amber-400" />
    },
    {
      id: 'cinematic-fx',
      name: 'Cinematic FX',
      model: 'Anamorphic Flares & Grade',
      desc: 'Overlay high-end anamorphic lens flares, 35mm film halation, and Hollywood color grades.',
      tokenCost: 12,
      icon: <Film size={20} className="text-emerald-400" />
    },
    {
      id: 'visual-learning',
      name: 'Visual Learning AI',
      model: 'Animated Concept Explainer',
      desc: 'Convert complex educational concepts, STEM diagrams, and lectures into animated visual explainers.',
      tokenCost: 20,
      icon: <GraduationCap size={20} className="text-amber-400" />
    }
  ];

  // Search filtering
  const query = dashboardSearch.toLowerCase().trim();
  const filteredImageFeatures = imageFeaturesList.filter(f => 
    !query || f.name.toLowerCase().includes(query) || f.desc.toLowerCase().includes(query) || f.model.toLowerCase().includes(query)
  );

  const filteredVideoFeatures = videoFeaturesList.filter(f => 
    !query || f.name.toLowerCase().includes(query) || f.desc.toLowerCase().includes(query) || f.model.toLowerCase().includes(query)
  );

  const handleGenerateInputButton = () => {
    if (!promptInput.trim()) return;
    if (activeTab === 'video') {
      onNavigate('ai-video-generator');
    } else {
      onNavigate('ai-image-generator');
    }
  };

  return (
    <div className="space-y-12 text-white">
      
      {/* 1. Welcome Header (Custom premium responsive) */}
      <div className="relative rounded-[32px] overflow-hidden bg-gradient-to-r from-[#10161B] to-[#0A0E12] border border-[#26313A] p-8 sm:p-10 shadow-2xl">
         <div className="absolute inset-0 bg-[radial-gradient(circle_at_left,#0c1633,transparent_60%)] opacity-30 pointer-events-none" />
         <div className="absolute top-0 right-0 w-64 h-64 bg-[#8DB8CC]/5 blur-[100px] pointer-events-none" />
         
         <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="flex items-center gap-6">
               <AlgoEditLogo size="lg" showText={false} showFlare={true} />
               <div className="space-y-2">
                  <span className="text-[10px] font-mono tracking-[0.4em] text-[#AFC3CF] uppercase font-black">AI Creative Workspace</span>
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight uppercase italic leading-[1] text-glow-blue text-white">
                    ALGOEDIT <span className="text-[#8DB8CC]">STUDIO</span>
                  </h1>
               <p className="text-slate-400 text-xs font-mono tracking-tight max-w-xl">
                 Unleash high-fidelity generative visual pipelines. Create, enhance, morph, and scale audiovisual workloads on the ultimate neural workstation.
               </p>
               </div>
            </div>
            
            <div className="flex gap-3 max-w-sm w-full md:w-auto">
               <button 
                  onClick={() => onNavigate('pricing')}
                  className="px-5 py-3 rounded-xl bg-[#10161B] border border-[#26313A] hover:border-[#8DB8CC]/40 text-white text-xs font-mono tracking-widest uppercase transition-all flex items-center justify-center gap-2 group w-full md:w-auto cursor-pointer"
               >
                  <Coins size={14} className="text-[#8DB8CC]" />
                  <span>Pro Credits</span>
               </button>
            </div>
         </div>
      </div>

      {/* 1.5 Flagship Cinema & Enterprise Movie Creator Dedicated Section */}
      <CinemaShowcaseBanner compact onLaunchCinema={() => onLaunch('cinema-director')} />

      {/* 1.6 Multi-Page Architectural & Engineering Blueprint Studio Banner */}
      <BlueprintShowcaseBanner compact onLaunchBlueprint={() => onLaunch('blueprint-studio')} />

      {/* 1.7 Studio Sections Dedicated Pages Hub */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">Studio Sections</h2>
            <p className="text-xs text-slate-400">
              Open dedicated pages for every suite without sidebar scrolling.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400 tabular-nums">8 Dedicated Suites</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { id: 'section-creator-suite', title: 'AI Creator Suite', count: '11 Tools', desc: 'Image, video, posters & design synthesis', icon: <Sparkles size={16} className="text-rose-300" /> },
            { id: 'section-education-suite', title: 'AI Education Suite', count: '5 Tools', desc: 'Tutor, homework, diagrams & exams', icon: <GraduationCap size={16} className="text-amber-300" /> },
            { id: 'section-model-hub', title: 'AI Model Hub', count: '41 Models', desc: 'LoRA, cutouts, 3D, FX & voice nodes', icon: <Box size={16} className="text-sky-300" /> },
            { id: 'section-ai-animator', title: 'AI Animator', count: '6 Tools', desc: 'Tweening, 2D puppet rig, sprites & parallax', icon: <Play size={16} className="text-cyan-300" /> },
            { id: 'section-timeline-editor', title: 'Timeline & Cut Editor', count: '6 Tools', desc: 'NLE timeline, script cut, captions & export', icon: <Scissors size={16} className="text-rose-300" /> },
            { id: 'section-color-finishing', title: 'Color & Finishing Lab', count: '5 Tools', desc: 'LUT grading, RGB scopes & 35mm grain', icon: <Aperture size={16} className="text-amber-300" /> },
            { id: 'section-ai-audio-studio', title: 'Audio & Music Studio', count: '5 Tools', desc: 'Stems, Web Audio beat synth & LUFS voice', icon: <Music size={16} className="text-emerald-300" /> },
            { id: 'section-brand-batch', title: 'Brand & Batch Engine', count: '5 Tools', desc: 'CSV ads, 3D mockups, WCAG & compare', icon: <Grid3X3 size={16} className="text-violet-300" /> },
          ].map((sec) => (
            <button
              key={sec.id}
              onClick={() => onNavigate(sec.id)}
              className="text-left rounded-2xl bg-[#0A0E12] hover:bg-[#10161B] border border-[#26313A] hover:border-slate-500/60 p-4 transition-colors cursor-pointer flex flex-col justify-between gap-2.5 group"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#10161B] border border-[#26313A] flex items-center justify-center shrink-0">
                  {sec.icon}
                </div>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">{sec.count}</span>
              </div>
              <div>
                <div className="text-sm font-bold text-white group-hover:text-sky-200 transition-colors flex items-center justify-between gap-1">
                  <span className="truncate">{sec.title}</span>
                  <ChevronRight size={14} className="text-slate-500 group-hover:text-white shrink-0" />
                </div>
                <p className="text-xs text-slate-400 mt-1 line-clamp-1">{sec.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Top Feature Banners Section */}
      <div className="space-y-4">
         <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {topBanners.map((banner, index) => (
               <motion.div
                  key={index}
                  whileHover={{ y: -4 }}
                  onClick={() => onLaunch(banner.id)}
                  className="group relative h-40 rounded-2xl overflow-hidden border border-white/10 bg-[#060914] p-4 flex flex-col justify-end cursor-pointer shadow-lg transition-all duration-300"
               >
                  <div className="absolute inset-0 z-0">
                     <img 
                        src={banner.bgImg} 
                        alt={banner.title} 
                        className="w-full h-full object-cover opacity-50 group-hover:opacity-75 group-hover:scale-110 transition-all duration-700" 
                        referrerPolicy="no-referrer"
                     />
                     <div className="absolute inset-0 bg-gradient-to-t from-[#02050e] via-[#02050e]/30 to-transparent" />
                  </div>

                  <span className={`absolute top-4 left-4 text-[7px] font-black tracking-widest px-2 py-0.5 rounded-md z-10 ${
                     banner.tag === 'HOT' ? 'bg-[#8DB8CC] text-[#050709]' : banner.tag === 'BETA' ? 'bg-white/20 text-white border border-white/20' : 'bg-[#10161B] text-[#AFC3CF] border border-[#26313A]'
                  }`}>
                     {banner.tag}
                  </span>

                  <div className="relative z-10 space-y-1">
                     <div className="flex items-center gap-1">
                        <h3 className="text-lg font-black text-white italic uppercase tracking-tight leading-none">{banner.title}</h3>
                        <ChevronRight size={14} className="text-[#8DB8CC] opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                     </div>
                     <p className="text-[10px] text-slate-300 font-medium tracking-tight line-clamp-1">{banner.desc}</p>
                  </div>
               </motion.div>
            ))}
         </div>
      </div>

      {/* SEARCH AND DIRECT FILTER BAR FOR DASHBOARD */}
      <div className="bg-[#0b1017]/90 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
         <div className="relative w-full sm:w-96">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input 
              type="text" 
              value={dashboardSearch}
              onChange={(e) => setDashboardSearch(e.target.value)}
              placeholder="Search features across Image & Video suites..."
              className="w-full pl-10 pr-4 py-2 bg-[#121922] border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#8DB8CC]/60 font-sans"
            />
            {dashboardSearch && (
              <button 
                onClick={() => setDashboardSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 hover:text-white"
              >
                Clear
              </button>
            )}
         </div>

         {/* Filter buttons */}
         <div className="flex items-center gap-2 w-full sm:w-auto">
            <button 
              onClick={() => setFilterType('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-all cursor-pointer ${
                filterType === 'all' 
                  ? 'bg-white/15 text-white border border-white/20 font-bold' 
                  : 'text-slate-400 hover:text-white bg-white/5 border border-transparent'
              }`}
            >
              All Features ({imageFeaturesList.length + videoFeaturesList.length})
            </button>
            <button 
              onClick={() => setFilterType('image')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                filterType === 'image' 
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold' 
                  : 'text-slate-400 hover:text-white bg-white/5 border border-transparent'
              }`}
            >
              <ImageIcon size={12} />
              Images ({imageFeaturesList.length})
            </button>
            <button 
              onClick={() => setFilterType('video')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                filterType === 'video' 
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold' 
                  : 'text-slate-400 hover:text-white bg-white/5 border border-transparent'
              }`}
            >
              <Video size={12} />
              Videos ({videoFeaturesList.length})
            </button>
         </div>
      </div>

      {/* ============================================================== */}
      {/* 3. DEDICATED SECTION: AI IMAGE CREATION & EDITING FEATURES */}
      {/* ============================================================== */}
      {(filterType === 'all' || filterType === 'image') && (
        <div className="space-y-5">
           <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-white/10 gap-2">
              <div className="flex items-center gap-3">
                 <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                    <ImageIcon size={20} />
                 </div>
                 <div>
                    <h2 className="text-xl font-black uppercase tracking-tight text-white flex items-center gap-2">
                       AI Image Creation & Editing Features
                       <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-bold">
                          {filteredImageFeatures.length} Available
                       </span>
                    </h2>
                    <p className="text-xs text-slate-400 font-mono">
                       All image generation, inpainting, vector graphics, restoration, and editing tools
                    </p>
                 </div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest self-end sm:self-center">
                 Direct Workspace Access
              </span>
           </div>

           {/* Full Image Grid */}
           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredImageFeatures.map((feat) => (
                 <div
                    key={feat.id}
                    onClick={() => onLaunch(feat.id)}
                    className="group bg-[#080d14]/90 border border-white/10 hover:border-cyan-400/40 p-4 rounded-xl transition-all hover:bg-[#0d1622] shadow-md cursor-pointer flex flex-col justify-between hover:-translate-y-1 duration-200"
                 >
                    <div className="space-y-3">
                       <div className="flex items-start justify-between gap-2">
                          <div className="p-2.5 rounded-lg bg-[#121922] border border-white/10 text-slate-300 group-hover:text-cyan-300 group-hover:border-cyan-500/30 transition-all">
                             {feat.icon}
                          </div>
                          <div className="flex flex-col items-end gap-1">
                             <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 text-cyan-200 uppercase tracking-wider">
                                {feat.model}
                             </span>
                             {feat.badge && (
                                <span className="text-[8px] font-mono font-bold px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 uppercase tracking-wider">
                                   {feat.badge}
                                </span>
                             )}
                          </div>
                       </div>

                       <div>
                          <h3 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors line-clamp-1">
                             {feat.name}
                          </h3>
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                             {feat.desc}
                          </p>
                       </div>
                    </div>

                    <div className="pt-3 mt-3 border-t border-white/5 flex items-center justify-between text-[10px] font-mono">
                       <span className="text-slate-400 flex items-center gap-1">
                          <Coins size={10} className="text-amber-400" />
                          {feat.tokenCost} tokens
                       </span>
                       <span className="text-cyan-400 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform font-bold uppercase tracking-wider text-[9px]">
                          Launch <ArrowRight size={11} />
                       </span>
                    </div>
                 </div>
              ))}
           </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. DEDICATED SECTION: AI VIDEO GENERATION & MOTION FEATURES */}
      {/* ============================================================== */}
      {(filterType === 'all' || filterType === 'video') && (
        <div className="space-y-5">
           <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-white/10 gap-2">
              <div className="flex items-center gap-3">
                 <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
                    <Video size={20} />
                 </div>
                 <div>
                    <h2 className="text-xl font-black uppercase tracking-tight text-white flex items-center gap-2">
                       AI Video Generation & Motion Features
                       <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold">
                          {filteredVideoFeatures.length} Available
                       </span>
                    </h2>
                    <p className="text-xs text-slate-400 font-mono">
                       All video generation, stabilization, temporal continuity, soundscaping, and motion engines
                    </p>
                 </div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest self-end sm:self-center">
                 Direct Workspace Access
              </span>
           </div>

           {/* Full Video Grid */}
           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredVideoFeatures.map((feat) => (
                 <div
                    key={feat.id}
                    onClick={() => onLaunch(feat.id)}
                    className="group bg-[#080d14]/90 border border-white/10 hover:border-rose-400/40 p-4 rounded-xl transition-all hover:bg-[#140f1a] shadow-md cursor-pointer flex flex-col justify-between hover:-translate-y-1 duration-200"
                 >
                    <div className="space-y-3">
                       <div className="flex items-start justify-between gap-2">
                          <div className="p-2.5 rounded-lg bg-[#121922] border border-white/10 text-slate-300 group-hover:text-rose-300 group-hover:border-rose-500/30 transition-all">
                             {feat.icon}
                          </div>
                          <div className="flex flex-col items-end gap-1">
                             <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 text-rose-200 uppercase tracking-wider">
                                {feat.model}
                             </span>
                             {feat.badge && (
                                <span className="text-[8px] font-mono font-bold px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 uppercase tracking-wider">
                                   {feat.badge}
                                </span>
                             )}
                          </div>
                       </div>

                       <div>
                          <h3 className="text-sm font-bold text-white group-hover:text-rose-300 transition-colors line-clamp-1">
                             {feat.name}
                          </h3>
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                             {feat.desc}
                          </p>
                       </div>
                    </div>

                    <div className="pt-3 mt-3 border-t border-white/5 flex items-center justify-between text-[10px] font-mono">
                       <span className="text-slate-400 flex items-center gap-1">
                          <Coins size={10} className="text-amber-400" />
                          {feat.tokenCost} tokens
                       </span>
                       <span className="text-rose-400 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform font-bold uppercase tracking-wider text-[9px]">
                          Launch <ArrowRight size={11} />
                       </span>
                    </div>
                 </div>
              ))}
           </div>
        </div>
      )}

      {/* 5. Next-Generation Foundation Models Matrix */}
      <div className="space-y-6">
         <div className="flex justify-between items-center">
            <span className="text-xs font-mono tracking-[0.35em] text-[#8DB8CC] uppercase font-black flex items-center gap-2">
               <div className="w-1.5 h-1.5 bg-[#8DB8CC] rounded-full shadow-[0_0_10px_#8DB8CC]" />
               Next-Generation Foundation Models
            </span>
            <span className="text-[10px] text-slate-500 font-mono tracking-widest uppercase">ONLINE REGISTRY</span>
         </div>

         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {aiModelsList.map((model, idx) => (
               <div
                  key={idx}
                  onClick={() => onLaunch(model.id)}
                  className="group bg-[#060914]/90 border border-white/8 hover:border-[#8DB8CC]/30 p-6 rounded-2xl transition-all h-full shadow-lg cursor-pointer flex flex-col justify-between"
               >
                  <div className="space-y-4">
                     <div className="flex items-start justify-between">
                        <div className="p-3 bg-[#10161B] border border-[#26313A] text-slate-400 rounded-xl group-hover:text-[#8DB8CC] transition-colors">
                           {model.icon}
                        </div>
                        
                        <div className="flex flex-col items-end gap-1">
                           <span className="px-2 py-0.5 rounded bg-white/5 text-[#AFC3CF] text-[8px] font-mono uppercase tracking-widest border border-white/10">
                              {model.badge}
                           </span>
                           {model.badge2 && (
                              <span className="px-2 py-0.5 rounded bg-white/5 text-[#E8F0F4] text-[8px] font-mono uppercase tracking-widest border border-white/10">
                                 {model.badge2}
                              </span>
                           )}
                        </div>
                     </div>

                     <div className="space-y-1.5">
                        <h3 className="text-base font-black uppercase tracking-tight text-white italic group-hover:text-[#8DB8CC] transition-colors">{model.name}</h3>
                        <p className="text-[10px] text-slate-400 font-medium tracking-tight leading-normal uppercase">{model.desc}</p>
                     </div>
                  </div>

                  <div className="pt-6 mt-4 border-t border-white/5 flex items-center justify-between">
                     <span className="text-[8px] font-mono text-slate-500 tracking-widest uppercase">Launch pipeline</span>
                     <ChevronRight size={14} className="text-slate-500 group-hover:text-[#8DB8CC] group-hover:translate-x-1 transition-all" />
                  </div>
               </div>
            ))}
         </div>
      </div>

      {/* 6. High Contrast Interactive Text Option Bar */}
      <div className="relative max-w-4xl mx-auto rounded-2xl bg-[#10161B] border border-[#26313A] p-1 flex flex-col sm:flex-row shadow-[0_15px_40px_rgba(0,0,0,0.6)] overflow-hidden">
         <div className="absolute bottom-0 left-0 w-full h-[1.5px] overflow-hidden">
            <div className="w-full h-full bg-gradient-to-r from-transparent via-[#8DB8CC]/70 to-transparent animate-shimmer"></div>
         </div>

         <div className="flex-grow flex items-center px-4 py-3 min-h-[50px] gap-2">
            <Plus size={16} className="text-slate-600 shrink-0" />
            <input 
               type="text" 
               value={promptInput}
               onChange={(e) => setPromptInput(e.target.value)}
               placeholder="Describe or paste your creative idea to trigger immediate synthesis..."
               className="w-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-gray-200 placeholder-slate-600 text-xs sm:text-sm font-sans"
            />
         </div>

         <div className="flex items-center gap-3 px-4 py-2 bg-black/40 border-t sm:border-t-0 sm:border-l border-white/5 rounded-b-2xl sm:rounded-b-none justify-between sm:justify-start">
            <div className="flex gap-2">
               <button 
                  onClick={() => setActiveTab('video')}
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-mono tracking-widest uppercase transition-all ${
                     activeTab === 'video' ? 'bg-white/10 text-white border border-white/20 font-black' : 'text-slate-500 hover:text-slate-300'
                  }`}
               >
                  Video
               </button>
               <button 
                  onClick={() => setActiveTab('image')}
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-mono tracking-widest uppercase transition-all ${
                     activeTab === 'image' ? 'bg-white/10 text-white border border-white/20 font-black' : 'text-slate-500 hover:text-slate-300'
                  }`}
               >
                  Image
               </button>
            </div>

            <motion.button 
               whileHover={{ scale: 1.05 }}
               whileTap={{ scale: 0.95 }}
               onClick={handleGenerateInputButton}
               className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF] hover:brightness-110 shadow text-[9px] font-black uppercase tracking-widest text-[#050709] transition-all flex items-center gap-1.5 cursor-pointer"
            >
               <span>Generate</span> <ArrowUp size={12} className="stroke-[2.5]" />
            </motion.button>
         </div>
      </div>

      {/* 7. Branding Footer Info Section */}
      <div className="border-t border-white/5 pt-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6 pb-6 mt-16 max-w-7xl mx-auto px-4 select-none">
         <div className="flex flex-col gap-1.5">
            <span className="text-xs font-black tracking-widest uppercase text-white font-mono flex items-center gap-2">
               <div className="w-1.5 h-1.5 bg-[#8DB8CC] rounded-full" />
               ALGOEDIT NEURAL COOPERATING NODE
            </span>
            <span className="text-[10px] text-slate-500 font-mono tracking-tight uppercase">THE NEXT FRONTIER OF NEURAL EDITING TERMINALS</span>
         </div>
         <div className="flex flex-wrap items-center gap-6 text-[10px] font-mono text-slate-500 uppercase tracking-widest">
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-white transition-colors">Creative Tools</a>
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-white transition-colors">Video Models</a>
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-white transition-colors">API Keys</a>
            <a href="#" onClick={(e) => e.preventDefault()} className="text-[#AFC3CF] hover:text-white transition-all">© 2026 ALGOEDIT AI STUDIO. All rights reserved.</a>
         </div>
      </div>

    </div>
  );
};

export default StudioDashboard;
