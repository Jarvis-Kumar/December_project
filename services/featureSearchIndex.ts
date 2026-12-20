import React from 'react';
import { FeaturePageId, Page } from '../types';
import { featuresData } from '../data/features';

export interface SearchableFeatureItem {
  id: FeaturePageId | Page;
  name: string;
  description: string;
  category: string;
  keywords: string[];
  tokenCost?: number;
  icon?: React.ReactElement;
}

const SUITE_CATEGORY_BY_ID: Record<string, string> = {
  // Creator Suite (11)
  'ai-image-generator': 'AI Creator Suite',
  'ai-video-generator': 'AI Creator Suite',
  'ai-editing-suite': 'AI Creator Suite',
  'advanced-ai-suite': 'AI Creator Suite',
  'neural-editing': 'AI Creator Suite',
  'poster-automation': 'AI Creator Suite',
  'ai-design-studio': 'AI Creator Suite',
  'ai-thumbnail-maker': 'AI Creator Suite',
  'ai-template-hub': 'AI Creator Suite',
  'adaptive-design': 'AI Creator Suite',
  'interactive-editing': 'AI Creator Suite',

  // Education Suite (5)
  'ai-tutor': 'AI Education Suite',
  'homework-helper': 'AI Education Suite',
  'diagram-creator': 'AI Education Suite',
  'quiz-generator': 'AI Education Suite',
  'visual-learning': 'AI Education Suite',

  // Intelligent Pipelines
  'sketch-to-video': 'Intelligent AI Pipelines',
  'multi-layer-inpaint': 'Intelligent AI Pipelines',
  'vector-brand-kit': 'Intelligent AI Pipelines',
  'pipeline-engine': 'Intelligent AI Pipelines',

  // Automation & UX
  'brand-safe-guardrail': 'AI Automation & UX',
  'product-customizer': 'AI Automation & UX',
  'video-soundscaping': 'AI Automation & UX',
  'prompt-builder': 'AI Automation & UX',
  'progressive-rendering': 'AI Automation & UX',
  'unified-canvas': 'AI Automation & UX',
  'enterprise-credit-pool': 'AI Automation & UX',

  // Neural Vision & Temporal Video
  'vector-outpainting': 'Neural Vision & Video',
  'product-shadow-staging': 'Neural Vision & Video',
  'neural-layer-depth': 'Neural Vision & Video',
  'temporal-video-swap': 'Neural Vision & Video',
  'identity-animation': 'Neural Vision & Video',

  // Everyday Essentials
  'studio-enhance': 'Everyday Essentials',
  'smart-crop-framing': 'Everyday Essentials',
  'watermark-eraser': 'Everyday Essentials',
  'pro-headshot': 'Everyday Essentials',
  'ecommerce-white-bg': 'Everyday Essentials',
  'anime-cartoon-pop': 'Everyday Essentials',
  'video-stabilization': 'Everyday Essentials',
  'video-aspect-converter': 'Everyday Essentials',
  'cinematic-slow-mo': 'Everyday Essentials',

  // E-Commerce & Motion
  'virtual-try-on': 'E-Commerce & Motion',
  'text-to-texture': 'E-Commerce & Motion',
  'face-variant-studio': 'E-Commerce & Motion',
  'visual-translator': 'E-Commerce & Motion',
  'vector-icon-kit': 'E-Commerce & Motion',
  'lip-sync-video': 'E-Commerce & Motion',
  'cinemagraph-studio': 'E-Commerce & Motion',
  'camera-fly-through': 'E-Commerce & Motion',
  'auto-tagging-metadata': 'E-Commerce & Motion',

  // Model Hub (41)
  'all-ai-models': 'AI Model Hub',
  'effects-studio': 'AI Model Hub',
  'lora-studio': 'AI Model Hub',
  'face-swap': 'AI Model Hub',
  'background-remover': 'AI Model Hub',
  'green-screen': 'AI Model Hub',
  'sketch-to-image': 'AI Model Hub',
  'image-upscaler': 'AI Model Hub',
  'photo-restoration': 'AI Model Hub',
  'photo-colorizer': 'AI Model Hub',
  'magic-eraser': 'AI Model Hub',
  'image-expand': 'AI Model Hub',
  'object-replace': 'AI Model Hub',
  'canvas-expand': 'AI Model Hub',
  'product-studio': 'AI Model Hub',
  'logo-creator': 'AI Model Hub',
  'interior-designer': 'AI Model Hub',
  'character-creator': 'AI Model Hub',
  'anime-creator': 'AI Model Hub',
  'pixel-studio': 'AI Model Hub',
  'cinematic-fx': 'AI Model Hub',
  'light-studio': 'AI Model Hub',
  'world-builder': 'AI Model Hub',
  'scene-creator': 'AI Model Hub',
  'landscape-studio': 'AI Model Hub',
  'motion-fx': 'AI Model Hub',
  'video-enhancer': 'AI Model Hub',
  'video-upscaler': 'AI Model Hub',
  'lip-sync-studio': 'AI Model Hub',
  'voice-clone': 'AI Model Hub',
  'voice-generator': 'AI Model Hub',
  'speech-transcriber': 'AI Model Hub',
  'thumbnail-creator': 'AI Model Hub',
  'poster-creator': 'AI Model Hub',
  'social-studio': 'AI Model Hub',
  'background-creator': 'AI Model Hub',
  'depth-creator': 'AI Model Hub',
  '3d-creator': 'AI Model Hub',
  'animation-studio': 'AI Model Hub',
  'smart-reframe': 'AI Model Hub',

  // Flagships & Workspace
  'cinema-director': 'Flagship Studio',
  'blueprint-studio': 'Flagship Studio',
  'algo-assistant': 'Flagship Studio',
  'home-main': 'Workspace',
  'explore': 'Workspace',
  'projects': 'Workspace',
  'ai-tools': 'Workspace',
  'my-projects': 'My Workspace',
  'my-templates': 'My Workspace',
  'favorites': 'My Workspace',
  'team-management': 'My Workspace',
  'workspace-settings': 'My Workspace',
  'r2-storage': 'Cloud & Billing',
  'razorpay-billing': 'Cloud & Billing',
  'email-testing': 'Cloud & Billing',
};

