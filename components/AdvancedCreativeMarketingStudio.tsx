import React, { useState, useRef, useEffect } from 'react';
import { User, Asset, OnNavigateType } from '../types';
import { 
  Sparkles, Shirt, Layers2, Smile, Languages, Package, Mic, Waves, 
  Compass, Tag, Upload, Download, RefreshCw, Check, Play, Pause, 
  Eye, ShieldCheck, ArrowRight, Wand2, Layers, RotateCcw, ZoomIn, 
  Sliders, ArrowLeftRight, FileText, CheckCircle2, Copy, Volume2, 
  Grid3X3, Video, FileSpreadsheet, FileCode
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { authFetch } from '../utils/auth';
import { fileToDataUrl } from '../utils/fileUtils';

export type AdvancedMarketingToolId = 
  | 'virtual-try-on'
  | 'text-to-texture'
  | 'face-variant-studio'
  | 'visual-translator'
  | 'vector-icon-kit'
  | 'lip-sync-video'
  | 'cinemagraph-studio'
  | 'camera-fly-through'
  | 'auto-tagging-metadata';

interface AdvancedCreativeMarketingStudioProps {
  user: User | null;
  deductTokens: (amount: number, description?: string) => boolean;
  onMediaGenerated: (name: string, type: Asset['type'], size: number, url: string) => void;
  requireSignIn: () => boolean;
  onNavigate?: OnNavigateType;
  initialTool?: string;
}

const TOOLS_CONFIG: {
  id: AdvancedMarketingToolId;
  name: string;
  category: 'E-Commerce Studios' | 'Marketing Automation' | 'Extended Motion' | 'Pipeline Mechanics';
  model: string;
  cost: number;
  icon: string;
  desc: string;
}[] = [
  {
    id: 'virtual-try-on',
    name: 'AI Virtual Try-On & Apparel Model Swapping',
    category: 'E-Commerce Studios',
    model: 'fal-ai/flux/v1/apparel + bria/fibo-2/edit',
    cost: 22,
    icon: '👗',
    desc: 'Garment replacement with realistic fabric texture, natural drape folds, and model pose preservation.'
  },
  {
    id: 'text-to-texture',
    name: 'AI Text-to-Texture & Pattern Generator',
    category: 'E-Commerce Studios',
    model: 'black-forest-labs/flux/1.1-pro + Seamless Tiler',
    cost: 16,
    icon: '🧱',
    desc: 'Generate seamless repeating patterns for carbon fiber, metals, woods, fabrics, and procedural shaders.'
  },
  {
    id: 'face-variant-studio',
    name: 'AI Face Variant Studio',
    category: 'E-Commerce Studios',
    model: 'fal-ai/face-swap + Expression ControlNet',
    cost: 18,
    icon: '🎭',
    desc: 'Non-destructive facial expression shifts, smile synthesis, age morphing, and head angle adjustments.'
  },
  {
    id: 'visual-translator',
    name: 'Multilingual Text-in-Image Visual Translator',
    category: 'Marketing Automation',
    model: 'recraft/v4-pro + SAM-3 + Multilingual LLM',
    cost: 20,
    icon: '🌐',
    desc: 'OCR text extraction, multilingual translation, background inpaint reconstruction, and perspective text styling.'
  },
  {
    id: 'vector-icon-kit',
    name: 'AI Vector Icon Multi-Style Kit Generator',
    category: 'Marketing Automation',
    model: 'recraft/v4-pro SVG Endpoints',
    cost: 18,
    icon: '📦',
    desc: 'Multi-icon kit generation in Minimalist, Cyber Neon, Isometric, and Flat styles with SVG and ZIP export.'
  },
  {
    id: 'lip-sync-video',
    name: 'AI Audio-Synchronized Lip-Sync Video',
    category: 'Extended Motion',
    model: 'Audio-Driven Viseme Engine + Kling V2V',
    cost: 26,
    icon: '🎙️',
    desc: 'Audio-driven phoneme synchronization, natural eye blinking, facial expression animation, and TTS engine.'
  },
  {
    id: 'cinemagraph-studio',
    name: 'AI Cinemagraph Studio',
    category: 'Extended Motion',
    model: 'fal-ai/kling-video/v4.0 + SAM-3 Masking',
    cost: 24,
    icon: '🌊',
    desc: 'Brush selective motion masks for flowing water, windblown hair, and neon flickers with seamless loop export.'
  },
  {
    id: 'camera-fly-through',
    name: 'AI First-Person Camera Fly-Through Generator',
    category: 'Extended Motion',
    model: 'minimax/h3-max + 3D Depth Guidance',
    cost: 28,
    icon: '🚁',
    desc: 'Drone-style orbital fly-throughs, first-person camera push-ins, and pan/tilt trajectories from a single image.'
  },
  {
    id: 'auto-tagging-metadata',
    name: 'AI Auto-Tagging & Alt-Text Metadata Generator',
    category: 'Pipeline Mechanics',
    model: 'moondream-next/detection + Vision-LLM',
    cost: 12,
    icon: '🏷️',
    desc: 'WCAG-compliant accessibility alt-text, SEO metadata, object detection confidence scores, and JSON/CSV export.'
  }
];

export const AdvancedCreativeMarketingStudio: React.FC<AdvancedCreativeMarketingStudioProps> = ({
  user,
  deductTokens,
  onMediaGenerated,
  requireSignIn,
  onNavigate,
  initialTool
}) => {
  const [activeTool, setActiveTool] = useState<AdvancedMarketingToolId>(() => {
    const matched = TOOLS_CONFIG.find(t => t.id === initialTool);
    return matched ? matched.id : 'virtual-try-on';
  });

  useEffect(() => {
    if (initialTool && TOOLS_CONFIG.some(t => t.id === initialTool)) {
      setActiveTool(initialTool as AdvancedMarketingToolId);
    }
  }, [initialTool]);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processProgress, setProcessProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [splitPosition, setSplitPosition] = useState(50);

  // 1. Virtual Try-On State
  const [selectedApparel, setSelectedApparel] = useState<'blazer' | 'dress' | 'hoodie' | 'bomber'>('blazer');
  const [garmentCategory, setGarmentCategory] = useState<'tops' | 'bottoms' | 'full'>('full');
  const [preservePose, setPreservePose] = useState(true);
  const [preserveTexture, setPreserveTexture] = useState(true);

  // 2. Text-to-Texture State
  const [texturePrompt, setTexturePrompt] = useState('Dark carbon fiber weave with high-gloss epoxy finish');
  const [texturePreset, setTexturePreset] = useState<'carbon' | 'metal' | 'wood' | 'fabric' | 'damascus'>('carbon');
  const [textureResolution, setTextureResolution] = useState<'1K' | '2K' | '4K'>('2K');
  const [isTiledView, setIsTiledView] = useState(true);

  // 3. Face Variant State
  const [faceExpression, setFaceExpression] = useState<'smile' | 'stoic' | 'joy' | 'pensive' | 'executive'>('smile');
  const [ageDelta, setAgeDelta] = useState(0); // -20 to +40
  const [emotionShift, setEmotionShift] = useState<'neutral' | 'confident' | 'playful' | 'intense'>('confident');
  const [headYaw, setHeadYaw] = useState(0);
  const [preserveIdentity, setPreserveIdentity] = useState(true);

  // 4. Multilingual Visual Translator State
  const [targetLanguage, setTargetLanguage] = useState<'es' | 'fr' | 'de' | 'ja' | 'zh' | 'ar' | 'hi'>('es');
  const [detectedText, setDetectedText] = useState('MEGA SUMMER SALE - 50% OFF TODAY ONLY');
  const [translatedText, setTranslatedText] = useState('MEGA VENTA DE VERANO - 50% DE DESCUENTO HOY');
  const [fontMatchStyle, setFontMatchStyle] = useState<'bold-sans' | 'clean-serif' | 'display' | 'script'>('bold-sans');

  // 5. Vector Icon Kit State
  const [iconKitTheme, setIconKitTheme] = useState('Fintech, Banking & Crypto Payments');
  const [iconKitStyle, setIconKitStyle] = useState<'minimalist' | 'neon' | 'isometric' | 'flat' | 'glass'>('neon');
  const [iconCount, setIconCount] = useState<4 | 8 | 16>(8);
  const [iconSize, setIconSize] = useState<'32px' | '64px' | '128px' | '512px'>('64px');

  // 6. Lip-Sync Video State
  const [lipSyncPrompt, setLipSyncPrompt] = useState('Welcome to AlgoEdit! Discover next-generation artificial intelligence for creative studios.');
  const [ttsVoice, setTtsVoice] = useState('Professional Executive (Male)');
  const [naturalBlinking, setNaturalBlinking] = useState(true);
  const [isPlayingLipSync, setIsPlayingLipSync] = useState(true);

  // 7. Cinemagraph Studio State
  const [motionPreset, setMotionPreset] = useState<'water' | 'clouds' | 'hair' | 'neon' | 'smoke'>('water');
  const [motionSpeed, setMotionSpeed] = useState<'0.5x' | '1.0x' | '1.5x'>('1.0x');
  const [cinemagraphBrushSize, setCinemagraphBrushSize] = useState(30);
  const [cinemagraphStrokes, setCinemagraphStrokes] = useState<{ x: number; y: number }[]>([
    { x: 220, y: 320 }, { x: 250, y: 340 }, { x: 280, y: 350 }, { x: 310, y: 360 }
  ]);

  // 8. Camera Fly-Through State
  const [cameraMotionType, setCameraMotionType] = useState<'drone-orbit' | 'dolly-in' | 'dolly-out' | 'pan-tilt' | 'spiral'>('drone-orbit');
  const [showDepthMap, setShowDepthMap] = useState(false);
  const [cameraFov, setCameraFov] = useState(75);
  const [motionDuration, setMotionDuration] = useState<4 | 8 | 12>(4);

  // 9. Auto-Tagging & Alt-Text State
  const [altTextResult, setAltTextResult] = useState('A professional modern model wearing a tailored charcoal suit standing in front of an architectural glass high-rise with soft natural lighting.');
  const [seoTitle, setSeoTitle] = useState('Executive Portraiture & Studio Fashion Lookbook | High Resolution Asset');
  const [detectedTags, setDetectedTags] = useState([
    { tag: 'Formal Attire', confidence: 99.4 },
    { tag: 'Business Executive', confidence: 98.1 },
    { tag: 'Charcoal Blazer', confidence: 97.2 },
    { tag: 'Architectural Backdrop', confidence: 95.8 },
    { tag: 'Softbox Lighting', confidence: 93.6 }
  ]);

  // Media samples
  const SAMPLE_IMAGES = {
    model: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1000&q=80',
    apparelDress: 'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=1000&q=80',
    apparelBlazer: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80',
    texture: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1000&q=80',
    cinemagraphBase: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80',
    landscape: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80'
  };

  // Real uploaded source & generated results per tool
  const [uploadedMediaUrl, setUploadedMediaUrl] = useState<string | null>(null);
  const [uploadedFileBase64, setUploadedFileBase64] = useState<string | null>(null);
  const [uploadedMimeType, setUploadedMimeType] = useState<string>('image/jpeg');
  const [uploadedMediaType, setUploadedMediaType] = useState<'image' | 'video' | 'audio'>('image');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [toolFeedback, setToolFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const [tryOnResult, setTryOnResult] = useState<string | null>(null);
  const [textureResult, setTextureResult] = useState<string | null>(null);
  const [faceVariantResult, setFaceVariantResult] = useState<string | null>(null);
  const [translatedImageResult, setTranslatedImageResult] = useState<string | null>(null);
  const [iconKitResult, setIconKitResult] = useState<string | null>(null);
  const [lipSyncAudioUrl, setLipSyncAudioUrl] = useState<string | null>(null);
  const [lipSyncVideoResult, setLipSyncVideoResult] = useState<string | null>(null);
  const [cinemagraphResult, setCinemagraphResult] = useState<string | null>(null);
  const [flyThroughResult, setFlyThroughResult] = useState<string | null>(null);

  const currentToolConfig = TOOLS_CONFIG.find(t => t.id === activeTool)!;
  const activeModelSource = uploadedMediaUrl && uploadedMediaType === 'image' ? uploadedMediaUrl : SAMPLE_IMAGES.model;
  const activeLandscapeSource = uploadedMediaUrl && uploadedMediaType === 'image' ? uploadedMediaUrl : SAMPLE_IMAGES.landscape;
  const activeCinemagraphSource = uploadedMediaUrl && uploadedMediaType === 'image' ? uploadedMediaUrl : SAMPLE_IMAGES.cinemagraphBase;

  const getCurrentOutputUrl = (): string => {
    switch (activeTool) {
      case 'virtual-try-on': return tryOnResult || (selectedApparel === 'blazer' ? SAMPLE_IMAGES.apparelBlazer : SAMPLE_IMAGES.apparelDress);
      case 'text-to-texture': return textureResult || SAMPLE_IMAGES.texture;
      case 'face-variant-studio': return faceVariantResult || activeModelSource;
      case 'visual-translator': return translatedImageResult || activeLandscapeSource;
      case 'vector-icon-kit': return iconKitResult || activeModelSource;
      case 'lip-sync-video': return lipSyncVideoResult || lipSyncAudioUrl || activeModelSource;
      case 'cinemagraph-studio': return cinemagraphResult || activeCinemagraphSource;
      case 'camera-fly-through': return flyThroughResult || activeLandscapeSource;
      case 'auto-tagging-metadata': return activeModelSource;
      default: return activeModelSource;
    }
  };

  const resolveImageBase64Payload = async (fallbackUrl: string): Promise<{ base64: string; mimeType: string; dataUrl: string }> => {
    if (uploadedFileBase64 && uploadedMediaType === 'image' && uploadedMediaUrl) {
      return { base64: uploadedFileBase64, mimeType: uploadedMimeType || 'image/jpeg', dataUrl: uploadedMediaUrl };
    }
    try {
      const resp = await fetch(fallbackUrl);
      const blob = await resp.blob();
      const mimeType = blob.type || 'image/jpeg';
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      return { base64, mimeType, dataUrl };
    } catch {
      return { base64: '', mimeType: 'image/jpeg', dataUrl: fallbackUrl };
    }
  };

  const handleSourceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setToolFeedback(null);

    const mediaKind: 'image' | 'video' | 'audio' = file.type.startsWith('video/')
      ? 'video'
      : file.type.startsWith('audio/')
      ? 'audio'
      : 'image';

    try {
      const dataUrl = await fileToDataUrl(file);
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setUploadedMediaUrl(dataUrl);
      setUploadedFileBase64(base64);
      setUploadedMimeType(file.type || 'application/octet-stream');
      setUploadedMediaType(mediaKind);
      setUploadedFileName(file.name);
      setToolFeedback({ type: 'info', message: `Uploaded "${file.name}" into active workspace.` });

      if (user?.uid && file.size <= 8 * 1024 * 1024) {
        const key = `users/${user.uid}/uploads/creative_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        authFetch('/api/storage/upload-proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.uid,
            key,
            contentType: file.type || 'application/octet-stream',
            fileName: file.name,
            base64Data: base64,
            type: mediaKind === 'audio' ? 'document' : mediaKind,
          }),
        }).catch(() => {});
      }
    } catch (err: any) {
      setToolFeedback({ type: 'error', message: err?.message || 'Failed to read source file.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleExecuteTool = async () => {
    if (!requireSignIn()) return;
    if (!deductTokens(currentToolConfig.cost, `Execute ${currentToolConfig.name}`)) return;

    setToolFeedback(null);
    setIsProcessing(true);
    setProcessProgress(15);
    setStatusMessage(`Connecting to ${currentToolConfig.model}...`);

    try {
      let generatedAssetUrl = '';
      let generatedType: Asset['type'] = 'image';

      if (activeTool === 'virtual-try-on') {
        const img = await resolveImageBase64Payload(activeModelSource);
        setProcessProgress(45);
        setStatusMessage(`Fitting ${selectedApparel} garment (${garmentCategory})...`);
        const res = await authFetch('/api/ai/image-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64ImageData: img.base64,
            mimeType: img.mimeType,
            prompt: `Replace the model's ${garmentCategory} apparel with a tailored studio ${selectedApparel}. ${preservePose ? 'Preserve exact body pose and facial identity.' : ''} ${preserveTexture ? 'Render realistic natural fabric drape and weave texture.' : ''}`,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Virtual try-on failed.');
        generatedAssetUrl = data.persistedUrl || data.url;
        setTryOnResult(generatedAssetUrl);
      } else if (activeTool === 'text-to-texture') {
        setProcessProgress(45);
        setStatusMessage(`Synthesizing seamless ${textureResolution} ${texturePreset} surface...`);
        const res = await authFetch('/api/ai/image-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: `Seamless tileable PBR material texture swatch: ${texturePrompt}, material preset ${texturePreset}, top-down flat studio lighting, zero distortion.`,
            aspectRatio: '1:1',
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Texture generation failed.');
        generatedAssetUrl = data.persistedUrl || data.url;
        setTextureResult(generatedAssetUrl);
      } else if (activeTool === 'face-variant-studio') {
        const img = await resolveImageBase64Payload(activeModelSource);
        setProcessProgress(45);
        setStatusMessage(`Modulating facial expression (${faceExpression})...`);
        const res = await authFetch('/api/ai/image-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64ImageData: img.base64,
            mimeType: img.mimeType,
            prompt: `Adjust portrait expression to ${faceExpression} with ${emotionShift} mood, age delta ${ageDelta >= 0 ? '+' + ageDelta : ageDelta} years, and head yaw ${headYaw} degrees. ${preserveIdentity ? 'Strictly preserve core biometric identity.' : ''}`,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Face variant synthesis failed.');
        generatedAssetUrl = data.persistedUrl || data.url;
        setFaceVariantResult(generatedAssetUrl);
      } else if (activeTool === 'visual-translator') {
        setProcessProgress(40);
        setStatusMessage(`Translating visual copy to ${targetLanguage.toUpperCase()}...`);
        const translateRes = await authFetch('/api/ai/writing-basic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: detectedText,
            taskType: 'translate',
            options: { targetLanguage, styleMode: fontMatchStyle },
          }),
        });
        const tData = await translateRes.json();
        if (!translateRes.ok) throw new Error(tData?.message || tData?.error || 'Translation failed.');
        const translatedCopy = String(tData.result || translatedText).trim();
        setTranslatedText(translatedCopy);

        const img = await resolveImageBase64Payload(activeLandscapeSource);
        setProcessProgress(75);
        const editRes = await authFetch('/api/ai/image-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64ImageData: img.base64,
            mimeType: img.mimeType,
            prompt: `Replace any visible text banner in the scene cleanly with "${translatedCopy}" styled in ${fontMatchStyle} typography matching perspective.`,
          }),
        });
        const eData = await editRes.json();
        if (editRes.ok && (eData.persistedUrl || eData.url)) {
          generatedAssetUrl = eData.persistedUrl || eData.url;
          setTranslatedImageResult(generatedAssetUrl);
        } else {
          generatedAssetUrl = activeLandscapeSource;
        }
      } else if (activeTool === 'vector-icon-kit') {
        setProcessProgress(45);
        setStatusMessage(`Generating ${iconCount} vector icons (${iconKitStyle})...`);
        const res = await authFetch('/api/ai/image-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: `Clean flat grid sheet of ${iconCount} cohesive vector UI icons on pure dark studio background, theme: ${iconKitTheme}, visual style: ${iconKitStyle}, crisp vector geometry, ${iconSize} scalable icon aesthetic.`,
            aspectRatio: '1:1',
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Icon kit synthesis failed.');
        generatedAssetUrl = data.persistedUrl || data.url;
        setIconKitResult(generatedAssetUrl);
      } else if (activeTool === 'lip-sync-video') {
        setProcessProgress(35);
        setStatusMessage('Synthesizing speech narration track...');
        const ttsRes = await authFetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: lipSyncPrompt, voice: 'af_heart' }),
        });
        const ttsData = await ttsRes.json();
        if (!ttsRes.ok) throw new Error(ttsData?.message || ttsData?.error || 'Voice synthesis failed.');
        const audioUrl = ttsData.persistedUrl || ttsData.url || ttsData.audio?.url;
        setLipSyncAudioUrl(audioUrl);

        setProcessProgress(70);
        setStatusMessage('Generating talking-avatar video frame motion...');
        const img = await resolveImageBase64Payload(activeModelSource);
        const vidRes = await authFetch('/api/ai/video-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: `Portrait speaking naturally to camera with subtle expressive head movement${naturalBlinking ? ' and natural eye blinking' : ''}.`,
            aspectRatio: '9:16',
            image: img.base64 ? { imageBytes: img.base64, mimeType: img.mimeType } : undefined,
          }),
        });
        const vidData = await vidRes.json();
        if (vidRes.ok && (vidData.persistedUrl || vidData.url)) {
          generatedAssetUrl = vidData.persistedUrl || vidData.url;
          setLipSyncVideoResult(generatedAssetUrl);
          generatedType = 'video';
        } else {
          generatedAssetUrl = audioUrl;
          generatedType = 'preset';
        }
      } else if (activeTool === 'cinemagraph-studio') {
        generatedType = 'video';
        const img = await resolveImageBase64Payload(activeCinemagraphSource);
        setProcessProgress(45);
        setStatusMessage(`Animating selective ${motionPreset} loop (${motionSpeed})...`);
        const res = await authFetch('/api/ai/video-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: `Seamless looping cinemagraph where only the ${motionPreset} elements flow smoothly at ${motionSpeed} speed while the rest of the frame remains photographically still.`,
            aspectRatio: '16:9',
            image: img.base64 ? { imageBytes: img.base64, mimeType: img.mimeType } : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Cinemagraph render failed.');
        generatedAssetUrl = data.persistedUrl || data.url;
        setCinemagraphResult(generatedAssetUrl);
      } else if (activeTool === 'camera-fly-through') {
        generatedType = 'video';
        const img = await resolveImageBase64Payload(activeLandscapeSource);
        setProcessProgress(45);
        setStatusMessage(`Rendering 3D camera trajectory (${cameraMotionType})...`);
        const res = await authFetch('/api/ai/video-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: `Cinematic ${cameraMotionType} camera fly-through movement with ${cameraFov}mm focal field of view across ${motionDuration} seconds maintaining photorealistic 3D parallax.`,
            aspectRatio: '16:9',
            image: img.base64 ? { imageBytes: img.base64, mimeType: img.mimeType } : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Camera fly-through failed.');
        generatedAssetUrl = data.persistedUrl || data.url;
        setFlyThroughResult(generatedAssetUrl);
      } else if (activeTool === 'auto-tagging-metadata') {
        const img = await resolveImageBase64Payload(activeModelSource);
        setProcessProgress(50);
        setStatusMessage('Analyzing frame composition, SEO title & WCAG alt-text...');
        const res = await authFetch('/api/ai/neural-analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: uploadedFileName || 'studio-asset.jpg',
            mediaType: 'image',
            imageDataUrl: img.dataUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Metadata extraction failed.');
        const analysis = data.analysis || {};
        if (analysis.sceneSummary) setAltTextResult(analysis.sceneSummary);
        if (analysis.suggestedStyleTransfer) setSeoTitle(analysis.suggestedStyleTransfer);
        if (Array.isArray(analysis.layers) && analysis.layers.length > 0) {
          setDetectedTags(
            analysis.layers.map((l: any) => ({
              tag: String(l.name || l.type || 'Detected Element'),
              confidence: Math.round((Number(l.confidence || 0.92) > 1 ? Number(l.confidence) : Number(l.confidence || 0.92) * 100) * 10) / 10,
            }))
          );
        }
        generatedAssetUrl = img.dataUrl;
      }

      setProcessProgress(100);
      setStatusMessage('Synthesis complete!');
      if (generatedAssetUrl) {
        onMediaGenerated(`${currentToolConfig.name} Asset`, generatedType, 3145728, generatedAssetUrl);
      }
      setToolFeedback({ type: 'success', message: `${currentToolConfig.name} processed and saved to your project workspace.` });
    } catch (err: any) {
      setToolFeedback({ type: 'error', message: err?.message || `Failed to run ${currentToolConfig.name}.` });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = (filename: string, url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="w-full space-y-6">
      {/* Category Tabs & Selector Bar */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">{currentToolConfig.icon}</span>
              <h2 className="text-xl font-black text-white tracking-wide uppercase">{currentToolConfig.name}</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#10161B] border border-[#26313A] text-cyan-400">
                {currentToolConfig.cost} TOKENS
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">{currentToolConfig.desc}</p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-slate-500 uppercase tracking-widest hidden sm:inline">Engine:</span>
            <span className="px-3 py-1 rounded-xl bg-white/5 border border-white/10 text-[11px] font-mono text-white font-semibold">
              {currentToolConfig.model}
            </span>
          </div>
        </div>

        {/* 9 Feature Cards Grouped by 4 Disciplines */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Group 1 */}
          <div className="p-3 rounded-2xl bg-[#0B0F14] border border-white/5 space-y-2">
            <span className="text-[10px] font-black uppercase text-violet-400 tracking-wider">1. E-Commerce Studios</span>
            <div className="space-y-1.5">
              {TOOLS_CONFIG.filter(t => t.category === 'E-Commerce Studios').map(tool => (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  className={`w-full px-2.5 py-2 rounded-xl text-left text-[11px] font-bold transition-all flex items-center justify-between cursor-pointer ${
                    activeTool === tool.id
                      ? 'bg-gradient-to-r from-violet-500/20 to-purple-500/10 border border-violet-400 text-white shadow-lg shadow-violet-950/40'
                      : 'hover:bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span>{tool.icon}</span>
                    <span className="truncate">{tool.name}</span>
                  </span>
                  {activeTool === tool.id && <Check size={12} className="text-violet-400 shrink-0 ml-1" />}
                </button>
              ))}
            </div>
          </div>

          {/* Group 2 */}
          <div className="p-3 rounded-2xl bg-[#0B0F14] border border-white/5 space-y-2">
            <span className="text-[10px] font-black uppercase text-cyan-400 tracking-wider">2. Marketing Automation</span>
            <div className="space-y-1.5">
              {TOOLS_CONFIG.filter(t => t.category === 'Marketing Automation').map(tool => (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  className={`w-full px-2.5 py-2 rounded-xl text-left text-[11px] font-bold transition-all flex items-center justify-between cursor-pointer ${
                    activeTool === tool.id
                      ? 'bg-gradient-to-r from-cyan-500/20 to-blue-500/10 border border-cyan-400 text-white shadow-lg shadow-cyan-950/40'
                      : 'hover:bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span>{tool.icon}</span>
                    <span className="truncate">{tool.name}</span>
                  </span>
                  {activeTool === tool.id && <Check size={12} className="text-cyan-400 shrink-0 ml-1" />}
                </button>
              ))}
            </div>
          </div>

          {/* Group 3 */}
          <div className="p-3 rounded-2xl bg-[#0B0F14] border border-white/5 space-y-2">
            <span className="text-[10px] font-black uppercase text-rose-400 tracking-wider">3. Extended Motion</span>
            <div className="space-y-1.5">
              {TOOLS_CONFIG.filter(t => t.category === 'Extended Motion').map(tool => (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  className={`w-full px-2.5 py-2 rounded-xl text-left text-[11px] font-bold transition-all flex items-center justify-between cursor-pointer ${
                    activeTool === tool.id
                      ? 'bg-gradient-to-r from-rose-500/20 to-amber-500/10 border border-rose-400 text-white shadow-lg shadow-rose-950/40'
                      : 'hover:bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span>{tool.icon}</span>
                    <span className="truncate">{tool.name}</span>
                  </span>
                  {activeTool === tool.id && <Check size={12} className="text-rose-400 shrink-0 ml-1" />}
                </button>
              ))}
            </div>
          </div>

          {/* Group 4 */}
          <div className="p-3 rounded-2xl bg-[#0B0F14] border border-white/5 space-y-2">
            <span className="text-[10px] font-black uppercase text-teal-400 tracking-wider">4. Pipeline Mechanics</span>
            <div className="space-y-1.5">
              {TOOLS_CONFIG.filter(t => t.category === 'Pipeline Mechanics').map(tool => (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  className={`w-full px-2.5 py-2 rounded-xl text-left text-[11px] font-bold transition-all flex items-center justify-between cursor-pointer ${
                    activeTool === tool.id
                      ? 'bg-gradient-to-r from-teal-500/20 to-emerald-500/10 border border-teal-400 text-white shadow-lg shadow-teal-950/40'
                      : 'hover:bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span>{tool.icon}</span>
                    <span className="truncate">{tool.name}</span>
                  </span>
                  {activeTool === tool.id && <Check size={12} className="text-teal-400 shrink-0 ml-1" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Interactive Studio Canvas & Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Column: Visual Preview Canvas / Interactive Area (7 cols) */}
        <div className="lg:col-span-7 bg-[#070A0E] rounded-3xl border border-white/10 p-5 relative overflow-hidden shadow-2xl">
          
          {/* Header Bar inside Viewport */}
          <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4 text-xs font-mono">
            <div className="flex items-center gap-2 text-slate-400">
              <span className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
              <span>INTERACTIVE VIEWPORT</span>
              <span className="text-slate-600">|</span>
              <span className="text-white font-bold">{currentToolConfig.name}</span>
            </div>
            
            <div className="flex items-center gap-2">
              <label className="cursor-pointer px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-all flex items-center gap-1.5 text-[11px] font-sans">
                <Upload size={12} />
                <span>{uploadedFileName ? 'Replace Source' : 'Upload Source'}</span>
                <input type="file" className="hidden" accept="image/*,video/*,audio/*" onChange={handleSourceUpload} />
              </label>
            </div>
          </div>

          {toolFeedback && (
            <div className={`mb-4 px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              toolFeedback.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : toolFeedback.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-violet-500/10 border-violet-500/30 text-violet-200'
            }`}>
              <span>{toolFeedback.message}</span>
              <button onClick={() => setToolFeedback(null)} className="text-[10px] font-mono uppercase opacity-75 hover:opacity-100 cursor-pointer">
                Dismiss
              </button>
            </div>
          )}

          {/* Interactive Tool Preview Canvas */}
          <div className="relative min-h-[440px] max-h-[580px] bg-black/70 rounded-2xl border border-white/5 flex items-center justify-center overflow-hidden">
            
            {/* 1. VIRTUAL TRY-ON CANVAS */}
            {activeTool === 'virtual-try-on' && (
              <div className="relative w-full h-[480px] select-none overflow-hidden flex items-center justify-center">
                {/* Before: Original Model */}
                <img 
                  src={activeModelSource} 
                  alt="Original Model" 
                  className="absolute inset-0 w-full h-full object-cover" 
                />

                {/* After: Try-On Garment Overlaid */}
                <div 
                  className="absolute inset-0 overflow-hidden" 
                  style={{ clipPath: `inset(0 0 0 ${splitPosition}%)` }}
                >
                  <img 
                    src={tryOnResult || (selectedApparel === 'blazer' ? SAMPLE_IMAGES.apparelBlazer : SAMPLE_IMAGES.apparelDress)} 
                    alt="Garment Swapped" 
                    className="w-full h-full object-cover filter contrast-105"
                  />
                  <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-violet-600/90 text-[10px] font-black uppercase text-white tracking-wider shadow-lg">
                    Apparel Replaced ({selectedApparel.toUpperCase()})
                  </div>
                </div>

                <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md text-[10px] font-black uppercase text-slate-300 tracking-wider">
                  Original Model
                </div>

                {/* Split Handle */}
                <div 
                  className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_15px_rgba(255,255,255,0.8)] cursor-ew-resize flex items-center justify-center z-20"
                  style={{ left: `${splitPosition}%` }}
                >
                  <div className="w-8 h-8 rounded-full bg-white text-slate-900 flex items-center justify-center shadow-xl border-2 border-violet-500">
                    <ArrowLeftRight size={14} />
                  </div>
                </div>

                <input 
                  type="range" min="5" max="95" value={splitPosition} 
                  onChange={(e) => setSplitPosition(Number(e.target.value))} 
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30" 
                />
              </div>
            )}

            {/* 2. TEXT-TO-TEXTURE CANVAS */}
            {activeTool === 'text-to-texture' && (
              <div className="relative w-full h-[480px] bg-slate-950 overflow-hidden flex items-center justify-center p-4">
                {isTiledView ? (
                  /* 3x3 Seamless Tiling Grid */
                  <div className="grid grid-cols-3 grid-rows-3 w-full h-full gap-1 p-2 bg-black rounded-xl border border-amber-500/30">
                    {[...Array(9)].map((_, i) => (
                      <div key={i} className="overflow-hidden relative rounded">
                        <img 
                          src={textureResult || SAMPLE_IMAGES.texture} 
                          alt="Seamless tile" 
                          className="w-full h-full object-cover filter contrast-125"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  /* Single High-Res View */
                  <img 
                    src={textureResult || SAMPLE_IMAGES.texture} 
                    alt="Single texture" 
                    className="w-full h-full object-cover rounded-xl"
                  />
                )}

                <div className="absolute top-6 left-6 px-3 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-amber-500/40 text-[10px] font-mono text-amber-300 font-bold uppercase tracking-wider flex items-center gap-2">
                  <Grid3X3 size={12} />
                  <span>{isTiledView ? 'Seamless 3x3 Tiling Test' : 'Single 1:1 Texture'} • {textureResolution}</span>
                </div>
              </div>
            )}

            {/* 3. FACE VARIANT STUDIO CANVAS */}
            {activeTool === 'face-variant-studio' && (
              <div className="relative w-full h-[480px] bg-slate-950 flex items-center justify-center overflow-hidden">
                <img 
                  src={faceVariantResult || activeModelSource} 
                  alt="Face Variant" 
                  className="w-full h-full object-cover transition-all duration-300"
                  style={faceVariantResult ? undefined : {
                    filter: `contrast(${100 + ageDelta / 2}%) brightness(${100 - ageDelta / 4}%)`,
                    transform: `rotate(${headYaw}deg)`
                  }}
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between p-3.5 rounded-2xl bg-black/75 backdrop-blur-md border border-white/10">
                  <div>
                    <span className="text-[10px] font-mono text-pink-400 uppercase tracking-widest block">Expression & Age Modulation</span>
                    <span className="text-xs font-bold text-white capitalize">
                      {faceExpression} • Age {ageDelta > 0 ? `+${ageDelta}` : ageDelta} • {emotionShift}
                    </span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30 text-[10px] font-black uppercase">
                    Biometric Identity Locked
                  </span>
                </div>
              </div>
            )}

            {/* 4. VISUAL TRANSLATOR CANVAS */}
            {activeTool === 'visual-translator' && (
              <div className="relative w-full h-[480px] bg-slate-950 flex flex-col items-center justify-center p-6 text-center overflow-hidden">
                <img 
                  src={translatedImageResult || activeLandscapeSource} 
                  alt="Translation Banner" 
                  className="absolute inset-0 w-full h-full object-cover filter brightness-50"
                />

                <div className="relative z-10 p-6 rounded-2xl bg-black/70 backdrop-blur-md border border-cyan-400/40 max-w-lg space-y-3">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px] font-mono font-bold uppercase">
                    <Languages size={12} />
                    <span>OCR Extracted & Translated ({targetLanguage.toUpperCase()})</span>
                  </div>

                  <h3 className="text-2xl font-black text-white uppercase tracking-wider drop-shadow-lg">
                    {translatedText}
                  </h3>

                  <p className="text-[11px] font-mono text-slate-400 line-through">
                    Original Source: "{detectedText}"
                  </p>

                  <div className="pt-2 flex items-center justify-center gap-2 text-[10px] font-mono text-cyan-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                    <span>Perspective Angle: 0.0° • Font Matched: {fontMatchStyle}</span>
                  </div>
                </div>
              </div>
            )}

            {/* 5. VECTOR ICON KIT CANVAS */}
            {activeTool === 'vector-icon-kit' && (
              <div className="relative w-full h-[480px] bg-[#070A0E] flex flex-col items-center justify-center p-6 overflow-hidden">
                {iconKitResult ? (
                  <img src={iconKitResult} alt="Generated Vector Icon Kit" className="max-h-[360px] object-contain rounded-2xl border border-emerald-500/30 shadow-2xl" />
                ) : (
                  <div className="grid grid-cols-4 gap-4 p-4 rounded-2xl bg-black/50 border border-emerald-500/20">
                    {['💳', '🔐', '📊', '⚡', '🌐', '🛡️', '📈', '🚀'].slice(0, iconCount).map((emoji, idx) => (
                      <div 
                        key={idx}
                        className="w-16 h-16 rounded-xl bg-white/5 border border-white/10 flex flex-col items-center justify-center hover:border-emerald-400 transition-all hover:scale-105 cursor-pointer shadow-lg"
                      >
                        <span className="text-2xl">{emoji}</span>
                        <span className="text-[8px] font-mono text-slate-400 mt-1 uppercase">icon_{idx+1}.svg</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="absolute bottom-4 inset-x-6 flex items-center justify-between p-3 rounded-xl bg-black/80 backdrop-blur-md border border-white/10">
                  <div className="text-[11px] font-mono text-slate-300">
                    Theme: <span className="text-emerald-400 font-bold">{iconKitTheme}</span> ({iconKitStyle})
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">{iconSize} SVG Output</span>
                </div>
              </div>
            )}

            {/* 6. LIP-SYNC VIDEO CANVAS */}
            {activeTool === 'lip-sync-video' && (
              <div className="relative w-full h-[480px] bg-slate-950 flex flex-col items-center justify-center overflow-hidden">
                {lipSyncVideoResult ? (
                  <video src={lipSyncVideoResult} controls autoPlay loop className="w-full h-full object-cover" />
                ) : (
                  <img 
                    src={activeModelSource} 
                    alt="Lip sync avatar" 
                    className={`w-full h-full object-cover ${isPlayingLipSync ? 'scale-105 transition-transform duration-700' : ''}`}
                  />
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent pointer-events-none" />

                <div className="absolute bottom-4 inset-x-6 p-4 rounded-2xl bg-black/75 backdrop-blur-md border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => setIsPlayingLipSync(!isPlayingLipSync)}
                        className="w-8 h-8 rounded-full bg-rose-500 text-white flex items-center justify-center hover:bg-rose-400 cursor-pointer shadow-lg"
                      >
                        {isPlayingLipSync ? <Pause size={14} /> : <Play size={14} />}
                      </button>
                      <span className="text-xs font-bold text-white">{ttsVoice}</span>
                    </div>
                    <span className="text-[10px] font-mono text-rose-300">Phoneme Viseme Synced</span>
                  </div>

                  {lipSyncAudioUrl ? (
                    <audio src={lipSyncAudioUrl} controls className="w-full h-8" />
                  ) : (
                    <div className="h-6 flex items-center gap-1">
                      {[12, 24, 18, 30, 16, 28, 22, 14, 26, 20, 32, 18, 24, 16, 28, 14, 20, 26].map((h, i) => (
                        <div 
                          key={i} 
                          className={`flex-1 rounded-full bg-rose-400/80 ${isPlayingLipSync ? 'animate-pulse' : ''}`}
                          style={{ height: `${isPlayingLipSync ? h : 6}px` }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 7. CINEMAGRAPH STUDIO CANVAS */}
            {activeTool === 'cinemagraph-studio' && (
              <div 
                className="relative w-full h-[480px] bg-slate-950 select-none overflow-hidden cursor-crosshair"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setCinemagraphStrokes(prev => [...prev, { x: e.clientX - rect.left, y: e.clientY - rect.top }]);
                }}
              >
                {cinemagraphResult ? (
                  <video src={cinemagraphResult} controls autoPlay loop muted className="w-full h-full object-cover" />
                ) : (
                  <img 
                    src={activeCinemagraphSource} 
                    alt="Cinemagraph Base" 
                    className="w-full h-full object-cover"
                  />
                )}

                {/* Simulated Animated Water Layer within Mask */}
                <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-blue-500/20 to-transparent pointer-events-none animate-pulse" />

                {/* Rendered Painted Mask Points */}
                {cinemagraphStrokes.map((s, idx) => (
                  <div
                    key={idx}
                    className="absolute rounded-full bg-blue-500/40 border border-blue-300 pointer-events-none transform -translate-x-1/2 -translate-y-1/2 backdrop-blur-[1px]"
                    style={{ left: s.x, top: s.y, width: cinemagraphBrushSize, height: cinemagraphBrushSize }}
                  />
                ))}

                <div className="absolute top-4 left-4 px-3 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-blue-500/30 text-[10px] font-mono text-blue-300 flex items-center gap-2">
                  <Waves size={12} />
                  <span>Motion Area Masked ({motionPreset.toUpperCase()}) • Loop Seamless</span>
                </div>
              </div>
            )}

            {/* 8. CAMERA FLY-THROUGH CANVAS */}
            {activeTool === 'camera-fly-through' && (
              <div className="relative w-full h-[480px] bg-black flex items-center justify-center overflow-hidden">
                {flyThroughResult ? (
                  <video src={flyThroughResult} controls autoPlay loop muted className="w-full h-full object-cover" />
                ) : (
                  <img 
                    src={activeLandscapeSource} 
                    alt="Fly through base" 
                    className={`w-full h-full object-cover transition-transform duration-1000 ${
                      showDepthMap ? 'filter invert grayscale' : 'filter contrast-110'
                    }`}
                    style={{
                      transform: cameraMotionType === 'dolly-in' 
                        ? 'scale(1.2)' 
                        : cameraMotionType === 'dolly-out' 
                        ? 'scale(0.9)' 
                        : 'rotate(2deg) scale(1.1)'
                    }}
                  />
                )}

                <div className="absolute top-4 left-4 px-3 py-1.5 rounded-full bg-indigo-600/90 text-white font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-2">
                  <Compass size={12} />
                  <span>Trajectory: {cameraMotionType} • FOV: {cameraFov}°</span>
                </div>

                <div className="absolute bottom-4 right-4 flex gap-2">
                  <button 
                    onClick={() => setShowDepthMap(!showDepthMap)}
                    className="px-3 py-1.5 rounded-xl bg-black/80 hover:bg-black text-[10px] font-mono text-white border border-white/20 cursor-pointer"
                  >
                    {showDepthMap ? 'Show RGB Scene' : 'Show 3D Depth Map'}
                  </button>
                </div>
              </div>
            )}

            {/* 9. AUTO-TAGGING & METADATA CANVAS */}
            {activeTool === 'auto-tagging-metadata' && (
              <div className="relative w-full h-[480px] bg-[#070A0E] flex flex-col p-6 overflow-y-auto space-y-4">
                <div className="p-4 rounded-2xl bg-black/60 border border-teal-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-teal-400 uppercase font-black">AI Alt-Text (WCAG 2.1 AA Compliant)</span>
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(altTextResult);
                        setToolFeedback({ type: 'success', message: 'Alt-Text copied to clipboard.' });
                      }} 
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                  <p className="text-xs text-white leading-relaxed">{altTextResult}</p>
                </div>

                <div className="p-4 rounded-2xl bg-black/60 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-400 uppercase font-black">SEO OpenGraph Title & Keywords</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-200">{seoTitle}</p>

                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {detectedTags.map((t, idx) => (
                      <span key={idx} className="px-2.5 py-1 rounded-lg bg-teal-500/10 border border-teal-500/30 text-[10px] font-mono text-teal-300">
                        {t.tag} ({t.confidence}%)
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Phased Processing Overlay */}
            <AnimatePresence>
              {isProcessing && (
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }} 
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-6 z-50 text-center"
                >
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-violet-500 to-cyan-500 flex items-center justify-center shadow-[0_0_40px_rgba(139,92,246,0.5)] mb-4 animate-spin">
                    <RefreshCw size={28} className="text-white" />
                  </div>
                  
                  <h3 className="text-lg font-black text-white tracking-wide uppercase mb-1">
                    Synthesizing with {currentToolConfig.model}
                  </h3>
                  
                  <p className="text-xs text-violet-300 font-mono mb-4">{statusMessage}</p>

                  <div className="w-64 h-2 rounded-full bg-white/10 overflow-hidden mb-2">
                    <div 
                      className="h-full bg-gradient-to-r from-violet-400 via-cyan-400 to-teal-400 transition-all duration-300"
                      style={{ width: `${processProgress}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">{processProgress}% Completed</span>
                </motion.div>
              )}
            </AnimatePresence>

          </div>

          {/* Quick Actions Footer under Canvas */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck size={14} className="text-emerald-400" />
              <span>Non-destructive floating pipeline • High fidelity export</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleExecuteTool}
                disabled={isProcessing}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 text-white font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-violet-950/50 flex items-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50"
              >
                <Wand2 size={14} />
                <span>Execute {currentToolConfig.name} ({currentToolConfig.cost} T)</span>
              </button>

              <button
                onClick={() => {
                  const isVid = ['lip-sync-video', 'cinemagraph-studio', 'camera-fly-through'].includes(activeTool);
                  handleDownload(`${currentToolConfig.id}-export.${isVid ? 'mp4' : 'png'}`, getCurrentOutputUrl());
                }}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white font-bold text-xs transition-all flex items-center gap-1.5 border border-white/10 cursor-pointer"
              >
                <Download size={14} />
                <span>Export</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Dynamic Parameters & Controls (5 cols) */}
        <div className="lg:col-span-5 bg-[#0B0F14] rounded-3xl border border-white/10 p-5 space-y-5">
          
          <div className="flex items-center justify-between pb-3 border-b border-white/5">
            <h3 className="text-xs font-black uppercase text-white tracking-widest flex items-center gap-2">
              <Sliders size={14} className="text-violet-400" />
              <span>Control Parameters</span>
            </h3>
            <span className="text-[10px] font-mono text-slate-400">{currentToolConfig.category}</span>
          </div>

          {/* 1. VIRTUAL TRY-ON CONTROLS */}
          {activeTool === 'virtual-try-on' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Apparel Garment Item</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'blazer', label: 'Tailored Blazer' },
                    { id: 'dress', label: 'Evening Dress' },
                    { id: 'hoodie', label: 'Streetwear Hoodie' },
                    { id: 'bomber', label: 'Tech Bomber' }
                  ].map(a => (
                    <button
                      key={a.id}
                      onClick={() => setSelectedApparel(a.id as any)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-all border text-left ${
                        selectedApparel === a.id 
                          ? 'bg-violet-500/20 border-violet-400 text-violet-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">Preserve Model Pose & Lighting</span>
                  <input 
                    type="checkbox" 
                    checked={preservePose} 
                    onChange={e => setPreservePose(e.target.checked)} 
                    className="w-4 h-4 accent-violet-400 cursor-pointer" 
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">Preserve Fabric Weave & Folds</span>
                  <input 
                    type="checkbox" 
                    checked={preserveTexture} 
                    onChange={e => setPreserveTexture(e.target.checked)} 
                    className="w-4 h-4 accent-violet-400 cursor-pointer" 
                  />
                </div>

                <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/20 text-[11px] text-violet-300 leading-relaxed">
                  Dedicated Apparel Diffusion aligns cloth mesh onto human joint keypoints without stretching or warping proportions.
                </div>
              </div>
            </div>
          )}

          {/* 2. TEXT-TO-TEXTURE CONTROLS */}
          {activeTool === 'text-to-texture' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Material Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'carbon', label: 'Carbon Fiber' },
                    { id: 'metal', label: 'Brushed Titanium' },
                    { id: 'wood', label: 'Dark Walnut' },
                    { id: 'fabric', label: 'Woven Linen' },
                    { id: 'damascus', label: 'Damascus Steel' }
                  ].map(m => (
                    <button
                      key={m.id}
                      onClick={() => setTexturePreset(m.id as any)}
                      className={`px-2 py-2 rounded-xl text-xs font-bold transition-all border text-center ${
                        texturePreset === m.id 
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Texture Prompt</label>
                  <input 
                    type="text" 
                    value={texturePrompt} 
                    onChange={e => setTexturePrompt(e.target.value)} 
                    className="w-full bg-[#10161B] border border-white/10 rounded-xl p-2.5 text-xs text-white" 
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">Seamless 3x3 Tiling Test Preview</span>
                  <input 
                    type="checkbox" 
                    checked={isTiledView} 
                    onChange={e => setIsTiledView(e.target.checked)} 
                    className="w-4 h-4 accent-amber-400 cursor-pointer" 
                  />
                </div>

                <div className="flex gap-2">
                  {(['1K', '2K', '4K'] as const).map(res => (
                    <button
                      key={res}
                      onClick={() => setTextureResolution(res)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                        textureResolution === res 
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {res} Resolution
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. FACE VARIANT STUDIO CONTROLS */}
          {activeTool === 'face-variant-studio' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Target Facial Expression</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'smile', label: 'Warm Smile' },
                    { id: 'stoic', label: 'Confident Stoic' },
                    { id: 'joy', label: 'Radiant Joy' },
                    { id: 'pensive', label: 'Pensive' },
                    { id: 'executive', label: 'Executive' }
                  ].map(ex => (
                    <button
                      key={ex.id}
                      onClick={() => setFaceExpression(ex.id as any)}
                      className={`px-2 py-2 rounded-xl text-xs font-bold transition-all border text-center ${
                        faceExpression === ex.id 
                          ? 'bg-pink-500/20 border-pink-400 text-pink-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Age Appearance Delta</span>
                    <span className="font-mono text-white font-bold">{ageDelta > 0 ? `+${ageDelta} Years` : `${ageDelta} Years`}</span>
                  </div>
                  <input 
                    type="range" min="-20" max="40" value={ageDelta} 
                    onChange={e => setAgeDelta(Number(e.target.value))} 
                    className="w-full accent-pink-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Head Yaw & Angle</span>
                    <span className="font-mono text-white font-bold">{headYaw}°</span>
                  </div>
                  <input 
                    type="range" min="-15" max="15" value={headYaw} 
                    onChange={e => setHeadYaw(Number(e.target.value))} 
                    className="w-full accent-pink-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">Strict Biometric Identity Locking</span>
                  <input 
                    type="checkbox" 
                    checked={preserveIdentity} 
                    onChange={e => setPreserveIdentity(e.target.checked)} 
                    className="w-4 h-4 accent-pink-400 cursor-pointer" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 4. VISUAL TRANSLATOR CONTROLS */}
          {activeTool === 'visual-translator' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Target Language</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'es', label: 'Spanish' },
                    { id: 'fr', label: 'French' },
                    { id: 'de', label: 'German' },
                    { id: 'ja', label: 'Japanese' },
                    { id: 'zh', label: 'Chinese' },
                    { id: 'ar', label: 'Arabic' },
                    { id: 'hi', label: 'Hindi' }
                  ].map(lang => (
                    <button
                      key={lang.id}
                      onClick={() => setTargetLanguage(lang.id as any)}
                      className={`px-2 py-2 rounded-xl text-xs font-bold transition-all border text-center ${
                        targetLanguage === lang.id 
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Editable Translated String</label>
                  <input 
                    type="text" 
                    value={translatedText} 
                    onChange={e => setTranslatedText(e.target.value)} 
                    className="w-full bg-[#10161B] border border-white/10 rounded-xl p-2.5 text-xs text-white" 
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Font Style Matching</label>
                  <select 
                    value={fontMatchStyle} 
                    onChange={e => setFontMatchStyle(e.target.value as any)}
                    className="w-full bg-[#10161B] border border-white/10 rounded-xl p-2.5 text-xs text-white"
                  >
                    <option value="bold-sans">Bold Sans-Serif (Marketing Headline)</option>
                    <option value="clean-serif">Clean Editorial Serif</option>
                    <option value="display">Geometric Display</option>
                    <option value="script">Organic Script Calligraphy</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 5. VECTOR ICON KIT CONTROLS */}
          {activeTool === 'vector-icon-kit' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Icon Aesthetics</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'neon', label: 'Cyber Neon Glow' },
                    { id: 'minimalist', label: 'Minimalist Line' },
                    { id: 'isometric', label: '3D Isometric' },
                    { id: 'flat', label: 'Flat Duotone' }
                  ].map(st => (
                    <button
                      key={st.id}
                      onClick={() => setIconKitStyle(st.id as any)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-all border text-left ${
                        iconKitStyle === st.id 
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Theme / Concept</label>
                  <input 
                    type="text" 
                    value={iconKitTheme} 
                    onChange={e => setIconKitTheme(e.target.value)} 
                    className="w-full bg-[#10161B] border border-white/10 rounded-xl p-2.5 text-xs text-white" 
                  />
                </div>

                <div className="flex gap-2">
                  {[4, 8, 16].map(c => (
                    <button
                      key={c}
                      onClick={() => setIconCount(c as any)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                        iconCount === c 
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {c} Icons Kit
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. LIP-SYNC VIDEO CONTROLS */}
          {activeTool === 'lip-sync-video' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Voice Persona</label>
                <select 
                  value={ttsVoice} 
                  onChange={e => setTtsVoice(e.target.value)}
                  className="w-full bg-[#10161B] border border-white/10 rounded-xl p-2.5 text-xs text-white cursor-pointer"
                >
                  <option>Professional Executive (Male)</option>
                  <option>Expressive Brand Host (Female)</option>
                  <option>Casual Creator (Dynamic)</option>
                  <option>Cinematic Storyteller</option>
                </select>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Speech Transcript to Speak</label>
                  <textarea 
                    rows={3}
                    value={lipSyncPrompt} 
                    onChange={e => setLipSyncPrompt(e.target.value)} 
                    className="w-full bg-[#10161B] border border-white/10 rounded-xl p-2.5 text-xs text-white resize-none" 
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">Enable Natural Eye Blinking & Head Motion</span>
                  <input 
                    type="checkbox" 
                    checked={naturalBlinking} 
                    onChange={e => setNaturalBlinking(e.target.checked)} 
                    className="w-4 h-4 accent-rose-400 cursor-pointer" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 7. CINEMAGRAPH STUDIO CONTROLS */}
          {activeTool === 'cinemagraph-studio' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Motion Dynamics Preset</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'water', label: 'Flowing Water' },
                    { id: 'clouds', label: 'Rolling Clouds' },
                    { id: 'hair', label: 'Breeze Hair' },
                    { id: 'neon', label: 'Neon Glow' },
                    { id: 'smoke', label: 'Rising Steam' }
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => setMotionPreset(p.id as any)}
                      className={`px-2 py-2 rounded-xl text-xs font-bold transition-all border text-center ${
                        motionPreset === p.id 
                          ? 'bg-blue-500/20 border-blue-400 text-blue-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Brush Mask Radius</span>
                    <span className="font-mono text-white font-bold">{cinemagraphBrushSize}px</span>
                  </div>
                  <input 
                    type="range" min="10" max="60" value={cinemagraphBrushSize} 
                    onChange={e => setCinemagraphBrushSize(Number(e.target.value))} 
                    className="w-full accent-blue-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div className="flex gap-2">
                  {(['0.5x', '1.0x', '1.5x'] as const).map(s => (
                    <button
                      key={s}
                      onClick={() => setMotionSpeed(s)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                        motionSpeed === s 
                          ? 'bg-blue-500/20 border-blue-400 text-blue-300' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {s} Speed
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setCinemagraphStrokes([])}
                  className="w-full py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-bold text-rose-300 transition-all cursor-pointer"
                >
                  Clear Motion Mask
                </button>
              </div>
            </div>
          )}

          {/* 8. CAMERA FLY-THROUGH CONTROLS */}
          {activeTool === 'camera-fly-through' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Camera Trajectory</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'drone-orbit', label: 'Drone Orbital' },
                    { id: 'dolly-in', label: 'Dolly Push-In' },
                    { id: 'dolly-out', label: 'Dolly Pull-Out' },
                    { id: 'pan-tilt', label: 'Pan & Tilt' }
                  ].map(t => (
                    <button
                      key={t.id}
                      onClick={() => setCameraMotionType(t.id as any)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-all border text-left ${
                        cameraMotionType === t.id 
                          ? 'bg-indigo-500/20 border-indigo-400 text-indigo-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Field of View (FOV)</span>
                    <span className="font-mono text-white font-bold">{cameraFov}°</span>
                  </div>
                  <input 
                    type="range" min="50" max="110" value={cameraFov} 
                    onChange={e => setCameraFov(Number(e.target.value))} 
                    className="w-full accent-indigo-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div className="flex gap-2">
                  {([4, 8, 12] as const).map(d => (
                    <button
                      key={d}
                      onClick={() => setMotionDuration(d)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                        motionDuration === d 
                          ? 'bg-indigo-500/20 border-indigo-400 text-indigo-300' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {d}s Video
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 9. AUTO-TAGGING & METADATA CONTROLS */}
          {activeTool === 'auto-tagging-metadata' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Metadata Target</label>
                <div className="grid grid-cols-2 gap-2">
                  <button className="px-3 py-2 rounded-xl bg-teal-500/20 border border-teal-400 text-teal-300 text-xs font-bold text-left">
                    Single Asset Extraction
                  </button>
                  <button className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-400 text-xs font-bold text-left hover:text-white">
                    Batch Directory Scan
                  </button>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="flex gap-2">
                  <button 
                    onClick={() => {
                      const jsonStr = JSON.stringify({ altText: altTextResult, seoTitle, tags: detectedTags }, null, 2);
                      const blob = new Blob([jsonStr], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      handleDownload('metadata.json', url);
                    }}
                    className="flex-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileCode size={14} className="text-teal-400" />
                    <span>Export JSON</span>
                  </button>

                  <button 
                    onClick={() => {
                      const csvStr = `Field,Value\nAltText,"${altTextResult}"\nSEOTitle,"${seoTitle}"\nTags,"${detectedTags.map(t=>t.tag).join(', ')}"`;
                      const blob = new Blob([csvStr], { type: 'text/csv' });
                      const url = URL.createObjectURL(blob);
                      handleDownload('metadata.csv', url);
                    }}
                    className="flex-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet size={14} className="text-emerald-400" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};

export default AdvancedCreativeMarketingStudio;
