import type { FeaturePageId } from '../types';

export interface AlgoToolGuide {
  id: FeaturePageId | string;
  name: string;
  category: string;
  locationInSite: string;
  creditCostLabel: string;
  numericCredits: number;
  summary: string;
  controlsInside: string[];
  creditSavingTip: string;
  bestFor: string[];
  keywords: string[];
}

export const ALGOEDIT_TOOL_CATALOG: AlgoToolGuide[] = [
  {
    id: 'cinema-director',
    name: 'Cinema & Enterprise Movie Studio',
    category: 'Flagship Video & Film',
    locationInSite: 'Sidebar top -> Cinema Movie Studio (PRO) or Top Navigation -> AI Creation -> Cinema Movie Studio',
    creditCostLabel: '15 Credits (480p Draft) · 75–180 Credits (Full Master) · 12–15 Credits (Repairs/Extend)',
    numericCredits: 75,
    summary:
      'Complete multi-scene film & commercial production cockpit with Auto Smart Router (Fal.ai cascade), Custom Pixel Frame Sizes, Reference-to-Video identity locks (@tags), camera rig presets, audio dubbing, and zero-loss credit settlement.',
    controlsInside: [
      'Top Header: Inline Project Title, Save to Vault, Credit Balance, + Add Credits.',
      'Tab 1 (Script & Story): Quick Starter Presets dropdown, Production Category selector, Generation Mode (Text-to-Video, Image-to-Video, Reference-to-Video, Motion Transfer), Cinema Engine Model (defaults to Auto Smart Router), Frame Size Selector (2.39:1 Anamorphic, 16:9 4K/HD, 9:16 Vertical, 1:1 Square, 4:3 Academy, or Custom Width x Height px), Film Title & Studio Name, Director’s Brief with @Subject autocomplete.',
      'Tab 2 (Visual Refs): Multi-Asset Reference Locker supporting up to 30 images & 10 videos with @tags (@Character1, @LocationA, @Outfit2), Motion & Choreography video transfer upload, First-Frame & End-Frame keyframe anchors, plus reusable Character Consistency Profiles.',
      'Tab 3 (Camera & Audio): Camera Rig Movement (Pan, Tilt, Dolly Zoom, Crane, Orbit, FPV Drone) + speed slider, Lens Focal presets (24mm Wide, 35mm Cinema, 50mm Normal, 85mm Portrait), Color LUT Mood (Golden Hour, Cyberpunk Neon, Film Noir, Teal & Orange, Kodak 2383), Voiceover/SFX synth toggles.',
      'Monitor & Repair Toolbar: 480p Fast Draft Preview (15 credits) before committing to 4K master, +5s Extend Scene (15 credits), Local Inpaint Repair Fix (12 credits), Credits only settle after successful clip output.',
    ],
    creditSavingTip:
      'Always keep "Auto Smart Router" selected so the backend matches the lowest-loss Fal.ai model to your inputs and fails over automatically on errors. Run a 15-credit 480p Draft first before spending 75–180 credits on 4K Final Master.',
    bestFor: ['movie', 'film', 'commercial', 'trailer', 'character consistency', '4k video', 'frame size', 'fal ai'],
    keywords: [
      'cinema', 'movie', 'film', 'director', 'frame size', 'aspect ratio', 'custom size', 'resolution',
      'auto router', 'fal', 'veo', 'sora', 'kling', 'seedance', 'minimax', 'wan', 'flux',
      'reference', 'character lock', 'wardrobe', 'motion transfer', 'keyframe', 'draft', '480p', '4k',
      'camera', 'lut', 'extend', 'inpaint', 'commercial', 'corporate film',
    ],
  },
  {
    id: 'blueprint-studio',
    name: 'Blueprint CAD Studio',
    category: 'Architecture & Engineering',
    locationInSite: 'Sidebar top -> Blueprint CAD Studio (NEW) or Home Banner -> Open Blueprint Studio',
    creditCostLabel: '8 Credits per uploaded image sheet',
    numericCredits: 8,
    summary:
      'Multi-page image-to-blueprint converter. Upload 1 image or 20+ photos/floorplans/sketches at once—every uploaded image becomes a matching CAD blueprint page with AI Vision structural callouts, dimensions, engineering notes, Sobel linework, and multi-page PDF export.',
    controlsInside: [
      'Batch Image Uploader: Drop 1 or unlimited images (PNG/JPG/WebP). 1 uploaded image = 1 dedicated numbered sheet.',
      '5 Engineering Disciplines: Architectural Plan & Elevation (A-01), Structural Framing & Load (S-01), MEP / Systems Schematic (M-01), Industrial / Product CAD (P-01), Site & Civil Layout (C-01).',
      '4 CAD Visual Themes: Classic Cyanotype Blue, Midnight CAD, Technical White, Obsidian Schematic.',
      'Per-Page Customization: Custom instructions per sheet, interactive callout pins, editable sheet title/firm name, zoom/compare original vs CAD sheet.',
      'Export Options: Download individual sheet PNG or compile all pages into a formatted multi-page PDF Blueprint Book.',
    ],
    creditSavingTip:
      'Choose the exact Discipline and add concise Custom Notes per sheet before clicking Generate Batch so each 8-credit pass nails the right engineering callouts on the first try.',
    bestFor: ['blueprint', 'cad', 'floorplan', 'architecture', 'structural', 'engineering drawing', 'multi-page pdf'],
    keywords: [
      'blueprint', 'cad', 'architect', 'architectural', 'floorplan', 'floor plan', 'structural', 'mep',
      'schematic', 'cyanotype', 'pdf book', 'drawing', 'site plan', 'industrial cad', 'elevation',
    ],
  },
  {
    id: 'algo-assistant',
    name: 'Algo Assistant',
    category: 'Site Guide & General AI',
    locationInSite: 'Sidebar under Blueprint CAD Studio -> Algo Assistant (plus Persistent Floating Companion)',
    creditCostLabel: 'Free / Zero Credit Drain (Powered by Gemini Flash-Lite)',
    numericCredits: 0,
    summary:
      'Your built-in AlgoEdit site expert, credit-efficiency coach, prompt architect, and general-purpose AI assistant. Runs on a minimum-cost high-output model with persistent resumable chat history and an optional floating companion that travels across every page.',
    controlsInside: [
      'Travel With Me Button: Toggle the floating assistant widget ON or OFF across all pages.',
      'Mode Switcher: Auto Smart Guide (site help + general), Prompt Architect (crafts ready-to-paste prompts + one-click launch), General Assistant (coding, writing, brainstorming, math, research).',
      'Conversation History Rail: Every thread is automatically saved and can be renamed, searched, deleted, or continued anytime.',
      'One-Click Studio Handoff: Recommended tool cards let you jump straight to the right AlgoEdit tool with your drafted prompt pre-loaded.',
    ],
    creditSavingTip:
      'Ask Algo Assistant to optimize your prompt and confirm the cheapest matching tool BEFORE running paid GPU renders.',
    bestFor: ['help', 'guide', 'chatbot', 'chat', 'prompt', 'which tool', 'how to use', 'general ai'],
    keywords: ['assistant', 'chatbot', 'help', 'guide', 'how to', 'explain', 'history', 'save credits'],
  },
  {
    id: 'image-generator',
    name: 'AI Image Generator (Synthesize)',
    category: 'AI Creator Suite',
    locationInSite: 'Header -> AI Creation -> Pro Imaging AI, or Studio Tabs -> Synthesize, or Home Magic Console',
    creditCostLabel: '6 Credits per generation',
    numericCredits: 6,
    summary:
      'Fast high-fidelity text-to-image synthesis for illustrations, photorealism, marketing visuals, concept art, and thumbnails with aspect ratio presets (1:1, 16:9, 9:16, 4:3, 3:4).',
    controlsInside: [
      'Prompt bar + Prompt Enhancer toggle (auto-enriches lighting, composition & lens details).',
      'Aspect Ratio selector (1:1 Square, 16:9 Widescreen, 9:16 Vertical, 4:3, 3:4).',
      'Style & Model tier selectors + Download / Send to Refine / Send to Video handoff.',
    ],
    creditSavingTip:
      'Draft your prompt with Algo Assistant or Prompt Builder (2 credits) first, or test layout rapidly before sending to 4K Upscaler (6 credits).',
    bestFor: ['image generation', 'poster art', 'concept art', 'illustration', 'thumbnail base'],
    keywords: ['image', 'photo', 'picture', 'generate image', 'text to image', 'flux', 'synthesize', 'thumbnail'],
  },
  {
    id: 'video-generator',
    name: 'AI Video Generator',
    category: 'AI Creator Suite',
    locationInSite: 'Header -> AI Creation -> Cinematic Motion, or Home Magic Console (AI Video Engine)',
    creditCostLabel: '27 Credits per standard clip',
    numericCredits: 27,
    summary:
      'Single-clip text-to-video and image-to-video generator for quick social clips, motion shots, and animated B-roll without needing the full multi-scene Cinema Movie Studio.',
    controlsInside: [
      'Duration toggle (5s / 10s), Resolution (480p / 720p / 1080p), Aspect Ratio.',
      'Optional Source Image upload for Image-to-Video animation.',
    ],
    creditSavingTip:
      'For single 5s B-roll clips, Video Generator (27 credits) is much cheaper than Cinema Studio Corporate/Feature reels (120–180 credits). Use Cinema Studio only when you need multi-scene continuity or @character locks.',
    bestFor: ['short clip', 'b-roll', 'single video', 'animate photo'],
    keywords: ['video', 'clip', 'animate', 'text to video', 'image to video', 'short video', 'b-roll'],
  },
  {
    id: 'image-editor',
    name: 'AI Image Editor (Refine) & Unified Canvas',
    category: 'AI Editing & Design',
    locationInSite: 'Header -> AI Editing -> BG Removal / AI Inpainting, or Studio Tabs -> Refine / Unified Canvas',
    creditCostLabel: '4–18 Credits (BG Removal 4, Magic Eraser 5, Image Upscale 6, Unified Canvas 18)',
    numericCredits: 4,
    summary:
      'Precision image repair suite: Background Remover (BiRefNet), Magic Eraser watermark/object cleanup, SAM-3 Object Replace, Face Restore, 2K/4K Super-Resolution Upscaler, Photo Restoration, and Colorization.',
    controlsInside: [
      'Upload source image -> Choose sub-tool (Background Remover, Magic Eraser, Object Replace, Upscale, Restore, Enhance).',
      'Interactive brush mask or text prompt instruction.',
      'Before/After split slider comparison + transparent PNG export.',
    ],
    creditSavingTip:
      'Don’t regenerate an entire scene (6–27 credits) if only one object is wrong—use Magic Eraser (5 credits) or Object Replace (8 credits) to fix just that region.',
    bestFor: ['remove background', 'erase object', 'watermark', 'upscale', 'restore old photo', 'inpaint'],
    keywords: ['edit image', 'background', 'remove bg', 'eraser', 'watermark', 'upscale', 'restore', 'inpaint', 'refine', 'face restore'],
  },
  {
    id: 'writing-assistant',
    name: 'Compose Writing & Script Assistant',
    category: 'Business & Productivity',
    locationInSite: 'Header -> Business -> Research AI / Content Factory, or Studio Tabs -> Compose',
    creditCostLabel: '2–6 Credits (Rephrase 2, Optimize 3, Full Writing Task 6)',
    numericCredits: 6,
    summary:
      'Structured copywriting, tone adaptation, linguistic sentiment/readability scoring, multi-language translation, and script rewriting for videos, websites, emails, and academics.',
    controlsInside: [
      'Tone, Audience, Intent & Creativity Level selectors (Low / Balanced / High).',
      'Sensitivity Mode toggle & Target Language selector.',
      'Readability score + inline grammar/redundancy/tone suggestions.',
    ],
    creditSavingTip:
      'You can brainstorm outlines for free right inside Algo Assistant first, then run Compose only when you need multi-variant tone adaptation & scoring.',
    bestFor: ['copywriting', 'translation', 'script', 'article', 'essay', 'tone adaptation'],
    keywords: ['write', 'writing', 'copy', 'essay', 'script', 'translate', 'rephrase', 'compose', 'blog'],
  },
  {
    id: 'automation-studio',
    name: 'Automation Studio, Shorts & Pipelines',
    category: 'Automation & Workflow',
    locationInSite: 'Sidebar -> Intelligent AI Pipelines / Workflow Presets, or Studio Tabs -> Pro Studio / Automate',
    creditCostLabel: '4–25 Credits (Batch 4/file, Shorts 17, Soundscaping 20, Pipeline Engine 25)',
    numericCredits: 17,
    summary:
      'Automates repetitive editing: Auto Shorts Maker, Auto Captions, Filler/Silence Removal, Smart Aspect Ratio Reframe (16:9 to 9:16), Batch Image/Video Processing, Video Soundscaping, and Reusable Node Workflow Presets.',
    controlsInside: [
      'Workflow Presets: Save reusable multi-step chains (e.g., Remove BG -> Shadow Stage -> Upscale).',
      'Video Automation: Silence cut, speaker tracking 9:16 reframe, kinetic captions, AI Foley audio.',
      'Batch Processor: Apply one operation across folders consistently.',
    ],
    creditSavingTip:
      'If you repeat the same 3 edits for e-commerce or social clips, save a Workflow Preset instead of manually running isolated tools.',
    bestFor: ['shorts', 'tiktok', 'reels', 'captions', 'batch', 'workflow', 'automation', 'reframe'],
    keywords: ['shorts', 'tiktok', 'reels', 'caption', 'batch', 'automate', 'workflow', 'preset', 'reframe', 'soundscape'],
  },
  {
    id: 'product-customizer',
    name: 'E-Commerce Product Studio, Try-On & Branding',
    category: 'E-Commerce & Brand',
    locationInSite: 'Sidebar -> Advanced E-Commerce & Motion, or Vector Brand Kit / Poster Forge',
    creditCostLabel: '8–25 Credits (Logo 8, White BG 14, Pro Headshot 16, Brand Kit 20, Virtual Try-On 22, Multi-Angle Product 25)',
    numericCredits: 16,
    summary:
      'Purpose-built commercial tools: White-Background Automator (#FFFFFF + shadow), Multi-Angle 6-View Product Staging, Virtual Apparel Try-On, Pro Executive Headshots, Vector Brand Kit (SVG logos/typography), and Multilingual Poster/Image Translator.',
    controlsInside: [
      'E-Commerce White BG: Auto-center, 85% margin compliance, soft contact shadow.',
      'Product Customizer: 6 camera angles + consistent studio lighting.',
      'Vector Brand Kit: Scalable SVG icons/logos via Recraft v4 + typography pairings.',
      'Virtual Try-On: Upload garment + model photo preserving fabric folds and pose.',
    ],
    creditSavingTip:
      'Use E-Commerce White BG (14 credits) for catalog cleanliness instead of Multi-Angle Customizer (25 credits) when you only need a clean marketplace hero shot.',
    bestFor: ['ecommerce', 'amazon', 'shopify', 'product photo', 'logo', 'headshot', 'try on', 'poster'],
    keywords: ['product', 'ecommerce', 'white background', 'headshot', 'logo', 'brand', 'svg', 'try on', 'apparel', 'poster', 'translator'],
  },
  {
    id: 'sketch-to-video',
    name: 'Sketch-to-Image, Sketch-to-Video & Interior Design',
    category: 'Concept & Spatial Design',
    locationInSite: 'Sidebar -> Intelligent AI Pipelines / Everyday Essentials -> Sketch / Interior / Project Canvases',
    creditCostLabel: '10–35 Credits (Sketch to Image 10, Interior Redesign 12, Project Canvases Free)',
    numericCredits: 12,
    summary:
      'Turn rough drawings into photorealistic renders or commercial videos, redesign empty rooms with shoppable decor detection, create spatial multi-layer artboards in Project Canvases, or map 2D images to 16-bit depth/3D assets.',
    controlsInside: [
      'Interior Designer: Upload room photo -> Pick aesthetic -> Object detection + iterative conversational refinement.',
      'Sketch-to-Video / Sketch-to-Image: ControlNet linework guidance preserving hand-drawn proportions.',
      'Project Canvases: Free multi-layer artboard manager with DPI/color profiles and revision snapshots.',
    ],
    creditSavingTip:
      'Need technical engineering blueprints from photos or floorplans? Use Blueprint CAD Studio (8 credits/sheet) instead of Sketch-to-Image.',
    bestFor: ['sketch', 'interior design', 'room', 'canvas', '3d', 'depth map'],
    keywords: ['sketch', 'interior', 'room', 'decor', 'canvas', '3d', 'depth', 'wallpaper'],
  },
  {
    id: 'ai-tutor',
    name: 'AI Education Suite (Tutor, Diagrams, Quizzes)',
    category: 'Education & Learning',
    locationInSite: 'Sidebar -> AI Education Suite',
    creditCostLabel: '5–20 Credits (Homework 5, Tutor 10, Quiz 10, Diagram 15, Visual Learning 20)',
    numericCredits: 10,
    summary:
      'Step-by-step tutoring, structured homework walkthroughs, schematic diagram generation, automated quiz/exam creation, and visual explainer videos.',
    controlsInside: [
      'Subject & grade/difficulty selectors.',
      'Interactive Q&A, diagram builder, and exportable quiz sets.',
    ],
    creditSavingTip:
      'For quick explanations, homework doubts, study summaries, or coding questions, you can ask Algo Assistant directly here at ZERO credit cost!',
    bestFor: ['study', 'tutor', 'homework', 'diagram', 'quiz', 'exam'],
    keywords: ['tutor', 'homework', 'quiz', 'exam', 'diagram', 'education', 'learn', 'study'],
  },
  {
    id: 'pricing',
    name: 'Credits, Plans & Enterprise Custom Deals',
    category: 'Billing & Account',
    locationInSite: 'Header -> Pricing / + Add Credits button, or Sidebar -> Studio Credits & Invoicing',
    creditCostLabel: 'Starter 500 ($13.00) · Creator 3,000 ($65.00) · Studio 9,000 ($170.00) · Business Custom',
    numericCredits: 0,
    summary:
      'Transparent slider-based credit packs in USD ($) & INR (₹) plus custom Enterprise/Business agreements.',
    controlsInside: [
      'Starter 500 (Pro): Smooth slider from 500 to 1,000 credits (+100 step) at $0.026000/credit ($13.00 base).',
      'Creator 3,000: Smooth slider from 3,000 to 6,000 credits (+500 step) at $0.021667/credit ($65.00 base).',
      'Studio 9,000: Smooth slider from 9,000 to 12,000 credits (+500 step) at $0.018889/credit ($170.00 base).',
      'Contact AlgoEdit for Business Entities: Custom pricing & token deals negotiated directly via algoeditofficial@gmail.com or the in-page inquiry form.',
    ],
    creditSavingTip:
      'Studio 9,000 drops the per-credit rate to $0.018889 (~27% cheaper per credit than Starter 500). And use Algo Assistant free of charge to plan prompts before rendering!',
    bestFor: ['pricing', 'credits', 'buy tokens', 'business deal', 'enterprise', 'refund', 'email'],
    keywords: ['price', 'pricing', 'cost', 'credit', 'credits', 'token', 'tokens', 'buy', 'plan', 'pro', 'creator', 'business', 'enterprise', 'email', 'contact', 'inr', 'usd', 'dollar'],
  },
];

