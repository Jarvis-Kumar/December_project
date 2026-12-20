import { FeaturePageId, Asset, User } from '../types';

export interface AIModelSpec {
  id: string;
  name: string;
  provider: 'fal' | 'openai' | 'google' | 'bria' | 'black-forest-labs' | 'recraft' | 'minimax' | 'alibaba';
  isDefault?: boolean;
}

export interface AdvancedFeatureSpec {
  id: string;
  number: number;
  category: '1. Object Removal, Inpainting & Canvas Editing' 
    | '2. Image Generation & Creative Studios' 
    | '3. Image Enhancement, Colorization & Restoration' 
    | '4. Video Editing & Motion Generation' 
    | '5. Automated Poster & Marketing Content Studio'
    | 'Futuristic AI Editing & Creation Engine'
    | 'Everyday Image Utilities & Creative Filters'
    | 'Everyday Video Editing Essentials'
    | 'Creative E-Commerce & Product Studios'
    | 'Next-Gen Marketing & Extended Motion';
  name: string;
  tagline: string;
  description: string;
  mediaType: 'image' | 'video';
  models: AIModelSpec[];
  supportsUpload: boolean;
  requiresMask?: boolean;
  requiresReferenceImage?: boolean;
  defaultPrompt: string;
  presetPrompts: string[];
  tokenCost: number;
  badge: string;
}

