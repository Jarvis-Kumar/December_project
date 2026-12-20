import React, { useState, useMemo, useEffect } from 'react';
import { FeaturePageId, OnNavigateType, User } from '../types';
import { featuresData } from '../data/features';
import {
  Sparkles,
  Video,
  Image as ImageIcon,
  Search,
  Boxes,
  ShieldCheck,
  Layers2,
  SlidersHorizontal,
  Shirt,
  GraduationCap,
  Package,
  Filter,
  ArrowLeft,
  Box,
  Play,
  Scissors,
  Aperture,
  Music,
  Grid3X3,
} from 'lucide-react';
import {
  SUITE_THEMES,
  IntelligentPipelinesView,
  AutomationWorkbenchView,
  NeuralVisionSplitView,
  EverydayEssentialsDeskView,
  EcommerceMotionCatalogView,
  CreatorSuiteDirectoryView,
  EducationPathwayView,
  ModelHubDirectoryView,
  AnimatorSuiteView,
  TimelineEditorSuiteView,
  ColorFinishingSuiteView,
  AudioMusicSuiteView,
  BrandBatchSuiteView,
} from './SectionSuiteViews';

export interface SectionCategoryDefinition {
  id: FeaturePageId;
  title: string;
  badge: string;
  subtitle: string;
  description: string;
  icon: React.ReactElement;
  accentColor: 'cyan' | 'purple' | 'amber' | 'emerald' | 'rose' | 'indigo' | 'pink' | 'teal' | 'sky' | 'violet';
  features: {
    id: FeaturePageId;
    mediaType: 'image' | 'video' | 'multimodal' | 'vector';
    model: string;
    highlights: string[];
  }[];
}