function inferFeatureCategory(id: string): string {
  if (SUITE_CATEGORY_BY_ID[id]) return SUITE_CATEGORY_BY_ID[id];
  if (id.startsWith('section-')) return 'Studio Section Page';
  if (id.startsWith('anim-')) return 'AI Animator';
  if (id.startsWith('edit-')) return 'Timeline & Cut Editor';
  if (id.startsWith('color-')) return 'Color & Finishing Lab';
  if (id.startsWith('audio-')) return 'Audio & Music Studio';
  if (id.startsWith('batch-')) return 'Brand & Batch Engine';
  return 'AI Studio Tool';
}

const SUPPLEMENTAL_ITEMS: SearchableFeatureItem[] = [
  // Core Creative Studio Tools
  {
    id: 'image-studio',
    name: 'Pro Imaging AI & Image Studio',
    description: 'Generate photorealistic images, typography, and commercial illustrations with FLUX, Midjourney, and Stable Diffusion.',
    category: 'Creative Studio',
    keywords: ['text to image', 'flux', 'midjourney', 'sdxl', 'generate image', 'pro imaging'],
    tokenCost: 10,
  },
  {
    id: 'video-studio',
    name: 'Cinematic Video Studio',
    description: 'Generate 4K motion clips, camera movements, and cinematic sequences with Google Veo, Kling, and Runway.',
    category: 'Creative Studio',
    keywords: ['text to video', 'veo', 'kling', 'runway', 'motion', 'film', 'video generator'],
    tokenCost: 20,
  },
  {
    id: 'image-editor',
    name: 'Refine & Image Editor',
    description: 'Inpaint objects, erase defects, remove backgrounds, and retouch photos directly on the canvas.',
    category: 'Creative Studio',
    keywords: ['inpainting', 'bg removal', 'object erase', 'retouch', 'photo edit'],
    tokenCost: 6,
  },
  {
    id: 'style-transfer',
    name: 'Image & Video Style Transfer',
    description: 'Apply artistic presets, film aesthetics, oil painting, cyberpunk, or Ghibli transformations to photos.',
    category: 'Creative Studio',
    keywords: ['style', 'preset', 'filter', 'ghibli', 'cyberpunk', 'artistic'],
    tokenCost: 8,
  },
  {
    id: 'batch-edit',
    name: 'Batch Multi-File Editor',
    description: 'Automate bulk edits, background swaps, and consistent styling across dozens of images or clips at once.',
    category: 'Creative Studio',
    keywords: ['bulk', 'automate', 'batch processing', 'multiple images'],
    tokenCost: 10,
  },
  {
    id: 'automation-studio',
    name: 'Pro Automation Studio',
    description: 'Automated viral shorts, auto-captions, and batch creative pipelines.',
    category: 'Creative Studio',
    keywords: ['shorts', 'reels', 'tiktok', 'auto captions', 'automation'],
    tokenCost: 12,
  },
  {
    id: 'writing-assistant',
    name: 'AI Writing & Copy Assistant',
    description: 'Rephrase scripts, optimize ad copy, summarize documents, and adapt writing tone across languages.',
    category: 'Creative Studio',
    keywords: ['compose', 'copywriting', 'script', 'rephrase', 'translate', 'research'],
    tokenCost: 4,
  },
  {
    id: 'ideation',
    name: 'Nexus AI Ideation & Concept Lab',
    description: 'Brainstorm visual concepts, flow diagrams, creative directions, and storyboard prompts.',
    category: 'Creative Studio',
    keywords: ['brainstorm', 'concept', 'nexus ai', 'storyboard', 'ideas'],
    tokenCost: 5,
  },
  {
    id: 'wallpaper-generator',
    name: 'AI Wallpaper Studio',
    description: 'Design custom 4K desktop, ultrawide, and mobile lockscreen wallpapers from prompts.',
    category: 'Creative Studio',
    keywords: ['wallpaper', '4k background', 'phone wallpaper', 'desktop'],
    tokenCost: 6,
  },
  {
    id: 'smart-draw-to-edit',
    name: 'Smart Draw-to-Edit Brush Studio',
    description: 'Sketch annotations or highlight regions directly on images to guide precise AI edits.',
    category: 'Creative Studio',
    keywords: ['smart edit', 'brush', 'mask', 'draw to edit', 'sketch edit'],
    tokenCost: 8,
  },
  {
    id: 'interior-redesign',
    name: 'AI Interior Architecture Studio',
    description: 'Upload room photos and restyle interiors with modern, minimalist, industrial, or luxury decor.',
    category: 'Creative Studio',
    keywords: ['interior design', 'room', 'decor', 'architecture', 'furniture'],
    tokenCost: 12,
  },

  // Playground Image, Video, Avatar & Filter Tools
  {
    id: 'auto-shorts-maker',
    name: 'Auto Shorts & 300+ AI Effects',
    description: 'Transform long videos into vertical shorts with viral hooks, effects, and automated pacing.',
    category: 'Social & Effects',
    keywords: ['shorts', 'reels', 'tiktok', '300+ effects', 'viral'],
    tokenCost: 12,
  },
  {
    id: 'auto-caption-generator',
    name: 'Auto Caption Generator',
    description: 'Automatically transcribe speech and burn styled kinetic subtitles into social videos.',
    category: 'Social & Effects',
    keywords: ['subtitles', 'captions', 'srt', 'vtt', 'transcribe'],
    tokenCost: 8,
  },
  {
    id: 'talking-avatar',
    name: 'AI Talking Avatar Studio',
    description: 'Animate portrait presenters with natural voiceovers, blinking, and lip sync.',
    category: 'Avatar & Character',
    keywords: ['avatar', 'presenter', 'spokesperson', 'talking head'],
    tokenCost: 15,
  },
  {
    id: '3d-avatar-maker',
    name: '3D Avatar Maker',
    description: 'Create stylized 3D character avatars for gaming, profiles, and virtual worlds.',
    category: 'Avatar & Character',
    keywords: ['3d avatar', 'character', 'profile', 'pixar', 'stylized'],
    tokenCost: 12,
  },
  {
    id: 'upscale-4k',
    name: '4K Ultra Image Upscaler',
    description: 'Upscale low-resolution graphics to crisp 4K ultra-HD clarity using AuraSR and Clarity.',
    category: 'Image Enhancement',
    keywords: ['upscale', '4k', 'hd', 'aurasr', 'clarity', 'super resolution'],
    tokenCost: 8,
  },
  {
    id: 'video-upscale',
    name: 'AI Video 4K Upscaler',
    description: 'Restore sharpness and upscale footage to 4K temporal clarity.',
    category: 'Video Enhancement',
    keywords: ['video upscale', '4k video', 'sharpen', 'enhance'],
    tokenCost: 18,
  },
  {
    id: 'slow-motion',
    name: 'AI Slow Motion Interpolation',
    description: 'Generate ultra-smooth high-FPS slow-motion frames from standard 24/30fps clips.',
    category: 'Video Enhancement',
    keywords: ['slow motion', 'fps', 'frame interpolation', 'speed ramp'],
    tokenCost: 12,
  },
  {
    id: 'noise-removal',
    name: 'AI Noise & Grain Removal',
    description: 'Remove low-light sensor noise and compression artifacts cleanly without losing detail.',
    category: 'Image Enhancement',
    keywords: ['denoise', 'cleanup', 'grain removal', 'restore'],
    tokenCost: 6,
  },
  {
    id: 'ai-gta-filter',
    name: 'GTA Artwork Filter',
    description: 'Stylize portraits and street scenes into iconic painted game cover art.',
    category: 'AI Filters & FX',
    keywords: ['gta', 'filter', 'game art', 'stylize'],
    tokenCost: 6,
  },
  {
    id: 'retro-vhs',
    name: 'Retro VHS & Analog FX',
    description: 'Add authentic VHS tape scanlines, chromatic aberration, and camcorder nostalgia.',
    category: 'AI Filters & FX',
    keywords: ['vhs', 'retro', '80s', '90s', 'analog', 'glitch'],
    tokenCost: 6,
  },

  // Website & Platform Pages
  {
    id: 'features-overview',
    name: 'All Features Overview',
    description: 'Browse the complete interactive catalog of every AI creative, editing, and automation tool in AlgoEdit.',
    category: 'Platform Page',
    keywords: ['all features', 'directory', 'catalog', 'tools overview'],
  },
  {
    id: 'ai-models',
    name: 'AI Models Hub & Engines',
    description: 'Compare FLUX, Kling, Veo, Runway, Midjourney, Recraft, and 40+ neural engines.',
    category: 'Platform Page',
    keywords: ['models', 'flux', 'veo', 'kling', 'runway', 'midjourney', 'recraft', 'sam-3'],
  },
  {
    id: 'pricing',
    name: 'Pricing, Plans & Credit Packs',
    description: 'View subscription tiers, 15 free sign-up credits, and one-time compute token packs.',
    category: 'Platform Page',
    keywords: ['pricing', 'plans', 'credits', 'tokens', 'upgrade', 'pro', 'subscription'],
  },
  {
    id: 'token-system',
    name: 'Token & Credit System Guide',
    description: 'Understand how AlgoEdit credits work across image, video, audio, and batch tools.',
    category: 'Platform Page',
    keywords: ['token system', 'credits', 'cost', 'billing'],
  },
  {
    id: 'public-showcase',
    name: 'Public Community Showcase',
    description: 'Explore curated AI films, posters, animations, and artworks created by the community.',
    category: 'Platform Page',
    keywords: ['showcase', 'gallery', 'community', 'examples', 'inspiration'],
  },
  {
    id: 'creator-leaderboard',
    name: 'Global Creator Leaderboard',
    description: 'See top creators, published presets, and trending community workflows.',
    category: 'Platform Page',
    keywords: ['leaderboard', 'rankings', 'top creators'],
  },
  {
    id: 'growth-dashboard',
    name: 'Creator Growth Analytics',
    description: 'Track generation velocity, credit usage, asset output, and creator tier milestones.',
    category: 'Platform Page',
    keywords: ['analytics', 'stats', 'growth', 'metrics'],
  },
  {
    id: 'possibilities',
    name: 'Creative Possibilities Explorer',
    description: 'Discover curated AI use-cases for filmmakers, marketers, educators, and designers.',
    category: 'Platform Page',
    keywords: ['possibilities', 'use cases', 'workflows'],
  },
  {
    id: 'ultra-fast-processing',
    name: 'Ultra-Fast Cloud Processing',
    description: 'Learn about AlgoEdit GPU routing, sub-second previews, and distributed rendering.',
    category: 'Platform Page',
    keywords: ['speed', 'gpu', 'fast', 'rendering', 'cloud'],
  },
  {
    id: 'why-choose-us',
    name: 'Why Choose AlgoEdit',
    description: 'See how AlgoEdit unifies 40+ neural models, non-linear timelines, and team cloud storage.',
    category: 'Platform Page',
    keywords: ['about', 'why choose us', 'comparison', 'benefits'],
  },
  {
    id: 'legal-center',
    name: 'Legal & Security Center',
    description: 'Review terms, privacy policy, digital license, copyright, and AI usage guidelines.',
    category: 'Platform Page',
    keywords: ['legal', 'privacy', 'terms', 'refund', 'copyright', 'security'],
  },
];