export function findRelevantTools(query: string, currentContext?: string): AlgoToolGuide[] {
  const haystack = `${query || ''} ${currentContext || ''}`.toLowerCase();
  const scored = ALGOEDIT_TOOL_CATALOG.map((tool) => {
    let score = 0;
    for (const kw of tool.keywords) {
      if (haystack.includes(kw)) score += 3;
    }
    if (currentContext && tool.id === currentContext) {
      score += 4;
    }
    if (haystack.includes(tool.name.toLowerCase())) {
      score += 5;
    }
    return { tool, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return [ALGOEDIT_TOOL_CATALOG[0], ALGOEDIT_TOOL_CATALOG[1], ALGOEDIT_TOOL_CATALOG[3]];
  }
  return scored.slice(0, 3).map((s) => s.tool);
}

export function buildCompactPlatformKnowledgePrompt(query: string, currentContext?: string): string {
  const catalogSummary = ALGOEDIT_TOOL_CATALOG.map(
    (t) =>
      `- [${t.id}] ${t.name} (${t.creditCostLabel}) | Where: ${t.locationInSite} | Purpose: ${t.summary} | Tip: ${t.creditSavingTip}`
  ).join('\n');

  const topMatches = findRelevantTools(query, currentContext)
    .map(
      (t) =>
        `DETAILED SPEC FOR [${t.id}] ${t.name}:\n` +
        `  Where: ${t.locationInSite}\n` +
        `  Cost: ${t.creditCostLabel}\n` +
        `  Inner Controls & Tabs:\n    • ${t.controlsInside.join('\n    • ')}\n` +
        `  Credit-Saving Strategy: ${t.creditSavingTip}`
    )
    .join('\n\n');

  return `PLATFORM DIRECTORY & CREDIT TABLE (AlgoEdit AI Studio):
${catalogSummary}

DEEP DETAILS MOST RELEVANT TO USER'S CURRENT QUERY / SCREEN (${currentContext || 'general'}):
${topMatches}

IMPORTANT CREDIT & SUPPORT FACTS:
- Always refer to user currency as "Credits" (never expose internal variable names like "tokens" unless clarifying user question).
- Algo Assistant itself costs 0 credits so users never waste credits planning or chatting.
- Business / Enterprise deals are negotiated directly via Contact AlgoEdit for Business Entities -> algoeditofficial@gmail.com.
- Floating Assistant button can be dismissed anytime via the Remove (×) button on the floating widget, and re-enabled anytime under Sidebar -> Blueprint CAD Studio -> Algo Assistant via the "Travel With Me" button.`;
}