export const SECTION_CATEGORIES: Record<string, SectionCategoryDefinition> = {
  'section-intelligent-pipelines': {
    id: 'section-intelligent-pipelines',
    title: 'Intelligent AI Pipelines',
    badge: 'Multi-Stage Neural Workflows',
    subtitle: 'End-to-end automated pipelines chaining sketch, vector, and commercial video engines.',
    description: 'Chained AI generation and editing pipelines that automatically connect structural control, brand vectorization, layer inpainting, and video synthesis into high-conversion creative workflows.',
    icon: <Boxes className="text-cyan-400" size={24} />,
    accentColor: 'cyan',
    features: [
      {
        id: 'sketch-to-video',
        mediaType: 'video',
        model: 'ControlNet + Kling 3.0/4.0',
        highlights: ['Turn rough line sketches into commercial video', 'Brand asset integration', 'AuraSR 4K upscaling']
      },
      {
        id: 'multi-layer-inpaint',
        mediaType: 'image',
        model: 'SAM-3 + FLUX Fill',
        highlights: ['Automatic object separation into layers', 'Independent inpainting', 'Layer opacity & depth isolation']
      },
      {
        id: 'vector-brand-kit',
        mediaType: 'vector',
        model: 'Recraft v3 / v4 SVG Engine',
        highlights: ['Clean scalable vector brand assets', 'Color palette lock', 'SVG & EPS lossless export']
      },
      {
        id: 'pipeline-engine',
        mediaType: 'multimodal',
        model: 'Multi-Model DAG Pipeline Coordinator',
        highlights: ['Node-based model chaining', 'Cross-model data handoff', 'Automated sequential rendering']
      }
    ]
  },

  'section-automation-ux': {
    id: 'section-automation-ux',
    title: 'Advanced AI Automation & UX',
    badge: 'Enterprise Brand & Studio Systems',
    subtitle: 'Proactive quality guardrails, multi-angle product staging, soundscapes, and non-destructive canvas.',
    description: 'Autonomous workflows engineered for agencies and e-commerce teams: proactive defect detection, product studio angle synthesis, ambient video soundscaping, and collaborative credit governance.',
    icon: <ShieldCheck className="text-emerald-400" size={24} />,
    accentColor: 'emerald',
    features: [
      {
        id: 'brand-safe-guardrail',
        mediaType: 'image',
        model: 'FLUX.1 Pro + Llama-3-Vision + FLUX Fill',
        highlights: ['Automated brand violation scanning', 'Region-specific inpaint correction', 'Proactive defect alerting']
      },
      {
        id: 'product-customizer',
        mediaType: 'image',
        model: 'SAM-3 + FLUX Redux + FLUX Fill',
        highlights: ['Multi-angle product camera angles', 'Studio lighting presets', 'Texture and color preservation']
      },
      {
        id: 'video-soundscaping',
        mediaType: 'video',
        model: 'Video-LLaVA + AudioCraft / Stable Audio',
        highlights: ['Visual event sound detection', 'Contextual ambient audio scoring', 'Multi-layer Foley audio mixing']
      },
      {
        id: 'prompt-builder',
        mediaType: 'multimodal',
        model: 'Visual Prompt Architect LLM',
        highlights: ['Interactive lighting & lens dials', 'Artistic style matrix', 'High-CTR prompt compiler']
      },
      {
        id: 'progressive-rendering',
        mediaType: 'image',
        model: 'FLUX Schnell + FLUX Pro',
        highlights: ['Instant sub-second draft previews', 'Seamless evolution into 4K render', 'Draggable split comparison']
      },
      {
        id: 'unified-canvas',
        mediaType: 'image',
        model: 'SAM-3 + FLUX Fill + BiRefNet v2',
        highlights: ['Single-session non-destructive canvas', 'Brush object cutout', 'Infinite zoom and pan']
      },
      {
        id: 'enterprise-credit-pool',
        mediaType: 'multimodal',
        model: 'Centralized Ledger & Multi-Seat Billing',
        highlights: ['Shared team credit balance', 'Role-based allocations', 'Model-specific cost audit trails']
      }
    ]
  },

  'section-neural-vision': {
    id: 'section-neural-vision',
    title: 'Neural Vision & Temporal Video',
    badge: 'Spatial Depth & Motion Continuity',
    subtitle: 'Vectorized layout expansion, consistent product shadows, depth isolation, and video swaps.',
    description: 'Cutting-edge computer vision tools that deconstruct raster photos into depth-separated 3D layers, generate consistent directional shadows, and replace moving video elements across time frames.',
    icon: <Layers2 className="text-purple-400" size={24} />,
    accentColor: 'purple',
    features: [
      {
        id: 'vector-outpainting',
        mediaType: 'vector',
        model: 'Recraft v4 Pro + FLUX Fill',
        highlights: ['Infinite vector boundary expansion', 'Brand typography layering', 'Lossless SVG export']
      },
      {
        id: 'product-shadow-staging',
        mediaType: 'image',
        model: 'Bria FIBO-2 + BiRefNet v2',
        highlights: ['Front, 45°, and flat-lay staging', 'Realistic contact shadows', 'Consistent studio lighting angles']
      },
      {
        id: 'neural-layer-depth',
        mediaType: 'image',
        model: 'SAM-3 + Depth Estimation Matting',
        highlights: ['Image depth layer deconstruction', 'Foreground & background separation', 'Per-layer lighting tuning']
      },
      {
        id: 'temporal-video-swap',
        mediaType: 'video',
        model: 'Kling O3 Pro Video-to-Video',
        highlights: ['Moving subject tracking across frames', 'Wardrobe & appearance replacement', 'Temporal motion consistency']
      },
      {
        id: 'identity-animation',
        mediaType: 'video',
        model: 'Alibaba Wan 3.0 Prime Video-to-Video',
        highlights: ['Multi-frame character identity locking', 'Consistent facial landmarks', 'Multi-scene animated storytelling']
      }
    ]
  },

  'section-everyday-essentials': {
    id: 'section-everyday-essentials',
    title: 'Everyday Image & Video Essentials',
    badge: 'Core Studio Adjustments & Utilities',
    subtitle: 'One-click enhancements, smart cropping, watermark erasing, headshots, stabilization, and slow-mo.',
    description: 'Essential everyday creative tools that streamline daily production: remove watermarks, fix exposure, reframe for TikTok/Reels, generate executive headshots, and stabilize handheld videos.',
    icon: <SlidersHorizontal className="text-cyan-400" size={24} />,
    accentColor: 'cyan',
    features: [
      {
        id: 'studio-enhance',
        mediaType: 'image',
        model: 'fal-ai/image-restoration + OpenCV',
        highlights: ['One-click studio exposure fix', 'HDR dynamic range correction', 'Micro-contrast sharpening']
      },
      {
        id: 'smart-crop-framing',
        mediaType: 'image',
        model: 'SAM-3 + Fabric.js',
        highlights: ['Automatic subject detection', 'Subject-aware 1:1, 4:5, 16:9 framing', 'Rule-of-thirds composition']
      },
      {
        id: 'watermark-eraser',
        mediaType: 'image',
        model: 'fal-ai/image-editing/object-removal',
        highlights: ['Brush selection over text/stamps', 'Auto-detect typography', 'Seamless background fill']
      },
      {
        id: 'pro-headshot',
        mediaType: 'image',
        model: 'fal-ai/face-swap + Studio Portrait',
        highlights: ['Convert selfies to 4K executive portraits', 'Wardrobe swap (suits/blazers)', 'Studio lighting presets']
      },
      {
        id: 'ecommerce-white-bg',
        mediaType: 'image',
        model: 'BiRefNet v2 + Bria FIBO-2',
        highlights: ['Pure #FFFFFF background isolation', '85% Amazon compliant margins', 'Photorealistic contact shadows']
      },
      {
        id: 'anime-cartoon-pop',
        mediaType: 'image',
        model: 'FLUX 1.1 Pro Image-to-Image',
        highlights: ['Shinkai anime & Western cartoon styles', 'Comic cel-shaded and 3D claymation', 'Stylization strength sliders']
      },
      {
        id: 'video-stabilization',
        mediaType: 'video',
        model: 'FFmpeg + OpenCV Gyro Stabilizer',
        highlights: ['Camera jitter & shake reduction', 'Side-by-side synchronized comparison', 'High/Medium/Low gyro modes']
      },
      {
        id: 'video-aspect-converter',
        mediaType: 'video',
        model: 'FFmpeg + Motion Tracking Reframe',
        highlights: ['16:9 horizontal to 9:16 vertical reframe', 'AI active speaker tracking', 'Social safe-zone UI overlays']
      },
      {
        id: 'cinematic-slow-mo',
        mediaType: 'video',
        model: 'fal-ai/film + Optical Flow',
        highlights: ['Frame interpolation up to 120/240 FPS', '2x, 4x, 8x smooth speed reduction', 'Cinematic motion blur option']
      }
    ]
  },

  'section-ecommerce-motion': {
    id: 'section-ecommerce-motion',
    title: 'Advanced E-Commerce, Motion & Pipelines',
    badge: 'Commercial Product & Dynamic Motion',
    subtitle: 'Virtual apparel try-on, seamless textures, visual translation, vector kits, lip-sync, and cinemagraphs.',
    description: 'High-production commercial toolset: swap outfits on human models, generate seamless material textures, translate marketing banners into multiple languages, and build animated cinemagraph loops.',
    icon: <Shirt className="text-violet-400" size={24} />,
    accentColor: 'violet',
    features: [
      {
        id: 'virtual-try-on',
        mediaType: 'image',
        model: 'fal-ai/flux/v1/apparel + Bria FIBO-2',
        highlights: ['Virtual clothing try-on onto model', 'Apparel replacement for tops & bottoms', 'Fabric fold & texture retention']
      },
      {
        id: 'text-to-texture',
        mediaType: 'image',
        model: 'FLUX 1.1 Pro + Seamless Tiling Engine',
        highlights: ['Carbon fiber, metals, wood, and fabrics', 'Seamless 3x3 repeating pattern test', '1K, 2K, 4K resolution output']
      },
      {
        id: 'face-variant-studio',
        mediaType: 'image',
        model: 'fal-ai/face-swap + Expression ControlNet',
        highlights: ['Warm smile, stoic, and joy expressions', 'Age delta adjustment (-20 to +40 yrs)', 'Biometric identity locking']
      },
      {
        id: 'visual-translator',
        mediaType: 'image',
        model: 'Recraft v4 Pro + SAM-3 + Multilingual LLM',
        highlights: ['OCR text detection in graphic banners', 'Multilingual translation (Spanish, French, etc.)', 'Perspective font matching']
      },
      {
        id: 'vector-icon-kit',
        mediaType: 'vector',
        model: 'Recraft v4 Pro SVG Endpoints',
        highlights: ['Consistent icon kit packs (4, 8, 16)', 'Cyber neon, line, isometric, flat styles', 'SVG and ZIP package export']
      },
      {
        id: 'lip-sync-video',
        mediaType: 'video',
        model: 'Audio-Driven Viseme Engine + Kling V2V',
        highlights: ['Phoneme-to-viseme lip synchronization', 'Natural eye blinking & subtle head motion', 'Built-in text-to-speech voices']
      },
      {
        id: 'cinemagraph-studio',
        mediaType: 'video',
        model: 'fal-ai/kling-video/v4.0 + SAM-3 Masking',
        highlights: ['Brush selective motion areas', 'Water, hair, clouds, and neon animation', 'Seamless looping MP4 & GIF export']
      },
      {
        id: 'camera-fly-through',
        mediaType: 'video',
        model: 'Minimax H3 Max + 3D Depth Guidance',
        highlights: ['First-person 3D drone fly-throughs', 'Dolly push-in, pull-out, and pan-tilt', 'Scene depth map estimation']
      },
      {
        id: 'auto-tagging-metadata',
        mediaType: 'multimodal',
        model: 'Moondream-Next + Vision LLM',
        highlights: ['WCAG 2.1 AA accessibility alt-text', 'SEO OpenGraph metadata generation', 'Object confidence scores & JSON/CSV export']
      }
    ]
  },

  'section-creator-suite': {
    id: 'section-creator-suite',
    title: 'AI Creator Suite',
    badge: 'Generative Synthesis & Design Engines',
    subtitle: 'Flagship synthesis engines for text-to-image, text-to-video, editing, posters, and adaptive layouts.',
    description: 'The core generative workstation of AlgoEdit: state-of-the-art FLUX image models, high-definition video synthesis, automated posters, adaptive templates, and precision editing engines.',
    icon: <Sparkles className="text-pink-400" size={24} />,
    accentColor: 'pink',
    features: [
      {
        id: 'advanced-ai-suite',
        mediaType: 'multimodal',
        model: '43 Specialized AI Models Hub',
        highlights: ['Complete catalog of fal.ai and open models', 'Direct playground parameters', 'Multi-model benchmarking']
      },
      {
        id: 'ai-image-generator',
        mediaType: 'image',
        model: 'FLUX.1 Pro / Dev / Schnell',
        highlights: ['Photorealistic image generation', 'Aspect ratio controls', 'Prompt enhancing & negative styling']
      },
      {
        id: 'ai-video-generator',
        mediaType: 'video',
        model: 'Kling 3.0 / Wan 2.1 / Luma Dream Machine',
        highlights: ['Text-to-video and image-to-video', 'Motion controls & camera pacing', '1080p high definition output']
      },
      {
        id: 'ai-editing-suite',
        mediaType: 'image',
        model: 'FLUX Fill + BiRefNet v2',
        highlights: ['Inpainting, object replace, background cutout', 'Smart drawing mask tool', 'Non-destructive editing']
      },
      {
        id: 'neural-editing',
        mediaType: 'multimodal',
        model: 'Algorithmic Neural Synthesis Core',
        highlights: ['Deep neural layer manipulation', 'Prompt-guided structural editing', 'Real-time parameter dials']
      },
      {
        id: 'poster-automation',
        mediaType: 'image',
        model: 'Smart Commercial Poster Engine',
        highlights: ['Layered typography placement', 'Brand asset integration', 'High-impact social formats']
      },
      {
        id: 'ai-design-studio',
        mediaType: 'image',
        model: 'Brand & Layout Architect',
        highlights: ['Automated color harmonic palettes', 'Banner & ad format resizing', 'Design template generation']
      },
      {
        id: 'ai-thumbnail-maker',
        mediaType: 'image',
        model: 'High-CTR Thumbnail Generator',
        highlights: ['High-contrast YouTube & social thumbnails', 'Vibrant expression emphasis', 'Bold title overlays']
      },
      {
        id: 'ai-template-hub',
        mediaType: 'multimodal',
        model: 'Pre-Engineered Workflow Presets',
        highlights: ['Industry-tested prompt templates', 'One-click creative staging', 'Community shared blueprints']
      },
      {
        id: 'adaptive-design',
        mediaType: 'image',
        model: 'Context-Adaptive Layout Engine',
        highlights: ['Smart visual rebalancing', 'Aspect ratio content reflow', 'Device breakpoint optimization']
      },
      {
        id: 'interactive-editing',
        mediaType: 'image',
        model: 'Direct Canvas Manipulation Tools',
        highlights: ['Point-and-click object selection', 'Dynamic shadow adjustments', 'Selective relighting']
      }
    ]
  },

  'section-education-suite': {
    id: 'section-education-suite',
    title: 'AI Education Suite',
    badge: 'Learning, Diagrams & Examination',
    subtitle: 'Specialized educational tools for interactive learning, homework assistance, diagrams, and quizzes.',
    description: 'Transform complex academic topics and learning materials into clear diagrams, step-by-step interactive explanations, visual summaries, and automated quiz assessments.',
    icon: <GraduationCap className="text-amber-400" size={24} />,
    accentColor: 'amber',
    features: [
      {
        id: 'ai-tutor',
        mediaType: 'multimodal',
        model: 'Socratic Cognitive Educational Assistant',
        highlights: ['Interactive concept breakdown', 'Adaptive difficulty levels', 'Step-by-step guidance']
      },
      {
        id: 'homework-helper',
        mediaType: 'multimodal',
        model: 'Academic Problem Solver',
        highlights: ['Math, science, and coding explanations', 'Formula derivation walkthroughs', 'Error checking']
      },
      {
        id: 'diagram-creator',
        mediaType: 'image',
        model: 'Technical Diagram Synthesis',
        highlights: ['Flowcharts and biological schematics', 'Process charts & system diagrams', 'High-contrast clean vectors']
      },
      {
        id: 'quiz-generator',
        mediaType: 'multimodal',
        model: 'Exam & Assessment Architect',
        highlights: ['Multiple-choice & open questions', 'Answer key with full explanations', 'Topic mastery assessment']
      },
      {
        id: 'visual-learning',
        mediaType: 'video',
        model: 'Animated Conceptual Explainer',
        highlights: ['Animated visual analogies', 'Scientific concept simulations', 'Engaging micro-lesson videos']
      }
    ]
  },

  'section-model-hub': {
    id: 'section-model-hub',
    title: 'AI Model Hub',
    badge: '41 Specialized Foundation & Utility Nodes',
    subtitle: 'Full directory of single-purpose image, video, audio, 3D, and restoration AI engines.',
    description: 'Browse every model in the AlgoEdit AI Model Hub segmented by discipline—including Neural Hub, LoRA training, background matting, restoration, 3D/depth, motion FX, voice cloning, and social framing.',
    icon: <Box className="text-sky-400" size={24} />,
    accentColor: 'sky',
    features: [
      { id: 'all-ai-models', mediaType: 'multimodal', model: 'Multi-Model Playground', highlights: ['Benchmark 43+ models', 'Compare render speed', 'Unified parameter deck'] },
      { id: 'effects-studio', mediaType: 'image', model: 'Atmospheric VFX Layerer', highlights: ['Glitch & particle overlays', 'Light leaks & bloom', 'Layer blend modes'] },
      { id: 'lora-studio', mediaType: 'image', model: 'LoRA Fine-Tune Engine', highlights: ['Custom character adaptors', 'Style weight blending', 'Consistent IP tokens'] },
      { id: 'face-swap', mediaType: 'image', model: 'Neural Identity Blender', highlights: ['High-fidelity face transfer', 'Auto expression match', 'Lighting harmonization'] },
      { id: 'background-remover', mediaType: 'image', model: 'BiRefNet v2 Alpha Matting', highlights: ['Hair-strand accuracy', 'Transparent PNG output', 'One-click cutout'] },
      { id: 'green-screen', mediaType: 'video', model: 'Chroma Key & Virtual Set', highlights: ['Edge spill suppression', 'Custom backdrop swap', 'Alpha channel matte'] },
      { id: 'sketch-to-image', mediaType: 'image', model: 'ControlNet Line-to-Photo', highlights: ['Scribble & line art guidance', 'Photorealistic textures', 'Structure preservation'] },
      { id: 'image-upscaler', mediaType: 'image', model: 'AuraSR 4K/8K Recovery', highlights: ['Crisp detail hallucination', 'Artifact removal', 'Print-ready resolution'] },
      { id: 'photo-restoration', mediaType: 'image', model: 'Archival Film Restoration', highlights: ['Scratch & crease repair', 'Deblur portraits', 'Noise reduction'] },
      { id: 'photo-colorizer', mediaType: 'image', model: 'Spectral Heritage Colorizer', highlights: ['Historically accurate tones', 'B&W photo revitalization', 'Skin tone calibration'] },
      { id: 'magic-eraser', mediaType: 'image', model: 'Contextual Inpaint Fill', highlights: ['Zero-seam object removal', 'Wire & tourist cleanup', 'Texture synthesis'] },
      { id: 'image-expand', mediaType: 'image', model: 'FLUX Aspect Outpainter', highlights: ['Extend framing borders', 'Match horizon lighting', '16:9 / 9:16 conversion'] },
      { id: 'object-replace', mediaType: 'image', model: 'SAM-3 Masked Replacement', highlights: ['Click-to-swap objects', 'Shadow & reflection match', 'Prompt-guided fill'] },
      { id: 'canvas-expand', mediaType: 'image', model: 'Infinite Border Extender', highlights: ['Pan & zoom extension', 'Seamless world stitching', 'Multi-ratio presets'] },
      { id: 'prompt-builder', mediaType: 'multimodal', model: 'Visual Prompt Architect', highlights: ['Lighting & camera dials', 'Negative prompt presets', 'High-CTR compiler'] },
      { id: 'product-studio', mediaType: 'image', model: 'Commercial Product Stager', highlights: ['Studio plinths & surfaces', 'Specular reflections', 'E-commerce presets'] },
      { id: 'logo-creator', mediaType: 'vector', model: 'Recraft Vector Identity', highlights: ['Minimalist & geometric', 'Scalable SVG glyphs', 'Monogram generator'] },
      { id: 'interior-designer', mediaType: 'image', model: 'Architectural Space Styler', highlights: ['Empty room staging', 'Nordic, modern & industrial', 'Material preservation'] },
      { id: 'character-creator', mediaType: 'image', model: 'Consistent IP Character Rig', highlights: ['Multi-pose turnarounds', 'Costume consistency', 'Concept sheet layout'] },
      { id: 'anime-creator', mediaType: 'image', model: 'Cel Diffusion Anime', highlights: ['Vibrant cel shading', 'Line-art fidelity', 'Portrait & scene styles'] },
      { id: 'pixel-studio', mediaType: 'image', model: '8/16/32-Bit Sprite Engine', highlights: ['Crisp pixel grid lock', 'Retro palette quantization', 'Game-ready tiles'] },
      { id: 'cinematic-fx', mediaType: 'video', model: 'Anamorphic Flare & Grade', highlights: ['35mm film halation', 'Lens flare synthesis', 'Cinematic contrast'] },
      { id: 'light-studio', mediaType: 'image', model: '3D Normal Relighting', highlights: ['Drag key light direction', 'Warm/cool rim fill', 'Shadow casting'] },
      { id: 'world-builder', mediaType: 'image', model: 'Panoramic Environment AI', highlights: ['Sci-fi & fantasy vistas', '360 horizon continuity', 'Concept matte painting'] },
      { id: 'scene-creator', mediaType: 'image', model: 'Virtual Film Set Builder', highlights: ['Physical set blocking', 'Prop & lighting staging', 'Pre-vis stills'] },
      { id: 'landscape-studio', mediaType: 'image', model: 'Atmospheric Nature AI', highlights: ['Volumetric fog & skies', 'Terrain synthesis', 'Golden hour lighting'] },
      { id: 'motion-fx', mediaType: 'video', model: 'Optical Flow Speed Ramp', highlights: ['Smooth whip-pan ramps', 'Frame interpolation', 'Motion blur trails'] },
      { id: 'video-enhancer', mediaType: 'video', model: 'Temporal Denoise & Deband', highlights: ['Compression cleanup', 'Detail sharpening', 'Flicker removal'] },
      { id: 'video-upscaler', mediaType: 'video', model: 'Native 4K Video SR', highlights: ['Temporal consistency', 'HD-to-4K mastering', 'Crisp edge recovery'] },
      { id: 'lip-sync-studio', mediaType: 'video', model: 'Wav2Lip Phoneme Sync', highlights: ['Tight dialogue lock', 'Natural jaw & cheek flex', 'Multi-language speech'] },
      { id: 'voice-clone', mediaType: 'multimodal', model: 'Spectral Timbre Cloner', highlights: ['Clean vocal profiling', 'Reusable voice print', 'Emotion retention'] },
      { id: 'voice-generator', mediaType: 'multimodal', model: 'Neural Emotive TTS', highlights: ['Studio narrator tones', 'Pace & pitch control', 'Podcast-ready WAV'] },
      { id: 'speech-transcriber', mediaType: 'multimodal', model: 'Whisper v3 Transcriber', highlights: ['Word-level timestamps', 'Speaker diarization', 'SRT / TXT export'] },
      { id: 'thumbnail-creator', mediaType: 'image', model: 'High-CTR Cover Designer', highlights: ['Bold outline typography', 'Expressive face framing', 'YouTube 16:9 composition'] },
      { id: 'poster-creator', mediaType: 'image', model: 'Layered Print Poster AI', highlights: ['Festival & event layouts', 'Balanced typographic hierarchy', 'CMYK-friendly contrast'] },
      { id: 'social-studio', mediaType: 'video', model: 'Reels & Shorts Formatter', highlights: ['Auto-crop & captions', 'Hook pacing templates', '9:16 vertical export'] },
      { id: 'background-creator', mediaType: 'image', model: 'Contextual Studio Backdrop', highlights: ['Matched depth-of-field', 'Color-keyed lighting', 'Zero-seam compositing'] },
      { id: 'depth-creator', mediaType: 'image', model: 'Depth-Anything v2 Map', highlights: ['16-bit Z-depth output', '2.5D parallax ready', 'Focus plane extraction'] },
      { id: '3d-creator', mediaType: 'image', model: 'Low-Poly & Mesh Renderer', highlights: ['Isometric 3D props', 'PBR-inspired shading', 'Turnaround previews'] },
      { id: 'animation-studio', mediaType: 'video', model: 'Skeletal Motion Retarget', highlights: ['Rigged character loops', 'Motion transfer', 'Smooth physics'] },
      { id: 'smart-reframe', mediaType: 'video', model: 'Focal Action Tracker', highlights: ['9:16, 1:1 & 4:5 pans', 'Speaker lock-on', 'Zero manual keyframes'] },
    ]
  },

  'section-ai-animator': {
    id: 'section-ai-animator',
    title: 'AI Animator',
    badge: 'Motion Synthesis & Keyframe Tooling',
    subtitle: 'Keyframe tweening, 2D puppet rigging, game sprite sheets, 2.5D parallax, kinetic text, and cel onion-skinning.',
    description: 'Dedicated animation workbench tools missing from standard static generators: interpolate motion between keyframes, rig 2D bones, render looping sprite atlases, drive depth parallax cameras, animate kinetic titles, and draw frame-by-frame with onion skinning.',
    icon: <Play className="text-cyan-400" size={24} />,
    accentColor: 'cyan',
    features: [
      { id: 'anim-keyframe-tween', mediaType: 'video', model: 'Bezier Motion Tween Engine', highlights: ['Start/mid/end keyframe morphing', 'Cubic-bezier easing curves', 'Live Canvas scrub & PNG export'] },
      { id: 'anim-puppet-rig', mediaType: 'video', model: '2D Forward Kinematics Rig', highlights: ['Head, torso & limb angle sliders', 'Idle, Walk & Wave presets', 'Real-time skeleton & silhouette rig'] },
      { id: 'anim-sprite-forge', mediaType: 'image', model: 'Deterministic Sprite Sheet Atlas', highlights: ['4x2 and 8x1 multi-frame sheets', 'Run, Jump & Cast cycle generator', 'Live animated preview + PNG atlas'] },
      { id: 'anim-parallax-depth', mediaType: 'video', model: 'Depth-Layered Camera Simulator', highlights: ['Dolly, Orbit & Ken Burns presets', 'Fore/mid/back parallax separation', 'Exportable camera motion frames'] },
      { id: 'anim-kinetic-type', mediaType: 'video', model: 'Typographic Motion Compositor', highlights: ['Stomp, Typewriter & Slide-Up presets', 'Custom headline & BPM timing', 'Broadcast-safe alpha preview'] },
      { id: 'anim-onion-skin', mediaType: 'image', model: 'Multi-Frame Cel Lightbox', highlights: ['Previous/next ghost frame overlays', 'Freehand frame drawing pad', 'Real-time strip playback & export'] },
    ]
  },

  'section-timeline-editor': {
    id: 'section-timeline-editor',
    title: 'Timeline & Cut Editor',
    badge: 'Post-Production Assembly & Cutting',
    subtitle: 'Multi-track timeline sequencer, transcript editing, karaoke captions, scene cut detection, B-roll matching, and multi-aspect export.',
    description: 'Complete non-linear editing toolkit engineered for web post-production: assemble multi-track sequences, cut video by deleting transcript words, style word-by-word captions, detect hard cuts, insert matched B-roll, and render 16:9 / 9:16 / 1:1 masters.',
    icon: <Scissors className="text-rose-400" size={24} />,
    accentColor: 'rose',
    features: [
      { id: 'edit-timeline-composer', mediaType: 'video', model: 'Multi-Track NLE Sequencer', highlights: ['V1, Caption & Audio tracks', 'Playhead scrub, split & trim', 'Real-time composite monitor'] },
      { id: 'edit-transcript-cut', mediaType: 'video', model: 'Word-Level Script Editor', highlights: ['Auto-flag filler words & pauses', 'Click words to strike from timeline', 'Instant condensed runtime counter'] },
      { id: 'edit-kinetic-captions', mediaType: 'video', model: 'Karaoke Word-Highlight Engine', highlights: ['Hormozi Bold, Documentary & Neon styles', 'Live safe-zone subtitle preview', 'Standard .SRT file download'] },
      { id: 'edit-scene-detector', mediaType: 'video', model: 'Visual Cut & Pacing Analyzer', highlights: ['Histogram boundary markers', 'J-cut / L-cut audio offset sliders', 'Beat-aligned transition presets'] },
      { id: 'edit-broll-matcher', mediaType: 'video', model: 'Context B-Roll Cue Planner', highlights: ['Script keyword matching', 'Split-screen & PiP overlay modes', 'Timeline insertion toggles'] },
      { id: 'edit-master-exporter', mediaType: 'video', model: 'Multi-Aspect Delivery Encoder', highlights: ['16:9, 9:16, 1:1 & 4:5 safe guides', 'Bitrate & codec size estimator', 'Export frame & delivery manifest'] },
    ]
  },

  'section-color-finishing': {
    id: 'section-color-finishing',
    title: 'Color & Finishing Lab',
    badge: 'Color Grading, Scopes & Film Emulation',
    subtitle: 'Interactive LUT grading, shot-to-shot color matching, portrait skin retouching, RGB parade scopes, and 35mm film grain.',
    description: 'Cinema finishing tools missing from the generation dashboard: grade photos in real time with lift/gamma/gain & .cube export, match lighting across shots, balance skin tones, inspect live RGB waveform histograms, and add authentic 35mm halation and grain.',
    icon: <Aperture className="text-amber-400" size={24} />,
    accentColor: 'amber',
    features: [
      { id: 'color-lut-grader', mediaType: 'image', model: '3D LUT & Color Wheel Grader', highlights: ['Teal & Orange, Kodak 2383 & Noir presets', 'Temp, Tint, Contrast & Saturation sliders', 'Real .cube 3D LUT file export'] },
      { id: 'color-shot-match', mediaType: 'image', model: 'Reference Chroma Transfer', highlights: ['Upload or pick reference palette', 'Auto-align black point & white balance', 'Side-by-side split comparison'] },
      { id: 'color-skin-retouch', mediaType: 'image', model: 'Frequency-Separation Portrait Lab', highlights: ['Natural texture smoothing', 'Under-eye brighten & teeth balance', 'Subtle warm skin tone curve'] },
      { id: 'color-hdr-scopes', mediaType: 'image', model: 'Live RGB Parade & Luma Histogram', highlights: ['Real-time pixel channel telemetry', 'Highlight rolloff & shadow recovery', 'Clip warning readout'] },
      { id: 'color-film-texture', mediaType: 'image', model: '35mm / 16mm Optical Gate Lab', highlights: ['Fine grain, halation & gate weave', 'Optical vignetting & dust toggle', 'Download graded film still'] },
    ]
  },

  'section-ai-audio-studio': {
    id: 'section-ai-audio-studio',
    title: 'Audio & Music Studio',
    badge: 'Stems, Generative Music & Broadcast Mastering',
    subtitle: 'Real Web Audio stem mixer, procedural beat & music forge, voice mastering, BPM beat-sync markers, and multi-language dubbing.',
    description: 'Interactive audio production desk powered by Web Audio synthesis: isolate and solo Vocals/Drums/Bass/Synth stems, compose original backing loops on a 16-step sequencer, clean voice acoustics to -14 LUFS, snap video cuts to BPM beats, and sync localized dub scripts.',
    icon: <Music className="text-emerald-400" size={24} />,
    accentColor: 'emerald',
    features: [
      { id: 'audio-stem-splitter', mediaType: 'multimodal', model: '4-Channel Stem Mixer', highlights: ['Independent Vocals, Drums, Bass & Synth faders', 'Real Mute / Solo Web Audio preview', 'Live harmonic level meters'] },
      { id: 'audio-music-forge', mediaType: 'multimodal', model: 'Web Audio 16-Step Beat & Synth', highlights: ['Interactive 4-lane step sequencer', 'BPM, root key & mood progression', 'Real-time audible playback + WAV export'] },
      { id: 'audio-voice-master', mediaType: 'multimodal', model: 'Broadcast Vocal Chain (-14 LUFS)', highlights: ['De-noise, de-reverb & warmth EQ', 'Podcast & Cinema Trailer presets', 'Live test tone & target LUFS meter'] },
      { id: 'audio-beat-sync', mediaType: 'video', model: 'BPM Transient Cut Generator', highlights: ['Quarter, half & drop-bar intervals', 'Sub-frame cut timestamps', 'Exportable EDL/JSON cut sheet'] },
      { id: 'audio-dubbing-sync', mediaType: 'multimodal', model: 'Multilingual Dub & Timing Lab', highlights: ['Timed dialogue script translator', 'Syllable pacing ratio guard', 'Downloadable timed dubbing cues'] },
    ]
  },

  'section-brand-batch': {
    id: 'section-brand-batch',
    title: 'Brand & Batch Engine',
    badge: 'Bulk Ad Variations, 3D Mockups & Visual QA',
    subtitle: 'CSV-driven batch creative rendering, perspective product mockups, brand/WCAG guardrails, reverse prompting, and split comparison.',
    description: 'High-leverage production tools for teams and campaigns: render multiple ad creative variants from campaign tables, map logos onto 3D packaging, enforce brand color contrast, reverse-engineer lighting from reference images, and inspect edits with a wipe loupe.',
    icon: <Grid3X3 className="text-violet-400" size={24} />,
    accentColor: 'violet',
    features: [
      { id: 'batch-csv-generator', mediaType: 'image', model: 'Parameterized Creative Matrix', highlights: ['Editable campaign headline/CTA rows', 'Live multi-card canvas preview grid', 'One-click bulk PNG & CSV export'] },
      { id: 'batch-3d-mockup', mediaType: 'image', model: 'Perspective Surface Mapper', highlights: ['Apparel Tee, Box Packaging & Soda Can', 'Live curved shading & custom artwork', 'High-res PNG mockup export'] },
      { id: 'batch-brand-vault', mediaType: 'multimodal', model: 'WCAG Contrast & Palette Guard', highlights: ['Real-time WCAG AA/AAA contrast scoring', 'Logo clear-space zone preview', 'Exportable brand CSS/JSON tokens'] },
      { id: 'batch-reverse-prompt', mediaType: 'multimodal', model: 'Chroma & Optics Inspector', highlights: ['Extract dominant hex swatches from upload', 'Brightness, contrast & focal style tags', 'Copy-ready reusable AI prompt'] },
      { id: 'batch-compare-slider', mediaType: 'image', model: 'Split-Wipe Pixel Diff Lab', highlights: ['Interactive before/after split handle', 'Edge-difference & zoom inspection', 'Side-by-side QA export'] },
    ]
  }
};