let cachedSearchCatalog: SearchableFeatureItem[] | null = null;

export function getFullFeatureSearchCatalog(): SearchableFeatureItem[] {
  if (cachedSearchCatalog) return cachedSearchCatalog;

  const byId = new Map<string, SearchableFeatureItem>();

  // 1. Index every entry from featuresData
  Object.values(featuresData).forEach((feat) => {
    if (!feat || !feat.id || !feat.name) return;
    const category = inferFeatureCategory(feat.id);
    const idTokens = feat.id.split('-').filter(Boolean);
    byId.set(feat.id, {
      id: feat.id,
      name: feat.name,
      description: feat.description || '',
      category,
      keywords: [feat.id, category.toLowerCase(), ...idTokens],
      tokenCost: feat.tokenCost,
      icon: feat.icon,
    });
  });

  // 2. Merge supplemental studio tools & platform pages (enrich keywords if ID exists)
  SUPPLEMENTAL_ITEMS.forEach((item) => {
    const existing = byId.get(item.id);
    if (existing) {
      existing.keywords = Array.from(new Set([...existing.keywords, ...item.keywords]));
      if (!existing.description && item.description) {
        existing.description = item.description;
      }
    } else {
      byId.set(item.id, item);
    }
  });

  cachedSearchCatalog = Array.from(byId.values());
  return cachedSearchCatalog;
}