export const ADVANCED_AI_FEATURES: AdvancedFeatureSpec[] = [
  // --- SECTION 1: OBJECT REMOVAL, INPAINTING & CANVAS EDITING ---
  {
    id: 'object-removal-eraser',
    number: 1,
    category: '1. Object Removal, Inpainting & Canvas Editing',
    name: 'Object Removal & Magic Eraser',
    tagline: 'Cleanly delete unwanted people, distractions, text, and watermarks',
    description: 'Deletes selected unwanted objects, photobombers, wires, and text overlays with seamless texture and background regeneration.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/image-editing/object-removal', name: 'Fal Object Removal v2', provider: 'fal', isDefault: true },
      { id: 'openai/gpt-image-2.5/sunburst/edit', name: 'OpenAI GPT Image 2.5 Sunburst Edit', provider: 'openai' },
      { id: 'fal-ai/lama', name: 'Fast LaMa Inpainter (Fallback)', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresMask: true,
    defaultPrompt: 'Erase unwanted object cleanly, reconstructing ambient lighting and matching background texture.',
    presetPrompts: [
      'Remove background tourists and distracting pedestrians',
      'Erase watermarks, logos, and timestamp text stamps',
      'Remove electrical power lines, wires, and poles from the sky',
      'Eliminate reflections, lens glare, and surface spots'
    ],
    tokenCost: 6,
    badge: 'Popular'
  },
  {
    id: 'interactive-object-selection',
    number: 2,
    category: '1. Object Removal, Inpainting & Canvas Editing',
    name: 'Interactive Object Selection',
    tagline: 'Zero-shot precision object segmentation with SAM-3',
    description: 'Neural zero-shot boundary isolation for instantly detecting subjects, clothing, foreground items, or vehicles with single clicks or prompt boxes.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/sam-3/image', name: 'SAM-3 Image Segmenter (Fal.ai)', provider: 'fal', isDefault: true },
      { id: 'fal-ai/video-segmentation', name: 'SAM-2 Video & Multi-Layer Segmenter', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresMask: false,
    defaultPrompt: 'Isolate main foreground subject and produce clean transparent alpha segmentation map.',
    presetPrompts: [
      'Segment main character clothing and accessories',
      'Select individual product on table setup',
      'Isolate vehicle silhouette from traffic scene',
      'Segment hair and fine edges with sub-pixel precision'
    ],
    tokenCost: 5,
    badge: 'Precision'
  },
  {
    id: 'object-replacement-modification',
    number: 3,
    category: '1. Object Removal, Inpainting & Canvas Editing',
    name: 'Object Replacement & Modification',
    tagline: 'Selectively repaint or swap items inside existing photos',
    description: 'Transform specific regions of an image by substituting subjects (e.g. changing an actor’s clothing, replacing a vehicle, or modifying room furniture).',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/flux-3/edit-image', name: 'Flux-3 Edit Image', provider: 'fal', isDefault: true },
      { id: 'google/nano-banana-2.1/edit', name: 'Google Nano-Banana 2.1 Edit', provider: 'google' },
      { id: 'fal-ai/qwen/image-edit', name: 'Qwen Image Edit Studio', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresMask: true,
    defaultPrompt: 'Replace the masked jacket with a luxury black leather motorcycle jacket with silver zippers, keeping the natural posture.',
    presetPrompts: [
      'Replace sneakers with futuristic neon high-top athletic shoes',
      'Change daytime window lighting to moody golden hour sunset',
      'Swap car model to an electric matte-gray cyber-coupe',
      'Replace dining chair with a modern Scandinavian wood design'
    ],
    tokenCost: 8,
    badge: 'Creative'
  },
  {
    id: 'inpainting-mask-fill',
    number: 4,
    category: '1. Object Removal, Inpainting & Canvas Editing',
    name: 'Inpainting & Mask Fill',
    tagline: 'Context-aware neural brush filling with Flux Pro Fill',
    description: 'Paint any brush stroke over damaged or blank areas and let Flux Pro Fill blend new photo-matched scenery that matches grain and lighting.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/flux-pro/v1/fill', name: 'Flux Pro v1 Fill', provider: 'fal', isDefault: true },
      { id: 'fal-ai/flux/fill', name: 'Flux Dev Fill', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresMask: true,
    defaultPrompt: 'Fill the masked area with natural lush green tropical monstera foliage and soft directional sunbeams.',
    presetPrompts: [
      'Fill missing floor tiles with polished white Carrara marble',
      'Synthesize volumetric steam rising from the masked cup',
      'Fill open sky with dramatic crimson twilight nebula clouds',
      'Add subtle cinematic lens flare and ambient dust particles'
    ],
    tokenCost: 10,
    badge: 'Pro Grade'
  },
  {
    id: 'background-removal-birefnet',
    number: 5,
    category: '1. Object Removal, Inpainting & Canvas Editing',
    name: 'Background Removal & Alpha Matting',
    tagline: 'Sub-pixel foreground extraction with BiRefNet v2',
    description: 'Separates human subjects, products, and complex silhouettes from any background with transparent PNG export and hairline precision.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/birefnet/v2', name: 'BiRefNet v2 Ultra Matte', provider: 'fal', isDefault: true },
      { id: 'fal-ai/bg-remover', name: 'Fal Fast Alpha Matting', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresMask: false,
    defaultPrompt: 'Extract subject with alpha transparency, preserving soft hair edges and fine translucent materials.',
    presetPrompts: [
      'Extract person for studio profile card with crisp transparent backing',
      'Cut out e-commerce sneaker for clean white marketplace catalog',
      'Isolate animal subject capturing wispy fur and whiskers cleanly',
      'Extract glass perfume bottle with natural refraction transparency'
    ],
    tokenCost: 4,
    badge: 'Fast'
  },
  {
    id: 'canvas-outpainting-expansion',
    number: 6,
    category: '1. Object Removal, Inpainting & Canvas Editing',
    name: 'Canvas Outpainting & Expansion',
    tagline: 'Extend the camera view beyond the original boundaries',
    description: 'Extends aspect ratios from 1:1 square to 16:9 cinematic widescreen or 9:16 mobile story formats without cropping or stretching pixels.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/image-extender', name: 'Fal Image Extender Pro', provider: 'fal', isDefault: true },
      { id: 'fal-ai/flux/fill', name: 'Flux Fill Canvas Extender', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresMask: false,
    defaultPrompt: 'Outpaint and extend the horizon, adding wide panoramic canyon cliffs and sweeping desert terrain matching original light.',
    presetPrompts: [
      'Extend square portrait to horizontal 16:9 cinematic desktop wallpaper',
      'Expand landscape shot into 9:16 vertical smartphone reel backplate',
      'Zoom out camera view 1.5x showing the complete surrounding room',
      'Extend sky upward with starry celestial night constellations'
    ],
    tokenCost: 8,
    badge: 'Widescreen'
  },

  // --- SECTION 2: IMAGE GENERATION & CREATIVE STUDIOS ---
  {
    id: 'text-to-image-flux-sunburst',
    number: 7,
    category: '2. Image Generation & Creative Studios',
    name: 'Text-to-Image Generation',
    tagline: 'Next-gen photorealism with Flux 1.1 Pro & GPT-Image 2.5',
    description: 'Flagship text-to-image neural synthesis delivering photorealistic skin pores, accurate typography, complex lighting, and deep color harmony.',
    mediaType: 'image',
    models: [
      { id: 'black-forest-labs/flux/1.1-pro', name: 'Black Forest Labs Flux 1.1 Pro', provider: 'black-forest-labs', isDefault: true },
      { id: 'openai/gpt-image-2.5/sunburst', name: 'OpenAI GPT-Image 2.5 Sunburst', provider: 'openai' },
      { id: 'google/nano-banana-2', name: 'Google Nano-Banana 2', provider: 'google' }
    ],
    supportsUpload: false,
    defaultPrompt: 'Cinematic photograph of a cybernetic visionary standing in a rain-slicked Tokyo boulevard, neon sign reflections, 85mm anamorphic f/1.4 lens, hyper-realistic detail.',
    presetPrompts: [
      'Editorial luxury fashion portrait on warm sand dunes, haute couture golden fabric fluttering in wind',
      'Architectural marvel villa suspended over a misty alpine lake, floor-to-ceiling glass, Scandinavian warm lights',
      'High-detail macro photograph of an iridescent dragonfly resting on morning dew-covered emerald leaf',
      'Minimalist Bauhaus exhibition poster with bold geometric circles and clean silver typography'
    ],
    tokenCost: 12,
    badge: 'Flagship'
  },
  {
    id: 'sketch-to-image-flux',
    number: 8,
    category: '2. Image Generation & Creative Studios',
    name: 'Sketch-to-Image Generation',
    tagline: 'Convert line drawings and wireframes into realistic imagery',
    description: 'Translates rough sketches, pencil drawings, and structural outlines into fully shaded, photorealistic photographic scenes.',
    mediaType: 'image',
    models: [
      { id: 'black-forest-labs/flux/1.1-pro/image-to-image', name: 'Flux 1.1 Pro Image-to-Image', provider: 'black-forest-labs', isDefault: true },
      { id: 'fal-ai/sketch-to-image', name: 'Fal Sketch-to-Image Neural Engine', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresMask: false,
    defaultPrompt: 'Transform this line sketch into an ultra-realistic automotive concept sports car with glossy obsidian finish and glowing LED headlights.',
    presetPrompts: [
      'Render sketch as a hyper-realistic futuristic cyberpunk city skyline',
      'Turn shoe line drawing into a studio product photo with textured knit fabric',
      'Convert floorplan sketch into a fully furnished 3D modern living room render',
      'Transform character sketch into a photorealistic cinematic movie hero'
    ],
    tokenCost: 10,
    badge: 'Designer'
  },
  {
    id: 'ai-face-swap',
    number: 9,
    category: '2. Image Generation & Creative Studios',
    name: 'AI Face Swap',
    tagline: 'Seamless identity blending with expression conservation',
    description: 'Swaps faces between source portrait and target image while preserving lighting, head angle, facial expressions, and skin tone transitions.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/face-swap', name: 'Fal AI Face Swap Pro', provider: 'fal', isDefault: true }
    ],
    supportsUpload: true,
    requiresReferenceImage: true,
    defaultPrompt: 'Swap identity face seamlessly into target editorial portrait, preserving ambient specular lighting and eye glints.',
    presetPrompts: [
      'Blend portrait face into a Renaissance oil painting nobleman outfit',
      'Swap face into a sci-fi astronaut suit on Mars surface',
      'Apply identity to high-fashion magazine cover shoot',
      'Switch talent face into a cinematic historical warrior armor'
    ],
    tokenCost: 10,
    badge: 'Realistic'
  },
  {
    id: 'ai-product-staging',
    number: 10,
    category: '2. Image Generation & Creative Studios',
    name: 'Multi-View Product Staging with Consistent Shadows',
    tagline: 'Multi-angle staging, consistent contact shadows, and lighting presets with Bria Fibo-2 & SAM-3',
    description: 'Generates front-view, 45-degree, and flat-lay product staging with photorealistic contact shadows, environmental lighting presets, and batch export.',
    mediaType: 'image',
    models: [
      { id: 'bria/fibo-2/edit', name: 'Bria Fibo-2 Edit Engine', provider: 'bria', isDefault: true },
      { id: 'fal-ai/flux/pro', name: 'Flux Commercial Stage Hub', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Stage this cosmetic serum bottle on a textured organic stone slab surrounded by soft water ripples and gentle botanical eucalyptus leaves.',
    presetPrompts: [
      'Stage luxury watch on dark brushed carbon fiber with focused spotlighting',
      'Place beverage can on chilled crushed ice with refreshing condensation drops',
      'Position sneakers on a clean urban concrete podium with warm afternoon sun',
      'Stage perfume bottle on reflective black marble with soft golden bokeh'
    ],
    tokenCost: 12,
    badge: 'E-Commerce'
  },
  {
    id: 'vector-typography-studio',
    number: 11,
    category: '2. Image Generation & Creative Studios',
    name: 'Vector & Typography Studio',
    tagline: 'Crisp vector branding and typographic posters with Recraft v4',
    description: 'Generates clean SVG vectors, icon sets, brand emblems, and legible typography inside aesthetic graphic design layouts.',
    mediaType: 'image',
    models: [
      { id: 'recraft/v4-pro', name: 'Recraft v4 Pro Vector Studio', provider: 'recraft', isDefault: true },
      { id: 'recraft/v3', name: 'Recraft v3 Design Engine', provider: 'recraft' },
      { id: 'fal-ai/ideogram/v2', name: 'Ideogram v2 Typographic Master', provider: 'fal' }
    ],
    supportsUpload: false,
    defaultPrompt: 'Clean minimalist vector logo icon of an abstract geometric phoenix, flat design, crisp paths, SVG styling, black background.',
    presetPrompts: [
      'Vintage typography badge with text "ALGOEDIT STUDIO 2026" with banner ribbons',
      'Sleek modern tech monogram emblem with intertwined silver metallic letterforms',
      'Cohesive 4-piece app icon set in flat vector aesthetic with pastel gradients',
      'Typographic coffee packaging label with clean serifs and botanical flourishes'
    ],
    tokenCost: 8,
    badge: 'Vector/SVG'
  },

  // --- SECTION 3: IMAGE ENHANCEMENT, COLORIZATION & RESTORATION ---
  {
    id: 'ai-image-upscaling',
    number: 12,
    category: '3. Image Enhancement, Colorization & Restoration',
    name: 'AI Image Upscaling',
    tagline: 'Ultra-clear 4K and 8K super-resolution upscaling',
    description: 'Reconstructs micro-details (skin pores, fabric weave, foliage) to produce razor-sharp 4K and 8K prints from low-res raster inputs.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/crystal-upscaler', name: 'Fal Crystal Upscaler (4K/8K)', provider: 'fal', isDefault: true },
      { id: 'fal-ai/aura-sr', name: 'Fal Aura-SR Real-Time Upscaler', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Upscale to ultra 4K resolution, restoring fine micro-textures, removing JPEG compression artifacts, and enhancing edge sharpness.',
    presetPrompts: [
      'Upscale low-resolution mobile photo to print-ready 4K clarity',
      'Restore micro-details in compressed web screenshot',
      'Sharpen blurry landscape and enhance foliage definition',
      'Denoise and reconstruct anime artwork lines with zero pixelation'
    ],
    tokenCost: 6,
    badge: '4K/8K'
  },
  {
    id: 'face-enhancement-restoration',
    number: 13,
    category: '3. Image Enhancement, Colorization & Restoration',
    name: 'Face Enhancement & Restoration',
    tagline: 'Rebuild blurry facial features and eye details',
    description: 'Identifies degraded, out-of-focus, or compressed faces and reconstructs natural skin textures, eye reflections, teeth, and hair strands.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/face-enhancement', name: 'Fal Face Enhancement Studio', provider: 'fal', isDefault: true },
      { id: 'fal-ai/gfpgan', name: 'GFPGAN Neural Face Reconstruction', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Enhance facial features, sharpen eye iris glints, restore natural skin texture, and eliminate blur.',
    presetPrompts: [
      'Sharpen out-of-focus group selfie photo',
      'Restore degraded avatar icon into high-resolution portrait',
      'Fix motion blur on dancing portrait subject',
      'Reconstruct realistic skin pores without over-smoothing plastic look'
    ],
    tokenCost: 7,
    badge: 'Portrait'
  },
  {
    id: 'vintage-photo-restoration',
    number: 14,
    category: '3. Image Enhancement, Colorization & Restoration',
    name: 'Vintage Photo Restoration',
    tagline: 'Heal torn, scratched, and faded historical photographs',
    description: 'Repairs physical paper creases, emulsion cracks, water stains, mold spots, and fading on antique family archives and film scans.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/image-restoration', name: 'Fal Image Restoration Engine', provider: 'fal', isDefault: true },
      { id: 'fal-ai/photo-restoration', name: 'Deep Photo De-Scratcher', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Restore antique photograph, repair all paper creases, eliminate scratch marks, remove dust spots, and balance contrast.',
    presetPrompts: [
      'Repair 1950s family heirloom photo with deep creases across faces',
      'Remove mold spots and water damage from antique sepia photograph',
      'Eliminate heavy film grain and dust specks on scanned 35mm negative',
      'Even out faded corners and restore deep photographic dynamic range'
    ],
    tokenCost: 8,
    badge: 'Archive'
  },
  {
    id: 'photo-colorization',
    number: 15,
    category: '3. Image Enhancement, Colorization & Restoration',
    name: 'Black & White Photo Colorization',
    tagline: 'Neural historical colorization for monochrome photography',
    description: 'Breathes lifelike, historically accurate color palettes into vintage black-and-white photos, matching era clothing dyes and skin undertones.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/photo-colorizer', name: 'Fal Photo Colorizer Studio', provider: 'fal', isDefault: true },
      { id: 'fal-ai/flux/pro', name: 'Flux Neural Colorizer Prompting', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Colorize this black and white photograph with natural warm skin tones, period-accurate clothing colors, and vibrant skies.',
    presetPrompts: [
      'Colorize historical 1940s street scene with warm brick buildings and vintage cars',
      'Colorize 1920s wedding portrait with subtle ivory dress and lifelike skin tones',
      'Breathe realistic emerald greens and blue skies into vintage outdoor landscape',
      'Add authentic Technicolor 1950s cinematic palette to monochrome film still'
    ],
    tokenCost: 8,
    badge: 'Colorize'
  },

  // --- SECTION 4: VIDEO EDITING & MOTION GENERATION ---
  {
    id: 'text-to-video-minimax',
    number: 16,
    category: '4. Video Editing & Motion Generation',
    name: 'Text-to-Video Generation',
    tagline: 'High-motion cinematic clips with MiniMax H3-Max',
    description: 'Generates fluid 1080p cinematic video sequences from descriptive text prompts with realistic physical motion, camera trajectories, and lighting.',
    mediaType: 'video',
    models: [
      { id: 'minimax/h3-max/text-to-video', name: 'MiniMax H3-Max Text-to-Video', provider: 'minimax', isDefault: true },
      { id: 'fal-ai/hunyuan-video', name: 'Hunyuan Cinematic Video AI', provider: 'fal' },
      { id: 'fal-ai/luma-dream-machine', name: 'Luma Dream Machine Engine', provider: 'fal' }
    ],
    supportsUpload: false,
    defaultPrompt: 'Cinematic drone shot soaring over mist-shrouded emerald fjord cliffs at dawn, golden sunrays piercing clouds, hyper-realistic 4K motion.',
    presetPrompts: [
      'Slow-motion tracking shot of a sleek sports car drifting through neon wet city streets at night',
      'FPV drone flight through an enchanting bioluminescent mushroom forest with glowing spore particles',
      'Astronaut stepping onto glowing crystal alien terrain, volumetric dust rising with low gravity',
      'Cinematic close-up of an eagle soaring through snow-capped mountain peaks with billowing clouds'
    ],
    tokenCost: 25,
    badge: 'Cinematic'
  },
  {
    id: 'image-to-video-kling',
    number: 17,
    category: '4. Video Editing & Motion Generation',
    name: 'Image-to-Video Generation',
    tagline: 'Animate still photographs into fluid video with Kling v4.0',
    description: 'Breathes dynamic camera movement, atmospheric particle flow, and character motion into any uploaded static photo or artwork.',
    mediaType: 'video',
    models: [
      { id: 'fal-ai/kling-video/v4.0/image-to-video', name: 'Kling Video v4.0 Image-to-Video', provider: 'fal', isDefault: true },
      { id: 'fal-ai/kling-video/v3', name: 'Kling Video v3 Studio', provider: 'fal' },
      { id: 'fal-ai/luma-dream-machine', name: 'Luma Dream Machine Animate', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Animate this still image with smooth forward dolly camera push, gentle hair flutter in the breeze, and flowing ambient atmospheric dust.',
    presetPrompts: [
      'Gentle cinematic camera orbit around subject with subtle blinking and breathing motion',
      'Animate water waves lapping against the shore and palm fronds swaying in coastal breeze',
      'Turn portrait into an emotive talking head with natural subtle micro-expressions',
      'Create 3D parallax zoom into background architecture while keeping subject sharp'
    ],
    tokenCost: 20,
    badge: 'Motion'
  },
  {
    id: 'video-element-editing-swapping',
    number: 18,
    category: '4. Video Editing & Motion Generation',
    name: 'Direct Temporal Video Element Swapping & Continuity',
    tagline: 'Track subjects across frames, replace objects, and modify clothing with Kling O3 Pro',
    description: 'Direct video-to-video neural element swapping: select moving objects, modify actor clothing and appearance, and preserve temporal continuity and backgrounds across frames.',
    mediaType: 'video',
    models: [
      { id: 'fal-ai/kling-video/o3/pro/video-to-video/edit', name: 'Kling Video O3 Pro Video-to-Video', provider: 'fal', isDefault: true },
      { id: 'minimax/h3-max/text-to-video', name: 'MiniMax H3-Max Video Engine (Alternative)', provider: 'minimax' },
      { id: 'fal-ai/video-style-transfer', name: 'Fal Video Style Transfer', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Transform daytime video background into a futuristic cyberpunk night cityscape with glowing purple holograms and rain puddles.',
    presetPrompts: [
      'Turn sunny park background into a magical winter snowfall wonderland',
      'Restyle clothing of the walking actor into futuristic cyber-armor outfit',
      'Convert live-action video into hand-drawn Studio Ghibli watercolor animation',
      'Swap modern street setting into a medieval cobblestone market village'
    ],
    tokenCost: 25,
    badge: 'Temporal VFX'
  },
  {
    id: 'character-consistency-wan',
    number: 19,
    category: '4. Video Editing & Motion Generation',
    name: 'Multi-Frame Identity Consistency for Animation',
    tagline: 'Lock actor identity and wardrobe across multi-scene animation with Wan 3.0 Prime',
    description: 'Maintains facial identity, clothing details, and character proportions across diverse camera angles, scenes, and actions using reference anchoring.',
    mediaType: 'video',
    models: [
      { id: 'alibaba/wan-3.0-prime/reference-to-video', name: 'Alibaba Wan 3.0 Prime Reference-to-Video', provider: 'alibaba', isDefault: true },
      { id: 'fal-ai/wan-video', name: 'Wan Video Character Synth', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresReferenceImage: true,
    defaultPrompt: 'Generate a continuous video scene featuring the reference character turning to look at camera, smiling, and walking toward sunset.',
    presetPrompts: [
      'Character running through busy futuristic terminal while looking behind them',
      'Character seated at a cafe drinking coffee, reading a book, and gazing out window',
      'Action scene with reference hero leaping across rooftop platforms at night',
      'Close-up emotional dialogue shot with consistent facial structure throughout'
    ],
    tokenCost: 25,
    badge: 'Actor Lock'
  },

  // --- SECTION 5: AUTOMATED POSTER & MARKETING CONTENT STUDIO ---
  {
    id: 'poster-marketing-graphic-generation',
    number: 20,
    category: '5. Automated Poster & Marketing Content Studio',
    name: 'AI Poster & Marketing Graphic Generation',
    tagline: 'Combine GPT-Image 2.5 copy layout with Recraft v4 Pro styling',
    description: 'Generates commercial marketing posters, event flyers, social ad banners, and e-commerce hero graphics with balanced typography and visual hierarchy.',
    mediaType: 'image',
    models: [
      { id: 'openai/gpt-image-2.5/sunburst', name: 'OpenAI GPT-Image 2.5 Sunburst (Layout & Copy)', provider: 'openai', isDefault: true },
      { id: 'recraft/v4-pro', name: 'Recraft v4 Pro (Vector Asset & Style)', provider: 'recraft' },
      { id: 'fal-ai/recraft-v3', name: 'Recraft v3 Design Engine (Fallback)', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Bold Swiss-style tech conference poster for "SYNTHESIS 2026", clean typography headline, minimalist metallic sphere, dark slate backdrop.',
    presetPrompts: [
      'Summer Electronic Music Festival promotional poster with vibrant neon wave typography and DJ silhouette',
      'Minimalist luxury perfume advertising campaign flyer with elegant serif layout and frosted bottle render',
      'Instagram Story flash sale announcement banner with bold discount badges and modern typography',
      'Coffee Roasters brand launch poster with warm artisanal earth tones and stylized logo emblem'
    ],
    tokenCost: 15,
    badge: 'Marketing'
  },
  {
    id: 'ai-style-transfer-flux-redux',
    number: 21,
    category: 'Futuristic AI Editing & Creation Engine',
    name: 'AI Style Transfer & Image Variations',
    tagline: 'Generate brand variations and mood board styles with FLUX.1 Redux',
    description: 'Generates creative image variations, mood board adaptations, and visual style transfers guided by reference images, brand palettes, and style anchors.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/flux/dev/redux', name: 'FLUX.1 Redux (Image Variations & Style)', provider: 'fal', isDefault: true },
      { id: 'fal-ai/flux-redux', name: 'FLUX.1 Redux Turbo', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresReferenceImage: true,
    defaultPrompt: 'Reimagine this scene with the visual style, lighting temperature, and aesthetic color grading of the reference mood board.',
    presetPrompts: [
      'Apply high-end luxury editorial fashion styling from reference image',
      'Generate 4 creative conceptual variations of this product design',
      'Transfer cyberpunk volumetric lighting and color palette to modern photo',
      'Harmonize image assets to match company brand style guidelines'
    ],
    tokenCost: 10,
    badge: 'FLUX Redux'
  },
  {
    id: 'ai-depth-guided-editing',
    number: 22,
    category: 'Futuristic AI Editing & Creation Engine',
    name: 'AI Depth-Guided Image Editing',
    tagline: 'Precision 3D spatial structure control with FLUX.1 Depth',
    description: 'Extracts depth maps and maintains exact 3D spatial geometry, perspective, and object volumes while completely reskinning materials and environments.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/flux/dev/depth', name: 'FLUX.1 Depth (Spatial Structure)', provider: 'fal', isDefault: true },
      { id: 'fal-ai/depth-anything-v2', name: 'Depth Anything v2 + FLUX Fill', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Maintain exact 3D depth and geometry of room, restyling architecture to brutalist concrete with floor-to-ceiling glass and dramatic shadows.',
    presetPrompts: [
      'Preserve architectural perspective while changing interior to modern Japandi',
      'Keep product shape and dimensions exactly intact while changing material to obsidian glass',
      'Maintain exact portrait pose and 3D depth while transforming subject into marble statue',
      'Restyle vehicle scene keeping camera distance, horizon, and angles 100% matched'
    ],
    tokenCost: 12,
    badge: 'Depth Map'
  },
  {
    id: 'ai-pose-structure-guided',
    number: 23,
    category: 'Futuristic AI Editing & Creation Engine',
    name: 'AI Pose & Structure-Guided Generation',
    tagline: 'ControlNet & IP-Adapter skeletal pose control for FLUX & SDXL',
    description: 'Guides character generation with specific skeletal poses (OpenPose), line wireframes, and layout references without distortion or anatomical errors.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/flux-controlnet', name: 'FLUX ControlNet Pose & Layout', provider: 'fal', isDefault: true },
      { id: 'fal-ai/controlnet-openpose', name: 'SDXL OpenPose + IP-Adapter', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresReferenceImage: true,
    defaultPrompt: 'Generate a photorealistic fashion model matching the exact skeletal pose from the reference image, wearing modern tailored minimalist suit.',
    presetPrompts: [
      'Lock athletic action pose from reference for sports footwear campaign',
      'Match dynamic martial arts jump pose with dramatic volumetric lighting',
      'Follow exact hand gesture and seated pose for executive corporate profile',
      'Preserve architectural layout guidelines and camera framing from reference wireframe'
    ],
    tokenCost: 10,
    badge: 'ControlNet'
  },
  {
    id: 'ai-product-mockup-generation',
    number: 24,
    category: 'Futuristic AI Editing & Creation Engine',
    name: 'AI Product Mockup Generation',
    tagline: 'Packaging, merchandise, and promotional mockups with FLUX.1 Pro',
    description: 'Generates photorealistic commercial packaging, bottle labels, apparel mockups, and promotional merchandise with accurate textures and lighting.',
    mediaType: 'image',
    models: [
      { id: 'black-forest-labs/flux/1.1-pro', name: 'FLUX.1 [pro] Mockup Studio', provider: 'black-forest-labs', isDefault: true },
      { id: 'bria/fibo-2/edit', name: 'Bria Fibo-2 Commercial Staging', provider: 'bria' },
      { id: 'fal-ai/flux/dev/redux', name: 'FLUX Redux Brand Texture Matcher', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Photorealistic commercial packaging mockup of a luxury matte black skincare serum box with embossed silver foil typography on stone pedestal.',
    presetPrompts: [
      'Apparel mockup: Oversized heavyweight vintage washed cotton t-shirt on wooden hanger',
      'Beverage packaging: Aluminum energy drink can with frost condensation droplets on dark slate',
      'Cosmetics mockup: Frosted glass dropper bottle with bamboo cap in sun-dappled bathroom',
      'Tech device packaging: Sleek minimalist unboxing display with clean geometric accessories'
    ],
    tokenCost: 12,
    badge: 'Packaging'
  },
  {
    id: 'automated-product-marketing-video',
    number: 25,
    category: 'Futuristic AI Editing & Creation Engine',
    name: 'Automated Product Marketing Video Generation',
    tagline: 'Multi-model pipeline combining FLUX.1 Pro visuals with Kling/MiniMax motion',
    description: 'Autonomous marketing video pipeline: synthesizes commercial product shots with FLUX.1 [pro] and converts them into high-converting 4K promo video reels with Kling and MiniMax.',
    mediaType: 'video',
    models: [
      { id: 'fal-ai/kling-video/v4.0/image-to-video', name: 'FLUX.1 [pro] + Kling v4.0 Pipeline', provider: 'fal', isDefault: true },
      { id: 'minimax/h3-max/text-to-video', name: 'FLUX.1 [pro] + MiniMax H3-Max Pipeline', provider: 'minimax' },
      { id: 'fal-ai/luma-dream-machine', name: 'FLUX.1 [pro] + Luma Dream Machine', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Cinematic luxury commercial video clip: Smooth 360-degree orbit around the product with golden hour lens flares, soft motion blur, and dramatic studio shadows.',
    presetPrompts: [
      '30-second social ad hook: Dynamic forward dolly push into cosmetic bottle with liquid wave splash in background',
      'Apparel promo reel: Model walking through sunny Milan street wearing the featured jacket with slow-motion fabric flow',
      'Consumer tech showcase: Rotating explosion of smartwatch components assembling seamlessly in mid-air',
      'Food & beverage commercial: Slow-motion pour into cold beverage glass with ice cubes tumbling and fizzy bubbles'
    ],
    tokenCost: 30,
    badge: 'Full Pipeline'
  },
  // --- SECTION 6: EVERYDAY IMAGE UTILITIES & CORE ADJUSTMENTS ---
  {
    id: 'one-click-studio-enhance',
    number: 26,
    category: 'Everyday Image Utilities & Creative Filters',
    name: 'One-Click Studio Quality Enhance',
    tagline: 'Automated exposure, dynamic range, sharpness, and white balance correction',
    description: 'Instantly elevates low-quality or poorly lit snapshots into studio-grade photography with neural dynamic range recovery, white balance correction, and micro-sharpening.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/image-restoration', name: 'Studio Quality Image Restorer', provider: 'fal', isDefault: true },
      { id: 'fal-ai/aura-sr', name: 'Aura-SR Detail Booster', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Enhance image to studio quality: correct exposure, expand dynamic range, balance white balance temperature, and sharpen fine details.',
    presetPrompts: [
      'Fix underexposed indoor photo with natural warm ambient daylight',
      'Neutralize harsh yellow incandescent light with studio-accurate white balance',
      'De-haze outdoor landscape and boost vibrant dynamic color range',
      'Sharpen soft focus portrait and restore crisp eye and hair clarity'
    ],
    tokenCost: 5,
    badge: '1-Click Fix'
  },
  {
    id: 'smart-crop-auto-framing',
    number: 27,
    category: 'Everyday Image Utilities & Creative Filters',
    name: 'Smart Crop & Auto-Framing',
    tagline: 'Subject-aware multi-aspect cropping with SAM-3 intelligence',
    description: 'Automatically detects the focal subject or group, framing them perfectly across Square (1:1), Portrait (4:5), Landscape (16:9), and custom ratios without clipping key elements.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/sam-3/image', name: 'SAM-3 Subject Detector & Framer', provider: 'fal', isDefault: true }
    ],
    supportsUpload: true,
    defaultPrompt: 'Detect primary subject and compute optimal aesthetic composition framing for 4:5 social portrait format.',
    presetPrompts: [
      'Square Crop (1:1): Center subject with balanced rule-of-thirds margins',
      'Portrait Crop (4:5): Optimal vertical framing for Instagram feeds',
      'Landscape Crop (16:9): Cinematic horizontal framing preserving horizon',
      'Story Crop (9:16): Vertical smartphone full-bleed composition'
    ],
    tokenCost: 4,
    badge: 'Smart Crop'
  },
  {
    id: 'text-watermark-eraser',
    number: 28,
    category: 'Everyday Image Utilities & Creative Filters',
    name: 'Text & Watermark Eraser',
    tagline: 'Erase timestamps, unwanted typography, and watermarks seamlessly',
    description: 'Precision neural eraser targeting timestamp digits, stock watermarks, banner text, and typography overlays with context-matched background fill.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/image-editing/object-removal', name: 'Text & Watermark Neural Eraser', provider: 'fal', isDefault: true },
      { id: 'openai/gpt-image-2.5/sunburst/edit', name: 'GPT Image 2.5 Typography Inpaint', provider: 'openai' }
    ],
    supportsUpload: true,
    requiresMask: true,
    defaultPrompt: 'Erase all text and watermark overlay marks cleanly, reconstructing the exact background pattern, gradient, and textures underneath.',
    presetPrompts: [
      'Erase camera date stamp digits from bottom right corner',
      'Remove semi-transparent watermark pattern across center of image',
      'Delete promotional text banner and restore wallpaper pattern',
      'Remove handwritten signature and pen annotations'
    ],
    tokenCost: 6,
    badge: 'Eraser'
  },
  {
    id: 'ai-professional-headshot',
    number: 29,
    category: 'Everyday Image Utilities & Creative Filters',
    name: 'AI Professional Headshot Generator',
    tagline: 'Transform casual selfies into executive studio corporate portraits',
    description: 'Upgrades casual smartphone selfies into studio headshots with tailored business attire (blazer, suit, smart casual), executive office or studio backdrops, and flattering lighting.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/face-swap', name: 'Fal Face Swap Identity Engine', provider: 'fal', isDefault: true },
      { id: 'black-forest-labs/flux/1.1-pro', name: 'FLUX.1 [pro] Executive Studio', provider: 'black-forest-labs' }
    ],
    supportsUpload: true,
    requiresReferenceImage: true,
    defaultPrompt: 'Transform selfie into an executive business headshot: dark navy tailored suit jacket, clean modern architectural office backdrop with soft bokeh, professional studio rim lighting.',
    presetPrompts: [
      'Executive LinkedIn headshot with sharp gray suit and warm studio lighting',
      'Creative Director portrait with stylish black turtleneck and neutral backdrop',
      'Medical professional headshot with white lab coat and bright clinic ambient light',
      'Tech founder profile with casual blazer and modern campus glass window backdrop'
    ],
    tokenCost: 10,
    badge: 'Headshot'
  },
  {
    id: 'ecommerce-white-background',
    number: 30,
    category: 'Everyday Image Utilities & Creative Filters',
    name: 'E-Commerce White-Background Automator',
    tagline: 'Pure RGB (255,255,255) marketplace cutouts with soft contact shadows',
    description: 'Complies with Amazon, Shopify, and eBay marketplace standards by extracting products onto pure white backgrounds with natural soft grounding shadows.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/birefnet/v2', name: 'BiRefNet v2 Product Cutout', provider: 'fal', isDefault: true },
      { id: 'bria/fibo-2/edit', name: 'Bria Fibo-2 Shadow Synthesizer', provider: 'bria' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Extract product onto pure 100% white background (#FFFFFF) with natural soft contact drop shadow, centered and padded to Amazon marketplace specs.',
    presetPrompts: [
      'Pure white Amazon main image cutout with delicate soft contact shadow',
      'Shopify catalog preset: Centered product with 15% margin padding',
      'Footwear product: Clean white studio floor with authentic sole shadow',
      'Cosmetics bottle: High-key white backdrop with subtle specular floor reflection'
    ],
    tokenCost: 6,
    badge: 'Marketplace'
  },
  {
    id: 'anime-cartoon-pop-filters',
    number: 31,
    category: 'Everyday Image Utilities & Creative Filters',
    name: 'Anime & Cartoon Pop Filters',
    tagline: 'Convert portraits and landscapes into Anime, 3D Clay, and Comic book art',
    description: 'Applies neural aesthetic restyling to transform everyday photos into Japanese anime, vibrant Saturday morning cartoons, pop comic books, or tactile 3D clay animations.',
    mediaType: 'image',
    models: [
      { id: 'black-forest-labs/flux/1.1-pro/image-to-image', name: 'FLUX 1.1 Pro Pop Stylizer', provider: 'black-forest-labs', isDefault: true },
      { id: 'fal-ai/sketch-to-image', name: 'Fal Anime & Comic Engine', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Convert image into a vibrant modern Japanese anime style with expressive line art, saturated cel shading, and dreamy cinematic sky gradients.',
    presetPrompts: [
      'Studio Ghibli aesthetic with soft watercolor textures and lush nature greens',
      'American Pop Comic Book style with bold ink outlines and halftone dots',
      'Playful 3D Claymation stop-motion aesthetic with clay fingerprints and warm lighting',
      'Cyberpunk Manga style with dark inks and high-contrast neon accents'
    ],
    tokenCost: 8,
    badge: 'Stylize'
  },
  // --- SECTION 7: EVERYDAY VIDEO EDITING ESSENTIALS ---
  {
    id: 'ai-video-stabilization',
    number: 32,
    category: 'Everyday Video Editing Essentials',
    name: 'AI Video Stabilization',
    tagline: 'Eliminate shaky camera jitter, hand tremors, and bumpy movement',
    description: 'Stabilizes handheld video clips, smartphone recordings, and action cam footage using neural motion smoothing and optical transform calibration.',
    mediaType: 'video',
    models: [
      { id: 'fal-ai/kling-video/o3/pro/video-to-video/edit', name: 'Neural Motion Smoother (Kling O3)', provider: 'fal', isDefault: true }
    ],
    supportsUpload: true,
    defaultPrompt: 'Stabilize video footage: eliminate all camera shake, smooth erratic movements, maintain steady horizon, and produce gimbal-smooth motion.',
    presetPrompts: [
      'Smooth handheld walking footage into steady Steadicam glide',
      'Eliminate high-frequency vibration from bicycle or vehicle mounted camera',
      'Stabilize sports action clip while keeping fast-moving athlete centered',
      'Fix shaky smartphone concert video with smooth tripod-like hold'
    ],
    tokenCost: 15,
    badge: 'Stabilize'
  },
  {
    id: 'smart-video-aspect-ratio',
    number: 33,
    category: 'Everyday Video Editing Essentials',
    name: 'Smart Video Aspect Ratio Converter',
    tagline: 'Reframe 16:9 widescreen videos to 9:16 vertical reels with active subject tracking',
    description: 'Converts horizontal landscape video to vertical 9:16 (TikTok, Reels, Shorts) or 1:1 square formats while automatically tracking and centering moving subjects across frames.',
    mediaType: 'video',
    models: [
      { id: 'fal-ai/sam-3/image', name: 'Temporal Subject Tracker (SAM-3)', provider: 'fal', isDefault: true },
      { id: 'fal-ai/kling-video/v4.0/image-to-video', name: 'Kling Dynamic Framer', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Reframe video from 16:9 to 9:16 vertical format, automatically tracking the primary moving speaker and maintaining dynamic centered framing.',
    presetPrompts: [
      'Convert 16:9 widescreen interview to 9:16 TikTok clip tracking speaker face',
      'Reframe horizontal sports action to 9:16 vertical reel tracking the player',
      'Convert widescreen landscape scenery to 1:1 square social post',
      'Dynamic pan-and-scan reframe across multi-person dialogue'
    ],
    tokenCost: 15,
    badge: 'Reframe'
  },
  {
    id: 'cinematic-ai-slow-motion',
    number: 34,
    category: 'Everyday Video Editing Essentials',
    name: 'Cinematic AI Slow-Motion Generator',
    tagline: 'AI frame interpolation to transform 24/30 FPS video into buttery 60/120 FPS slow-motion',
    description: 'Synthesizes intermediate frames with neural optical flow to turn standard 24 FPS or 30 FPS footage into cinematic slow-motion without stutter or ghosting artifacts.',
    mediaType: 'video',
    models: [
      { id: 'fal-ai/film', name: 'FILM Video Frame Interpolation', provider: 'fal', isDefault: true },
      { id: 'fal-ai/kling-video/v4.0/image-to-video', name: 'Kling High-FPS Motion Synthesizer', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Interpolate video frames to 60 FPS: create smooth 4x slow-motion playback with crystal-clear liquid motion and zero ghosting.',
    presetPrompts: [
      'Convert 30 FPS action jump into buttery 4x slow-motion replay (120 FPS interpolated)',
      'Smooth water splash and droplet spray into cinematic high-speed camera sequence',
      'Interpolate drone landscape flight for ultra-smooth cinematic sweep',
      'Create 2x slow-motion emotional dialogue reaction with micro-expression detail'
    ],
    tokenCost: 18,
    badge: 'Slow-Mo'
  },
  // --- SECTION 8: ADVANCED CREATIVE E-COMMERCE & PRODUCT STUDIOS ---
  {
    id: 'ai-virtual-try-on',
    number: 35,
    category: 'Creative E-Commerce & Product Studios',
    name: 'AI Virtual Try-On & Apparel Model Swapping',
    tagline: 'Drape clothing items onto human fashion models with realistic fabric folds',
    description: 'Transfers clothing items onto uploaded human models or AI mannequins, preserving fabric textures, seams, realistic draping folds, and body posture.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/flux/v1/apparel', name: 'FLUX Apparel Virtual Try-On', provider: 'fal', isDefault: true },
      { id: 'bria/fibo-2/edit', name: 'Bria Fibo-2 Garment Restyler', provider: 'bria' }
    ],
    supportsUpload: true,
    requiresReferenceImage: true,
    defaultPrompt: 'Fit the reference garment naturally onto the model, preserving fabric weave, realistic light reflections, and authentic shadow folds.',
    presetPrompts: [
      'Fit luxury cashmere overcoat onto model maintaining natural standing pose',
      'Try on streetwear graphic hoodie with realistic fabric displacement and drape',
      'Swap summer floral dress onto fashion model with soft studio lighting',
      'Fit athletic performance jacket with accurate zipper and sleeve contouring'
    ],
    tokenCost: 14,
    badge: 'Try-On'
  },
  {
    id: 'ai-text-to-texture-patterns',
    number: 36,
    category: 'Creative E-Commerce & Product Studios',
    name: 'AI Text-to-Texture & Pattern Generator',
    tagline: 'Generate seamless repeating patterns and PBR-ready surface textures',
    description: 'Generates seamless repeating texture maps for 3D packaging, fashion fabrics, carbon fiber, brushed titanium, marble, and hardwood flooring.',
    mediaType: 'image',
    models: [
      { id: 'black-forest-labs/flux/1.1-pro', name: 'FLUX 1.1 Pro Seamless Tiler', provider: 'black-forest-labs', isDefault: true }
    ],
    supportsUpload: false,
    defaultPrompt: 'Seamless repeating tileable texture pattern of high-tech woven twill carbon fiber with glossy resin clearcoat, perfectly seamless horizontal and vertical tiling, 4K resolution.',
    presetPrompts: [
      'Seamless luxury Italian Carrara white marble with subtle gold and grey veins',
      'Seamless dark herringbone hardwood parquet flooring with matte polyurethane finish',
      'Seamless organic linen canvas fabric weave with natural slub fibers',
      'Seamless industrial brushed gunmetal titanium with directional micro-scratches'
    ],
    tokenCost: 8,
    badge: 'Seamless 4K'
  },
  {
    id: 'ai-face-variant-studio',
    number: 37,
    category: 'Creative E-Commerce & Product Studios',
    name: 'AI Face Variant Studio',
    tagline: 'Control facial expressions, smile intensity, emotional demeanor, and age appearance',
    description: 'Adjusts facial expressions (warm smile, confident executive, thoughtful neutral), age appearance, and eye direction while strictly preserving identity.',
    mediaType: 'image',
    models: [
      { id: 'fal-ai/face-swap', name: 'Face Variant & Expression Engine', provider: 'fal', isDefault: true },
      { id: 'fal-ai/face-enhancement', name: 'Facial Geometry Preserver', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Adjust portrait facial expression to a warm, confident, and approachable professional smile while preserving exact facial identity and eye color.',
    presetPrompts: [
      'Warm approachable smile with natural crinkles around the eyes',
      'Confident authoritative executive expression for corporate bio',
      'Subtle age progression: Add mature refinement with natural laugh lines',
      'Neutral thoughtful fashion editorial gaze looking directly into lens'
    ],
    tokenCost: 10,
    badge: 'Expression'
  },
  // --- SECTION 9: NEXT-GEN MARKETING & EXTENDED MOTION ---
  {
    id: 'multilingual-text-translator',
    number: 38,
    category: 'Next-Gen Marketing & Extended Motion',
    name: 'Multilingual Text-in-Image Visual Translator',
    tagline: 'OCR detection, text removal, and in-place multilingual translation',
    description: 'Detects embedded typography inside marketing banners, erases source words, and re-renders translated copy matching original font styles, colors, and 3D perspective.',
    mediaType: 'image',
    models: [
      { id: 'recraft/v4-pro', name: 'Recraft v4 Typography Translator', provider: 'recraft', isDefault: true },
      { id: 'fal-ai/sam-3/image', name: 'SAM-3 Text Boundary Segmenter', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'Detect English text banner, remove original letters cleanly, and render Spanish translation "NUEVA COLECCIÓN EXCLUSIVA" matching exact typography font, gold color, and 3D angle.',
    presetPrompts: [
      'Translate English banner to Spanish preserving gold serif typography',
      'Translate Japanese packaging label to English with clean modern sans-serif',
      'Translate French promotional flyer to German with bold condensed headline',
      'Translate English sale graphic into Mandarin Chinese with clean vector glyphs'
    ],
    tokenCost: 12,
    badge: 'Translate'
  },
  {
    id: 'vector-icon-multistyle-kit',
    number: 39,
    category: 'Next-Gen Marketing & Extended Motion',
    name: 'AI Vector Icon Multi-Style Kit Generator',
    tagline: 'Synthesize cohesive icon packs across Minimalist, Neon, and Isometric styles in SVG',
    description: 'Generates consistent 8-piece or 12-piece vector icon families in matching aesthetic styles (Minimalist Outline, Cyberpunk Neon, 3D Isometric) with clean SVG code.',
    mediaType: 'image',
    models: [
      { id: 'recraft/v4-pro', name: 'Recraft v4 Pro SVG Icon Engine', provider: 'recraft', isDefault: true },
      { id: 'recraft/v3', name: 'Recraft v3 Vector Kit', provider: 'recraft' }
    ],
    supportsUpload: false,
    defaultPrompt: 'Set of 6 cohesive tech icons: Cloud Server, Shield Lock, Neural Chip, Lightning Bolt, Database Stack, Mobile Phone. Clean minimalist line art, pure black outlines on white background, SVG vectors.',
    presetPrompts: [
      'Minimalist outline icon set for fintech app: Wallet, Card, Analytics, Transfer',
      'Vibrant glowing neon vector icon set: Gamepad, Trophy, Rocket, Cyber Skull',
      '3D Isometric tech icons: Server rack, Microchip, Satellite dish, Hologram',
      'Hand-drawn artisan cafe icon set: Coffee cup, Croissant, Espresso bean, Teapot'
    ],
    tokenCost: 10,
    badge: 'SVG Kit'
  },
  {
    id: 'ai-audio-lipsync-video',
    number: 40,
    category: 'Next-Gen Marketing & Extended Motion',
    name: 'AI Audio-Synchronized Lip-Sync Video',
    tagline: 'Animate portrait images to speak any uploaded voiceover or script with natural mouth movements',
    description: 'Drives character and portrait mouth movements, realistic phoneme transitions, eye blinks, and subtle head motion synchronized to uploaded speech or text-to-speech audio.',
    mediaType: 'video',
    models: [
      { id: 'fal-ai/kling-video/o3/pro/video-to-video/edit', name: 'Kling Audio-Driven Lip-Sync Engine', provider: 'fal', isDefault: true }
    ],
    supportsUpload: true,
    requiresReferenceImage: true,
    defaultPrompt: 'Animate this portrait with precise audio-driven mouth phoneme movements matching speech audio, natural eye blinking, and expressive subtle head nods.',
    presetPrompts: [
      'Synchronize executive portrait to 30-second quarterly earnings speech audio',
      'Animate 3D animated character talking passionately with expressive gestures',
      'Create AI multilingual customer support avatar speaking fluent French voice track',
      'Transform historical portrait into speaking narration for documentary clip'
    ],
    tokenCost: 24,
    badge: 'Lip-Sync'
  },
  {
    id: 'ai-cinemagraph-studio',
    number: 41,
    category: 'Next-Gen Marketing & Extended Motion',
    name: 'AI Cinemagraph Studio',
    tagline: 'Seamless looping motion in selective areas while freezing the surrounding scene',
    description: 'Paint a brush mask over flowing water, steam, waving hair, or neon signs to loop that motion infinitely while keeping the rest of the photograph 100% frozen.',
    mediaType: 'video',
    models: [
      { id: 'fal-ai/kling-video/v4.0/image-to-video', name: 'Cinemagraph Motion Looper (Kling 4.0)', provider: 'fal', isDefault: true },
      { id: 'fal-ai/sam-3/image', name: 'SAM-3 Selective Mask Isolator', provider: 'fal' }
    ],
    supportsUpload: true,
    requiresMask: true,
    defaultPrompt: 'Animate masked flowing waterfall with continuous seamless looping liquid motion while keeping rocky cliffs and surrounding trees frozen in time.',
    presetPrompts: [
      'Animate coffee cup steam rising continuously while coffee cup and table remain frozen',
      'Loop coastal ocean waves rolling onto shore with frozen beach rocks and sun',
      'Animate flickering neon sign buzz and reflection while street remains stationary',
      'Loop model hair gently billowing in wind while face and eyes maintain frozen gaze'
    ],
    tokenCost: 20,
    badge: 'Looping GIF'
  },
  {
    id: 'ai-camera-flythrough-generator',
    number: 42,
    category: 'Next-Gen Marketing & Extended Motion',
    name: 'AI First-Person Camera Fly-Through Generator',
    tagline: '3D drone and FPV camera trajectories through landscape and architectural interiors',
    description: 'Takes a single still photo of an interior room or landscape and generates an immersive first-person drone fly-through gliding forward into the space.',
    mediaType: 'video',
    models: [
      { id: 'minimax/h3-max/text-to-video', name: 'MiniMax 3D Camera Trajectory Engine', provider: 'minimax', isDefault: true },
      { id: 'fal-ai/kling-video/v4.0/image-to-video', name: 'Kling FPV Drone Motion', provider: 'fal' }
    ],
    supportsUpload: true,
    defaultPrompt: 'First-person FPV drone camera smoothly flying forward through the living room entrance, gliding over the glass coffee table, and revealing the sunset mountain view out the floor-to-ceiling windows.',
    presetPrompts: [
      'FPV camera flying through modern villa interior into infinity pool terrace',
      'Cinematic forward drone flight through misty redwood forest canopy',
      'Camera pushing forward through cyberpunk neon alleyway with low puddle reflections',
      'Architectural walkthrough flying through cathedral arches with volumetric sunbeams'
    ],
    tokenCost: 22,
    badge: 'FPV Fly-Through'
  },
  {
    id: 'ai-autotagging-alttext-generator',
    number: 43,
    category: 'Next-Gen Marketing & Extended Motion',
    name: 'AI Auto-Tagging & Alt-Text Metadata Generator',
    tagline: 'Instant WCAG accessibility descriptions, SEO keywords, and object tag extraction',
    description: 'Scans visual assets using vision-language models to extract semantic object tags, generate WCAG-compliant accessibility alt-text, and export JSON/CSV SEO metadata.',
    mediaType: 'image',
    models: [
      { id: 'moondream-next/detection', name: 'Moondream Vision-Language Analyzer', provider: 'fal', isDefault: true }
    ],
    supportsUpload: true,
    defaultPrompt: 'Analyze image thoroughly: generate concise WCAG-compliant accessibility alt-text, extract key semantic objects, identify color palettes, and output 15 high-ranking SEO tags.',
    presetPrompts: [
      'Generate accessibility alt-text and SEO keywords for e-commerce product catalog',
      'Extract objects, scene environment, lighting conditions, and tags for asset library indexing',
      'Generate descriptive image caption for social media accessibility compliance',
      'Batch tag portfolio gallery with photography metadata and taxonomy keywords'
    ],
    tokenCost: 4,
    badge: 'SEO & Alt-Text'
  }
];