const SUITE_ORDER: { id: FeaturePageId; shortLabel: string }[] = [
  { id: 'section-creator-suite', shortLabel: 'Creator Suite' },
  { id: 'section-education-suite', shortLabel: 'Education Suite' },
  { id: 'section-model-hub', shortLabel: 'Model Hub' },
  { id: 'section-ai-animator', shortLabel: 'AI Animator' },
  { id: 'section-timeline-editor', shortLabel: 'Timeline Editor' },
  { id: 'section-color-finishing', shortLabel: 'Color Lab' },
  { id: 'section-ai-audio-studio', shortLabel: 'Audio & Music' },
  { id: 'section-brand-batch', shortLabel: 'Brand & Batch' },
  { id: 'section-intelligent-pipelines', shortLabel: 'Pipelines' },
  { id: 'section-automation-ux', shortLabel: 'Automation & UX' },
  { id: 'section-neural-vision', shortLabel: 'Neural Vision' },
  { id: 'section-everyday-essentials', shortLabel: 'Essentials' },
  { id: 'section-ecommerce-motion', shortLabel: 'E-Commerce & Motion' },
];

interface SectionCategoryHubPageProps {
  sectionId: string;
  onNavigate: OnNavigateType;
  user: User | null;
}

export const SectionCategoryHubPage: React.FC<SectionCategoryHubPageProps> = ({
  sectionId,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'image' | 'video' | 'vector' | 'multimodal'>('all');

  const sectionConfig =
    SECTION_CATEGORIES[sectionId] || SECTION_CATEGORIES['section-intelligent-pipelines'];

  const theme =
    SUITE_THEMES[sectionConfig.id] || SUITE_THEMES['section-intelligent-pipelines'];

  const [selectedFeatureId, setSelectedFeatureId] = useState<FeaturePageId>(
    sectionConfig.features[0]?.id || 'sketch-to-video'
  );

  // Reset search, media filter, and default selected feature when switching suites
  useEffect(() => {
    setSearchQuery('');
    setMediaFilter('all');
    if (sectionConfig.features[0]) {
      setSelectedFeatureId(sectionConfig.features[0].id);
    }
  }, [sectionConfig.id]);

  const filteredFeatures = useMemo(() => {
    return sectionConfig.features.filter((item) => {
      const feature = featuresData[item.id];
      if (!feature) return false;

      if (mediaFilter !== 'all' && item.mediaType !== mediaFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const nameMatch = feature.name.toLowerCase().includes(query);
        const descMatch = feature.description.toLowerCase().includes(query);
        const modelMatch = item.model.toLowerCase().includes(query);
        const highlightMatch = item.highlights.some((h) => h.toLowerCase().includes(query));
        return nameMatch || descMatch || modelMatch || highlightMatch;
      }

      return true;
    });
  }, [sectionConfig, mediaFilter, searchQuery]);

  // Keep inspector selection aligned with currently visible filtered features
  useEffect(() => {
    if (
      filteredFeatures.length > 0 &&
      !filteredFeatures.some((f) => f.id === selectedFeatureId)
    ) {
      setSelectedFeatureId(filteredFeatures[0].id);
    }
  }, [filteredFeatures, selectedFeatureId]);

  const counts = useMemo(() => {
    const total = sectionConfig.features.length;
    const images = sectionConfig.features.filter((f) => f.mediaType === 'image').length;
    const videos = sectionConfig.features.filter((f) => f.mediaType === 'video').length;
    const vectors = sectionConfig.features.filter((f) => f.mediaType === 'vector').length;
    const multimodal = sectionConfig.features.filter((f) => f.mediaType === 'multimodal').length;
    const creditsList = sectionConfig.features
      .map((f) => featuresData[f.id]?.tokenCost ?? 0)
      .filter((c) => c > 0);
    const minCredits = creditsList.length ? Math.min(...creditsList) : 0;
    const maxCredits = creditsList.length ? Math.max(...creditsList) : 0;

    return { total, images, videos, vectors, multimodal, minCredits, maxCredits };
  }, [sectionConfig]);

  const summarySegments = useMemo(() => {
    const parts: string[] = [`${counts.total} Specialized Tools`];
    if (counts.images > 0) parts.push(`${counts.images} Image`);
    if (counts.videos > 0) parts.push(`${counts.videos} Video`);
    if (counts.vectors > 0) parts.push(`${counts.vectors} Vector`);
    if (counts.multimodal > 0) parts.push(`${counts.multimodal} Multi-Modal`);
    if (counts.maxCredits > 0) {
      parts.push(
        counts.minCredits === counts.maxCredits
          ? `${counts.maxCredits} Credits`
          : `${counts.minCredits}–${counts.maxCredits} Credits`
      );
    }
    return parts.join(' · ');
  }, [counts]);

  const renderDomainWorkspace = () => {
    const commonProps = {
      features: filteredFeatures,
      selectedId: selectedFeatureId,
      onSelect: setSelectedFeatureId,
      onNavigate,
      theme,
    };

    switch (sectionConfig.id) {
      case 'section-intelligent-pipelines':
        return <IntelligentPipelinesView {...commonProps} />;
      case 'section-automation-ux':
        return <AutomationWorkbenchView {...commonProps} />;
      case 'section-neural-vision':
        return <NeuralVisionSplitView {...commonProps} />;
      case 'section-everyday-essentials':
        return <EverydayEssentialsDeskView {...commonProps} />;
      case 'section-ecommerce-motion':
        return <EcommerceMotionCatalogView {...commonProps} />;
      case 'section-creator-suite':
        return <CreatorSuiteDirectoryView {...commonProps} />;
      case 'section-education-suite':
        return <EducationPathwayView {...commonProps} />;
      case 'section-model-hub':
        return <ModelHubDirectoryView {...commonProps} />;
      case 'section-ai-animator':
        return <AnimatorSuiteView {...commonProps} />;
      case 'section-timeline-editor':
        return <TimelineEditorSuiteView {...commonProps} />;
      case 'section-color-finishing':
        return <ColorFinishingSuiteView {...commonProps} />;
      case 'section-ai-audio-studio':
        return <AudioMusicSuiteView {...commonProps} />;
      case 'section-brand-batch':
        return <BrandBatchSuiteView {...commonProps} />;
      default:
        return <IntelligentPipelinesView {...commonProps} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#050709] text-gray-100 px-4 sm:px-6 lg:px-10 py-6 max-w-7xl mx-auto space-y-6">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-4">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-xs font-mono text-slate-400"
        >
          <button
            onClick={() => onNavigate('home-main')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Dashboard
          </button>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400">AI Suites & Pipelines</span>
          <span className="text-slate-600">/</span>
          <span className="text-white font-semibold">{sectionConfig.title}</span>
        </nav>

        <button
          onClick={() => onNavigate('home-main')}
          className="px-3.5 py-1.5 rounded-xl bg-[#0A0E12] hover:bg-[#121920] border border-[#26313A] text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={13} />
          <span>Back to Overview</span>
        </button>
      </div>

      {/* Cross-Suite Switcher Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {SUITE_ORDER.map((suite) => {
          const isCurrent = suite.id === sectionConfig.id;
          const suiteTheme = SUITE_THEMES[suite.id] || theme;
          return (
            <button
              key={suite.id}
              onClick={() => onNavigate(suite.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                isCurrent
                  ? `${suiteTheme.accentBgSoft} ${suiteTheme.accentText} ${suiteTheme.accentBorder}`
                  : 'bg-[#0A0E12] text-slate-400 border-[#26313A] hover:text-white hover:border-slate-500/50'
              }`}
            >
              {suite.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Clean Architectural Suite Header */}
      <header className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className={`text-[11px] font-mono uppercase tracking-[0.18em] ${theme.accentText}`}>
              {sectionConfig.badge}
            </div>

            <div className="flex items-start sm:items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#10161B] border border-[#26313A] flex items-center justify-center shrink-0">
                {sectionConfig.icon}
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  {sectionConfig.title}
                </h1>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  {sectionConfig.subtitle}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pt-1">
              {sectionConfig.description}
            </p>
          </div>

          <div className="shrink-0 lg:text-right border-t lg:border-t-0 pt-4 lg:pt-0 border-white/5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
              Suite Scope
            </div>
            <div className="text-xs font-mono text-slate-300 mt-1 tabular-nums">
              {summarySegments}
            </div>
          </div>
        </div>
      </header>

      {/* Media Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setMediaFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mediaFilter === 'all'
                ? 'bg-[#161E26] text-white border border-slate-500/60'
                : 'bg-[#0A0E12] text-slate-400 border border-[#26313A] hover:text-white'
            }`}
          >
            All ({counts.total})
          </button>

          {counts.images > 0 && (
            <button
              onClick={() => setMediaFilter('image')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                mediaFilter === 'image'
                  ? `${theme.accentBgSoft} ${theme.accentText} border ${theme.accentBorder}`
                  : 'bg-[#0A0E12] text-slate-400 border border-[#26313A] hover:text-white'
              }`}
            >
              <ImageIcon size={13} />
              <span>Images ({counts.images})</span>
            </button>
          )}

          {counts.videos > 0 && (
            <button
              onClick={() => setMediaFilter('video')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                mediaFilter === 'video'
                  ? `${theme.accentBgSoft} ${theme.accentText} border ${theme.accentBorder}`
                  : 'bg-[#0A0E12] text-slate-400 border border-[#26313A] hover:text-white'
              }`}
            >
              <Video size={13} />
              <span>Videos ({counts.videos})</span>
            </button>
          )}

          {counts.vectors > 0 && (
            <button
              onClick={() => setMediaFilter('vector')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                mediaFilter === 'vector'
                  ? `${theme.accentBgSoft} ${theme.accentText} border ${theme.accentBorder}`
                  : 'bg-[#0A0E12] text-slate-400 border border-[#26313A] hover:text-white'
              }`}
            >
              <Package size={13} />
              <span>Vectors ({counts.vectors})</span>
            </button>
          )}

          {counts.multimodal > 0 && (
            <button
              onClick={() => setMediaFilter('multimodal')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                mediaFilter === 'multimodal'
                  ? `${theme.accentBgSoft} ${theme.accentText} border ${theme.accentBorder}`
                  : 'bg-[#0A0E12] text-slate-400 border border-[#26313A] hover:text-white'
              }`}
            >
              <Sparkles size={13} />
              <span>Multi-Modal ({counts.multimodal})</span>
            </button>
          )}
        </div>

        <div className="relative sm:w-72">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <input
            type="text"
            placeholder={`Search ${sectionConfig.title}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#0A0E12] border border-[#26313A] rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-400/70 transition-colors"
          />
        </div>
      </div>

      {/* Domain-Tailored Workspace View */}
      {filteredFeatures.length > 0 ? (
        renderDomainWorkspace()
      ) : (
        <div className="text-center py-14 p-8 rounded-2xl bg-[#0A0E12] border border-[#26313A] space-y-3">
          <Filter size={28} className="mx-auto text-slate-500 opacity-70" />
          <h3 className="text-base font-bold">No features matched your filters</h3>
          <p className="text-xs text-slate-400">
            Try adjusting your search query or media filter selection.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setMediaFilter('all');
            }}
            className="px-4 py-2 rounded-xl bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
};

export default SectionCategoryHubPage;