const FEATURED_QUICK_IDS: (FeaturePageId | Page)[] = [
  'ai-image-generator',
  'ai-video-generator',
  'cinema-director',
  'blueprint-studio',
  'algo-assistant',
  'section-ai-animator',
  'section-timeline-editor',
  'section-color-finishing',
  'section-ai-audio-studio',
  'section-brand-batch',
  'background-remover',
  'image-upscaler',
];

export function getFeaturedQuickResults(): SearchableFeatureItem[] {
  const catalog = getFullFeatureSearchCatalog();
  const byId = new Map(catalog.map((item) => [item.id, item]));
  return FEATURED_QUICK_IDS.map((id) => byId.get(id)).filter(
    (item): item is SearchableFeatureItem => Boolean(item)
  );
}

export function searchWebsiteFeatures(
  rawQuery: string,
  maxResults: number = 14
): SearchableFeatureItem[] {
  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) {
    return getFeaturedQuickResults().slice(0, maxResults);
  }

  const catalog = getFullFeatureSearchCatalog();
  const queryTerms = normalized.split(/\s+/).filter(Boolean);

  const scored: { item: SearchableFeatureItem; score: number }[] = [];

  for (const item of catalog) {
    const nameLower = item.name.toLowerCase();
    const catLower = item.category.toLowerCase();
    const descLower = item.description.toLowerCase();
    const kwJoined = item.keywords.join(' ').toLowerCase();
    const fullBlob = `${nameLower} ${catLower} ${kwJoined} ${descLower}`;

    let score = 0;

    if (nameLower === normalized) {
      score += 140;
    } else if (nameLower.startsWith(normalized)) {
      score += 105;
    } else if (new RegExp(`\\b${normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(nameLower)) {
      score += 90;
    } else if (nameLower.includes(normalized)) {
      score += 75;
    }

    if (catLower.includes(normalized)) {
      score += 45;
    }

    if (kwJoined.includes(normalized)) {
      score += 50;
    }

    if (descLower.includes(normalized)) {
      score += 30;
    }

    if (queryTerms.length > 1) {
      const allTermsPresent = queryTerms.every((term) => fullBlob.includes(term));
      if (allTermsPresent) {
        score += 60;
        const nameTermHits = queryTerms.filter((term) => nameLower.includes(term)).length;
        score += nameTermHits * 15;
      }
    }

    // Prioritize dedicated feature tools/sections slightly over generic workspace items on tie
    if (score > 0) {
      if (String(item.id).startsWith('section-')) score += 6;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  return scored.slice(0, maxResults).map((entry) => entry.item);
}
