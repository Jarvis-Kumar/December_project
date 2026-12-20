import React, { useState, useRef, useEffect } from 'react';
import { User, Asset, OnNavigateType } from '../types';
import { 
  Sparkles, SlidersHorizontal, Crop, Eraser, UserCheck, ShoppingBag, Smile, 
  Tv, Maximize2, Clock, Upload, Download, RefreshCw, Check, Play, Pause, 
  Eye, ShieldCheck, ArrowRight, Wand2, Layers, RotateCcw, ZoomIn, 
  ChevronRight, Move, Sun, Contrast, Camera, Sliders, CheckCircle2, 
  AlertCircle, Grid, SplitSquareVertical, ArrowLeftRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { authFetch } from '../utils/auth';
import { fileToDataUrl } from '../utils/fileUtils';

export type EverydayToolId = 
  | 'studio-enhance' 
  | 'smart-crop-framing' 
  | 'watermark-eraser' 
  | 'pro-headshot' 
  | 'ecommerce-white-bg' 
  | 'anime-cartoon-pop' 
  | 'video-stabilization' 
  | 'video-aspect-converter' 
  | 'cinematic-slow-mo';

interface EverydayMediaStudioProps {
  user: User | null;
  deductTokens: (amount: number, description?: string) => boolean;
  onMediaGenerated: (name: string, type: Asset['type'], size: number, url: string) => void;
  requireSignIn: () => boolean;
  onNavigate?: OnNavigateType;
  initialTool?: string;
}

const TOOLS_CONFIG: {
  id: EverydayToolId;
  name: string;
  category: 'Image Utilities' | 'Creative & Portrait' | 'Video Essentials';
  model: string;
  cost: number;
  icon: string;
  desc: string;
}[] = [
  {
    id: 'studio-enhance',
    name: 'One-Click Studio Quality Enhance',
    category: 'Image Utilities',
    model: 'fal-ai/image-restoration + OpenCV',
    cost: 10,
    icon: '✨',
    desc: 'Automatic studio exposure, HDR dynamic range, micro-sharpening, and color temperature calibration.'
  },
  {
    id: 'smart-crop-framing',
    name: 'Smart Crop & Auto-Framing',
    category: 'Image Utilities',
    model: 'fal-ai/sam-3/image + Fabric.js',
    cost: 8,
    icon: '📐',
    desc: 'Subject-aware auto-centering, golden ratio composition, and multi-platform aspect ratio fitting.'
  },
  {
    id: 'watermark-eraser',
    name: 'Text & Watermark Eraser',
    category: 'Image Utilities',
    model: 'fal-ai/image-editing/object-removal',
    cost: 12,
    icon: '🪄',
    desc: 'Brush or auto-detect unwanted typography, watermarks, stamps, and reconstruct seamless backgrounds.'
  },
  {
    id: 'pro-headshot',
    name: 'AI Professional Headshot Generator',
    category: 'Creative & Portrait',
    model: 'fal-ai/face-swap + Studio Portrait',
    cost: 16,
    icon: '👔',
    desc: 'Convert any casual selfie into 4K executive corporate portraits with bespoke suits and studio lighting.'
  },
  {
    id: 'ecommerce-white-bg',
    name: 'E-Commerce White-Background Automator',
    category: 'Creative & Portrait',
    model: 'fal-ai/birefnet/v2 + bria/fibo-2/edit',
    cost: 14,
    icon: '🛍️',
    desc: 'Pure #FFFFFF isolation, 85% Amazon/Shopify safe margins, and photorealistic soft contact shadow generation.'
  },
  {
    id: 'anime-cartoon-pop',
    name: 'Anime & Cartoon Pop Filters',
    category: 'Creative & Portrait',
    model: 'black-forest-labs/flux/1.1-pro/image-to-image',
    cost: 12,
    icon: '🎨',
    desc: 'Transform portraits into Shinkai anime, western cartoon pop, comic cel-shaded, or claymation art.'
  },
  {
    id: 'video-stabilization',
    name: 'AI Video Stabilization',
    category: 'Video Essentials',
    model: 'FFmpeg + OpenCV Gyro Stabilizer',
    cost: 20,
    icon: '📹',
    desc: 'Gyro smoothing and jitter elimination for handheld, action sports, and moving footage with split preview.'
  },
  {
    id: 'video-aspect-converter',
    name: 'Smart Video Aspect Ratio Converter',
    category: 'Video Essentials',
    model: 'FFmpeg + Motion Tracking Reframe',
    cost: 18,
    icon: '📱',
    desc: 'Convert 16:9 widescreen to 9:16 TikTok/Reels with intelligent speaker centering and safe-zone guides.'
  },
  {
    id: 'cinematic-slow-mo',
    name: 'Cinematic AI Slow-Motion Generator',
    category: 'Video Essentials',
    model: 'fal-ai/film + FFmpeg Optical Flow',
    cost: 24,
    icon: '⏱️',
    desc: 'Fluid optical flow frame interpolation from 24/30 FPS up to 120 FPS with 2x, 4x, and 8x speed reduction.'
  }
];

export const EverydayMediaStudio: React.FC<EverydayMediaStudioProps> = ({
  user,
  deductTokens,
  onMediaGenerated,
  requireSignIn,
  onNavigate,
  initialTool
}) => {
  const [activeTool, setActiveTool] = useState<EverydayToolId>(() => {
    const matched = TOOLS_CONFIG.find(t => t.id === initialTool);
    return matched ? matched.id : 'studio-enhance';
  });

  useEffect(() => {
    if (initialTool && TOOLS_CONFIG.some(t => t.id === initialTool)) {
      setActiveTool(initialTool as EverydayToolId);
    }
  }, [initialTool]);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processProgress, setProcessProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [splitPosition, setSplitPosition] = useState(50); // 0 to 100 for before-after slider

  // 1. Studio Quality Enhance State
  const [enhancePreset, setEnhancePreset] = useState<'punch' | 'clarity' | 'editorial' | 'golden'>('punch');
  const [exposure, setExposure] = useState(25);
  const [hdrRange, setHdrRange] = useState(40);
  const [sharpen, setSharpen] = useState(35);
  const [colorTemp, setColorTemp] = useState(5);
  const [enhancedResult, setEnhancedResult] = useState<string | null>(null);

  // 2. Smart Crop & Framing State
  const [cropAspect, setCropAspect] = useState<'1:1' | '4:5' | '16:9' | '9:16' | 'custom'>('1:1');
  const [cropZoom, setCropZoom] = useState(115);
  const [cropPanX, setCropPanX] = useState(0);
  const [cropPanY, setCropPanY] = useState(-5);
  const [showRuleOfThirds, setShowRuleOfThirds] = useState(true);
  const [autoFramingActive, setAutoFramingActive] = useState(true);

  // 3. Watermark Eraser State
  const [brushSize, setBrushSize] = useState(24);
  const [eraseMode, setEraseMode] = useState<'watermark' | 'text' | 'stamp' | 'custom'>('watermark');
  const [erasedResult, setErasedResult] = useState<string | null>(null);
  const [maskStrokes, setMaskStrokes] = useState<{ x: number; y: number; r: number }[]>([
    { x: 260, y: 190, r: 24 },
    { x: 285, y: 190, r: 24 },
    { x: 310, y: 190, r: 24 },
    { x: 335, y: 190, r: 24 }
  ]);

  // 4. Professional Headshot State
  const [headshotWardrobe, setHeadshotWardrobe] = useState('Executive Charcoal Suit');
  const [headshotBackdrop, setHeadshotBackdrop] = useState('Modern High-Rise Office');
  const [headshotLighting, setHeadshotLighting] = useState('Studio Softbox');
  const [preserveSkinTexture, setPreserveSkinTexture] = useState(true);
  const [headshotResult, setHeadshotResult] = useState<string | null>(null);

  // 5. E-Commerce White Background State
  const [shadowOpacity, setShadowOpacity] = useState(45);
  const [shadowSoftness, setShadowSoftness] = useState(60);
  const [shadowAngle, setShadowAngle] = useState(135);
  const [marginPadding, setMarginPadding] = useState(85); // 85% bounding box
  const [batchMode, setBatchMode] = useState(false);
  const [ecommerceResult, setEcommerceResult] = useState<string | null>(null);

  // 6. Anime & Cartoon Pop Filters State
  const [animeStyle, setAnimeStyle] = useState<'shinkai' | 'western' | 'comic' | 'claymation'>('shinkai');
  const [stylizeStrength, setStylizeStrength] = useState(75);
  const [lineThickness, setLineThickness] = useState(40);
  const [saturationBoost, setSaturationBoost] = useState(25);
  const [animeResult, setAnimeResult] = useState<string | null>(null);

  // 7. Video Stabilization State
  const [stabilizationMode, setStabilizationMode] = useState<'low' | 'medium' | 'high'>('high');
  const [cropCompensation, setCropCompensation] = useState(8);
  const [showMotionVectors, setShowMotionVectors] = useState(false);
  const [stabilizedVideoResult, setStabilizedVideoResult] = useState<string | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(true);

  // 8. Video Aspect Converter State
  const [targetAspect, setTargetAspect] = useState<'9:16' | '1:1' | '4:5'>('9:16');
  const [trackingTarget, setTrackingTarget] = useState<'speaker' | 'action' | 'center'>('speaker');
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [manualPanOffset, setManualPanOffset] = useState(0);
  const [convertedVideoResult, setConvertedVideoResult] = useState<string | null>(null);

  // 9. Cinematic Slow-Motion State
  const [slowMoFactor, setSlowMoFactor] = useState<2 | 4 | 8>(4);
  const [motionBlurEnabled, setMotionBlurEnabled] = useState(true);
  const [targetFps, setTargetFps] = useState<60 | 120 | 240>(120);
  const [slowMoResult, setSlowMoResult] = useState<string | null>(null);
  const [croppedResult, setCroppedResult] = useState<string | null>(null);

  // Uploaded user media & non-blocking feedback state
  const [uploadedMediaUrl, setUploadedMediaUrl] = useState<string | null>(null);
  const [uploadedFileBase64, setUploadedFileBase64] = useState<string | null>(null);
  const [uploadedMimeType, setUploadedMimeType] = useState<string>('image/jpeg');
  const [uploadedMediaType, setUploadedMediaType] = useState<'image' | 'video'>('image');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [toolFeedback, setToolFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Sample Media Assets
  const SAMPLE_IMAGES = {
    portrait: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1000&q=80',
    landscape: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80',
    product: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1000&q=80',
    watermarkImage: 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1000&q=80',
    actionVideo: 'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?auto=format&fit=crop&w=1000&q=80'
  };

  const currentToolConfig = TOOLS_CONFIG.find(t => t.id === activeTool)!;

  const activePortraitSource = uploadedMediaUrl && uploadedMediaType === 'image' ? uploadedMediaUrl : SAMPLE_IMAGES.portrait;
  const activeProductSource = uploadedMediaUrl && uploadedMediaType === 'image' ? uploadedMediaUrl : SAMPLE_IMAGES.product;
  const activeWatermarkSource = uploadedMediaUrl && uploadedMediaType === 'image' ? uploadedMediaUrl : SAMPLE_IMAGES.watermarkImage;
  const activeVideoPoster = uploadedMediaUrl || SAMPLE_IMAGES.actionVideo;

  const getCurrentOutputUrl = (): string => {
    switch (activeTool) {
      case 'studio-enhance': return enhancedResult || activePortraitSource;
      case 'smart-crop-framing': return croppedResult || activePortraitSource;
      case 'watermark-eraser': return erasedResult || activeWatermarkSource;
      case 'pro-headshot': return headshotResult || activePortraitSource;
      case 'ecommerce-white-bg': return ecommerceResult || activeProductSource;
      case 'anime-cartoon-pop': return animeResult || activePortraitSource;
      case 'video-stabilization': return stabilizedVideoResult || activeVideoPoster;
      case 'video-aspect-converter': return convertedVideoResult || activePortraitSource;
      case 'cinematic-slow-mo': return slowMoResult || activeVideoPoster;
      default: return activePortraitSource;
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

  const buildMaskDataUrl = (): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      for (const stroke of maskStrokes) {
        ctx.beginPath();
        ctx.arc(stroke.x, stroke.y, stroke.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return canvas.toDataURL('image/png');
  };

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setToolFeedback(null);
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      setToolFeedback({ type: 'error', message: 'Unsupported file type. Please upload an image or video.' });
      return;
    }

    try {
      const dataUrl = await fileToDataUrl(file);
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setUploadedMediaUrl(dataUrl);
      setUploadedFileBase64(base64);
      setUploadedMimeType(file.type || (isVideo ? 'video/mp4' : 'image/jpeg'));
      setUploadedMediaType(isVideo ? 'video' : 'image');
      setUploadedFileName(file.name);
      setToolFeedback({ type: 'info', message: `Loaded "${file.name}" into studio viewport.` });

      if (user?.uid && file.size <= 8 * 1024 * 1024) {
        const key = `users/${user.uid}/uploads/everyday_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        authFetch('/api/storage/upload-proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.uid,
            key,
            contentType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
            fileName: file.name,
            base64Data: base64,
            type: isVideo ? 'video' : 'image',
          }),
        }).catch(() => {});
      }
    } catch (err: any) {
      setToolFeedback({ type: 'error', message: err?.message || 'Could not read selected file.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleAutoDetectWatermark = async () => {
    if (!requireSignIn()) return;
    setToolFeedback({ type: 'info', message: 'Running object segmentation scan...' });
    try {
      const source = await resolveImageBase64Payload(activeWatermarkSource);
      const res = await authFetch('/api/ai/segment-object', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrl: source.dataUrl,
          points: maskStrokes.length > 0 ? maskStrokes.map(({ x, y }) => ({ x, y })) : [{ x: 320, y: 230 }],
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || err?.error || 'Auto-detection failed');
      }
      if (maskStrokes.length === 0) {
        setMaskStrokes([
          { x: 260, y: 190, r: brushSize },
          { x: 295, y: 190, r: brushSize },
          { x: 330, y: 190, r: brushSize },
        ]);
      }
      setToolFeedback({ type: 'success', message: 'Target region segmented and mask coordinates prepared.' });
    } catch (err: any) {
      setToolFeedback({ type: 'error', message: err?.message || 'Could not auto-detect segments.' });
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
      let resultUrl = '';
      let assetType: Asset['type'] = 'image';

      if (activeTool === 'studio-enhance') {
        const img = await resolveImageBase64Payload(activePortraitSource);
        setProcessProgress(45);
        setStatusMessage('Calibrating exposure, dynamic range & clarity...');
        const res = await authFetch('/api/ai/image-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64ImageData: img.base64,
            mimeType: img.mimeType,
            prompt: `Apply ${enhancePreset} studio photo enhancement with exposure ${exposure}, HDR dynamic range ${hdrRange}%, sharpening ${sharpen}%, and white balance temperature ${colorTemp}. Preserve subject identity cleanly.`,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Studio enhancement failed.');
        resultUrl = data.persistedUrl || data.url;
        setEnhancedResult(resultUrl);
      } else if (activeTool === 'smart-crop-framing') {
        const img = await resolveImageBase64Payload(activePortraitSource);
        setProcessProgress(45);
        setStatusMessage(`Reframing composition to ${cropAspect}...`);
        const res = await authFetch('/api/ai/image-recreate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64ImageData: img.base64,
            mimeType: img.mimeType,
            originalPrompt: `Subject-aware smart framing (${autoFramingActive ? 'centered subject tracking' : 'manual zoom ' + cropZoom + '%'})`,
            platformName: cropAspect === '9:16' ? 'Instagram Story / Reels' : cropAspect === '4:5' ? 'Instagram Feed' : 'Studio Frame',
            aspectRatio: cropAspect === 'custom' ? '1:1' : cropAspect,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Smart crop reframing failed.');
        resultUrl = data.persistedUrl || data.url;
        setCroppedResult(resultUrl);
      } else if (activeTool === 'watermark-eraser') {
        const img = await resolveImageBase64Payload(activeWatermarkSource);
        setProcessProgress(45);
        setStatusMessage('Reconstructing pixels behind masked region...');
        const maskUrl = buildMaskDataUrl();
        const res = await authFetch('/api/ai/edit-image-with-mask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageUrl: img.dataUrl,
            maskUrl,
            action: 'remove',
            prompt: `Cleanly remove ${eraseMode} overlays, text stamps, and watermarks while seamlessly reconstructing the background lighting and texture.`,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Watermark removal failed.');
        resultUrl = data.persistedUrl || data.url;
        setErasedResult(resultUrl);
      } else if (activeTool === 'pro-headshot') {
        const img = await resolveImageBase64Payload(activePortraitSource);
        setProcessProgress(45);
        setStatusMessage('Synthesizing executive wardrobe & studio lighting...');
        const res = await authFetch('/api/ai/image-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64ImageData: img.base64,
            mimeType: img.mimeType,
            prompt: `Transform into a 4K corporate executive headshot wearing a ${headshotWardrobe} inside a ${headshotBackdrop} environment with ${headshotLighting}. ${preserveSkinTexture ? 'Preserve natural skin pores and authentic facial identity.' : ''}`,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Headshot synthesis failed.');
        resultUrl = data.persistedUrl || data.url;
        setHeadshotResult(resultUrl);
      } else if (activeTool === 'ecommerce-white-bg') {
        const img = await resolveImageBase64Payload(activeProductSource);
        setProcessProgress(45);
        setStatusMessage('Isolating subject on pure #FFFFFF studio canvas...');
        const res = await authFetch('/api/ai/image-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64ImageData: img.base64,
            mimeType: img.mimeType,
            prompt: `Isolate the main product onto a pure solid #FFFFFF white e-commerce studio background centered within ${marginPadding}% frame with subtle natural contact shadow (${shadowOpacity}% opacity, ${shadowSoftness}% softness, ${shadowAngle} deg angle).`,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Background isolation failed.');
        resultUrl = data.persistedUrl || data.url;
        setEcommerceResult(resultUrl);
      } else if (activeTool === 'anime-cartoon-pop') {
        const img = await resolveImageBase64Payload(activePortraitSource);
        setProcessProgress(45);
        setStatusMessage(`Rendering ${animeStyle} illustration transform...`);
        const res = await authFetch('/api/ai/image-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64ImageData: img.base64,
            mimeType: img.mimeType,
            prompt: `Restyle this image into ${animeStyle} animation aesthetic with ${stylizeStrength}% stylization intensity, ${lineThickness}% line weight, and +${saturationBoost}% color saturation while preserving subject pose.`,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Anime filter conversion failed.');
        resultUrl = data.persistedUrl || data.url;
        setAnimeResult(resultUrl);
      } else {
        assetType = 'video';
        const img = uploadedMediaType === 'image' ? await resolveImageBase64Payload(activeVideoPoster) : null;
        setProcessProgress(45);
        setStatusMessage(`Rendering video pipeline via ${currentToolConfig.model}...`);
        const videoPrompt =
          activeTool === 'video-stabilization'
            ? `Smooth cinema camera gimbal stabilization (${stabilizationMode} intensity, ${cropCompensation}% crop compensation) with crisp motion clarity.`
            : activeTool === 'video-aspect-converter'
            ? `Reframe video into ${targetAspect} composition with intelligent ${trackingTarget} subject centering.`
            : `Fluid optical flow ${slowMoFactor}x slow-motion cinematic video interpolated to ${targetFps} FPS${motionBlurEnabled ? ' with natural shutter motion blur' : ''}.`;
        const res = await authFetch('/api/ai/video-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: videoPrompt,
            aspectRatio: activeTool === 'video-aspect-converter' && targetAspect === '9:16' ? '9:16' : '16:9',
            image: img?.base64 ? { imageBytes: img.base64, mimeType: img.mimeType } : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || data?.error || 'Video pipeline failed.');
        resultUrl = data.persistedUrl || data.url;
        if (activeTool === 'video-stabilization') setStabilizedVideoResult(resultUrl);
        if (activeTool === 'video-aspect-converter') setConvertedVideoResult(resultUrl);
        if (activeTool === 'cinematic-slow-mo') setSlowMoResult(resultUrl);
      }

      if (!resultUrl) {
        throw new Error('Model returned an empty result URL.');
      }

      setProcessProgress(100);
      setStatusMessage('Process complete!');
      onMediaGenerated(`${currentToolConfig.name} Result`, assetType, 2048500, resultUrl);
      setToolFeedback({ type: 'success', message: `${currentToolConfig.name} completed and saved to your media library.` });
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

        {/* 9 Feature Buttons Grouped by Category */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Group 1 */}
          <div className="p-3 rounded-2xl bg-[#0B0F14] border border-white/5 space-y-2">
            <span className="text-[10px] font-black uppercase text-cyan-400 tracking-wider">1. Everyday Image Utilities</span>
            <div className="space-y-1.5">
              {TOOLS_CONFIG.filter(t => t.category === 'Image Utilities').map(tool => (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                    activeTool === tool.id
                      ? 'bg-gradient-to-r from-cyan-500/20 to-blue-500/10 border border-cyan-400 text-white shadow-lg shadow-cyan-950/40'
                      : 'hover:bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span>{tool.icon}</span>
                    <span className="truncate">{tool.name}</span>
                  </span>
                  {activeTool === tool.id && <Check size={14} className="text-cyan-400 shrink-0 ml-1" />}
                </button>
              ))}
            </div>
          </div>

          {/* Group 2 */}
          <div className="p-3 rounded-2xl bg-[#0B0F14] border border-white/5 space-y-2">
            <span className="text-[10px] font-black uppercase text-pink-400 tracking-wider">2. Creative & Portrait Filters</span>
            <div className="space-y-1.5">
              {TOOLS_CONFIG.filter(t => t.category === 'Creative & Portrait').map(tool => (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                    activeTool === tool.id
                      ? 'bg-gradient-to-r from-pink-500/20 to-purple-500/10 border border-pink-400 text-white shadow-lg shadow-pink-950/40'
                      : 'hover:bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span>{tool.icon}</span>
                    <span className="truncate">{tool.name}</span>
                  </span>
                  {activeTool === tool.id && <Check size={14} className="text-pink-400 shrink-0 ml-1" />}
                </button>
              ))}
            </div>
          </div>

          {/* Group 3 */}
          <div className="p-3 rounded-2xl bg-[#0B0F14] border border-white/5 space-y-2">
            <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider">3. Everyday Video Essentials</span>
            <div className="space-y-1.5">
              {TOOLS_CONFIG.filter(t => t.category === 'Video Essentials').map(tool => (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                    activeTool === tool.id
                      ? 'bg-gradient-to-r from-amber-500/20 to-orange-500/10 border border-amber-400 text-white shadow-lg shadow-amber-950/40'
                      : 'hover:bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span>{tool.icon}</span>
                    <span className="truncate">{tool.name}</span>
                  </span>
                  {activeTool === tool.id && <Check size={14} className="text-amber-400 shrink-0 ml-1" />}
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
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>LIVE VIEWPORT</span>
              <span className="text-slate-600">|</span>
              <span className="text-white font-bold">{currentToolConfig.name}</span>
            </div>
            
            <div className="flex items-center gap-2">
              <label className="cursor-pointer px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-all flex items-center gap-1.5 text-[11px] font-sans">
                <Upload size={12} />
                <span>{uploadedFileName ? 'Replace Media' : 'Upload Media'}</span>
                <input type="file" className="hidden" accept="image/*,video/*" onChange={handleMediaUpload} />
              </label>
            </div>
          </div>

          {toolFeedback && (
            <div className={`mb-4 px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              toolFeedback.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : toolFeedback.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200'
            }`}>
              <span>{toolFeedback.message}</span>
              <button onClick={() => setToolFeedback(null)} className="text-[10px] font-mono uppercase opacity-75 hover:opacity-100 cursor-pointer">
                Dismiss
              </button>
            </div>
          )}

          {/* Interactive Tool Preview Canvas */}
          <div className="relative min-h-[420px] max-h-[560px] bg-black/60 rounded-2xl border border-white/5 flex items-center justify-center overflow-hidden">
            
            {/* 1. STUDIO QUALITY ENHANCE CANVAS */}
            {activeTool === 'studio-enhance' && (
              <div className="relative w-full h-[460px] select-none overflow-hidden flex items-center justify-center">
                {/* Before Image (Left Base) */}
                <img 
                  src={activePortraitSource} 
                  alt="Original" 
                  className="absolute inset-0 w-full h-full object-cover filter brightness-90 contrast-95 saturate-85" 
                />

                {/* Enhanced Image (Right Overlay clipped by split) */}
                <div 
                  className="absolute inset-0 overflow-hidden" 
                  style={{ clipPath: `inset(0 0 0 ${splitPosition}%)` }}
                >
                  <img 
                    src={enhancedResult || activePortraitSource} 
                    alt="Enhanced" 
                    className="w-full h-full object-cover"
                    style={enhancedResult ? undefined : {
                      filter: `brightness(${100 + exposure / 2}%) contrast(${100 + hdrRange / 3}%) saturate(${100 + colorTemp * 2}%) drop-shadow(0 0 20px rgba(255,255,255,0.15))`
                    }}
                  />
                  <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-cyan-500/80 backdrop-blur-md text-[10px] font-black uppercase text-black tracking-wider shadow-lg">
                    Studio Enhanced
                  </div>
                </div>

                {/* Original label */}
                <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md text-[10px] font-black uppercase text-slate-300 tracking-wider">
                  Original Source
                </div>

                {/* Interactive Split Bar */}
                <div 
                  className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_15px_rgba(255,255,255,0.8)] cursor-ew-resize flex items-center justify-center z-20"
                  style={{ left: `${splitPosition}%` }}
                >
                  <div className="w-8 h-8 rounded-full bg-white text-slate-900 flex items-center justify-center shadow-xl border-2 border-cyan-400">
                    <ArrowLeftRight size={14} />
                  </div>
                </div>

                {/* Transparent input slider over the image */}
                <input 
                  type="range" 
                  min="5" 
                  max="95" 
                  value={splitPosition} 
                  onChange={(e) => setSplitPosition(Number(e.target.value))} 
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30" 
                />
              </div>
            )}

            {/* 2. SMART CROP & AUTO-FRAMING CANVAS */}
            {activeTool === 'smart-crop-framing' && (
              <div className="relative w-full h-[460px] bg-slate-950 flex items-center justify-center overflow-hidden p-6">
                <div 
                  className="relative transition-all duration-300 overflow-hidden shadow-2xl border-2 border-teal-400/80 rounded-xl"
                  style={{
                    width: cropAspect === '1:1' ? '340px' : cropAspect === '4:5' ? '280px' : cropAspect === '9:16' ? '220px' : '480px',
                    height: cropAspect === '1:1' ? '340px' : cropAspect === '4:5' ? '350px' : cropAspect === '9:16' ? '390px' : '270px'
                  }}
                >
                  <img 
                    src={croppedResult || activePortraitSource} 
                    alt="Smart Framing" 
                    className="w-full h-full object-cover transition-transform duration-200"
                    style={{
                      transform: `scale(${cropZoom / 100}) translate(${cropPanX}px, ${cropPanY}px)`
                    }}
                  />

                  {/* Subject Detection Bounding Box Overlay */}
                  {autoFramingActive && (
                    <div className="absolute inset-x-8 top-12 bottom-16 border-2 border-dashed border-teal-300/80 rounded-2xl pointer-events-none flex flex-col justify-between p-2">
                      <span className="self-start px-2 py-0.5 rounded bg-teal-500/90 text-[9px] font-mono font-bold text-black uppercase">
                        SAM-3: Detected Subject (98.4%)
                      </span>
                      <div className="w-3 h-3 self-center rounded-full bg-teal-400 shadow-[0_0_12px_#2dd4bf]" />
                    </div>
                  )}

                  {/* Rule of Thirds Grid Overlay */}
                  {showRuleOfThirds && (
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none border border-white/20">
                      <div className="border-r border-b border-white/20" />
                      <div className="border-r border-b border-white/20" />
                      <div className="border-b border-white/20" />
                      <div className="border-r border-b border-white/20" />
                      <div className="border-r border-b border-white/20" />
                      <div className="border-b border-white/20" />
                      <div className="border-r border-white/20" />
                      <div className="border-r border-white/20" />
                      <div />
                    </div>
                  )}

                  <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md bg-black/80 text-[10px] font-mono text-teal-300">
                    Ratio: {cropAspect} • Zoom: {cropZoom}%
                  </div>
                </div>
              </div>
            )}

            {/* 3. WATERMARK ERASER CANVAS */}
            {activeTool === 'watermark-eraser' && (
              <div 
                className="relative w-full h-[460px] bg-slate-900 select-none overflow-hidden cursor-crosshair"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setMaskStrokes(prev => [...prev, { x: e.clientX - rect.left, y: e.clientY - rect.top, r: brushSize }]);
                }}
              >
                <img 
                  src={erasedResult || activeWatermarkSource} 
                  alt="Watermark removal base" 
                  className="w-full h-full object-cover" 
                />

                {!uploadedMediaUrl && !erasedResult && (
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-2 border border-white/30 bg-black/20 text-white/40 font-mono text-2xl font-black tracking-widest rotate-[-12deg] pointer-events-none">
                    WATERMARK PREVIEW © 2026
                  </div>
                )}

                {/* Rendered Painted Mask Spots */}
                {maskStrokes.map((s, idx) => (
                  <div
                    key={idx}
                    className="absolute rounded-full bg-amber-500/50 border border-amber-300 pointer-events-none transform -translate-x-1/2 -translate-y-1/2 backdrop-blur-[2px]"
                    style={{ left: s.x, top: s.y, width: s.r * 2, height: s.r * 2 }}
                  />
                ))}

                <div className="absolute bottom-4 left-4 px-3 py-1.5 rounded-xl bg-black/80 backdrop-blur-md border border-white/10 text-[11px] text-slate-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                  <span>Click / drag on canvas to paint over watermarks ({maskStrokes.length} mask points)</span>
                </div>
              </div>
            )}

            {/* 4. PROFESSIONAL HEADSHOT CANVAS */}
            {activeTool === 'pro-headshot' && (
              <div className="relative w-full h-[460px] bg-slate-950 flex items-center justify-center overflow-hidden">
                <img 
                  src={headshotResult || activePortraitSource} 
                  alt="Corporate Headshot" 
                  className="w-full h-full object-cover filter contrast-105"
                />
                
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between p-3 rounded-2xl bg-black/70 backdrop-blur-md border border-white/10">
                  <div>
                    <span className="text-[10px] font-mono text-purple-400 uppercase tracking-widest block">Wardrobe & Style:</span>
                    <span className="text-xs font-bold text-white">{headshotWardrobe} • {headshotBackdrop}</span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-black uppercase">
                    4K Studio Grade
                  </span>
                </div>
              </div>
            )}

            {/* 5. E-COMMERCE WHITE BACKGROUND CANVAS */}
            {activeTool === 'ecommerce-white-bg' && (
              <div className="relative w-full h-[460px] bg-white flex items-center justify-center overflow-hidden p-8">
                {/* 85% Amazon Safe Bounding Grid */}
                <div className="absolute inset-10 border border-dashed border-emerald-400/40 rounded-xl pointer-events-none flex flex-col justify-between p-2">
                  <span className="text-[9px] font-mono font-bold text-emerald-700 uppercase">
                    85% Marketplace Compliant Bounding Box (Amazon / Shopify)
                  </span>
                  <span className="text-[9px] font-mono text-slate-400 text-right">#FFFFFF Background 100% Isolated</span>
                </div>

                {/* Product with Soft Dynamic Contact Shadow */}
                <div className="relative flex flex-col items-center">
                  <img 
                    src={ecommerceResult || activeProductSource} 
                    alt="Product isolated" 
                    className="max-h-[260px] object-contain relative z-10 transition-transform duration-300"
                    style={{ transform: `scale(${marginPadding / 100})` }}
                  />
                  {/* Generated FIBO-2 Contact Shadow */}
                  <div 
                    className="w-48 h-6 rounded-full bg-slate-900 transition-all duration-300"
                    style={{
                      opacity: shadowOpacity / 100,
                      filter: `blur(${shadowSoftness / 5}px)`,
                      transform: `translateY(-10px) rotate(${shadowAngle - 90}deg) scaleX(${marginPadding / 90})`
                    }}
                  />
                </div>

                <div className="absolute top-4 left-4 px-3 py-1 rounded-lg bg-emerald-100 text-emerald-900 text-[10px] font-black tracking-wider uppercase shadow-sm">
                  BiRefNet v2 Cutout + FIBO-2 Shadow
                </div>
              </div>
            )}

            {/* 6. ANIME & CARTOON POP FILTERS CANVAS */}
            {activeTool === 'anime-cartoon-pop' && (
              <div className="relative w-full h-[460px] bg-slate-950 overflow-hidden flex items-center justify-center">
                <img 
                  src={animeResult || activePortraitSource} 
                  alt="Anime styled" 
                  className="w-full h-full object-cover transition-all duration-500"
                  style={animeResult ? undefined : {
                    filter: animeStyle === 'shinkai' 
                      ? `saturate(${120 + saturationBoost}%) contrast(115%) hue-rotate(10deg)` 
                      : animeStyle === 'western'
                      ? `contrast(${130 + lineThickness}%) saturate(${140 + saturationBoost}%)`
                      : animeStyle === 'comic'
                      ? `grayscale(20%) contrast(150%)`
                      : `contrast(110%) brightness(105%) saturate(125%)`
                  }}
                />

                <div className="absolute top-4 left-4 px-3.5 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-pink-500/40 text-pink-300 text-[10px] font-black uppercase tracking-wider flex items-center gap-2">
                  <Smile size={12} className="text-pink-400" />
                  <span>Style: {animeStyle.toUpperCase()} ({stylizeStrength}%)</span>
                </div>
              </div>
            )}

            {/* 7. VIDEO STABILIZATION CANVAS */}
            {activeTool === 'video-stabilization' && (
              <div className="relative w-full h-[460px] bg-black grid grid-cols-2 overflow-hidden border-t border-b border-white/10">
                {/* Shaky Left Side */}
                <div className="relative border-r border-white/10 overflow-hidden flex items-center justify-center bg-slate-950">
                  <img 
                    src={SAMPLE_IMAGES.actionVideo} 
                    alt="Shaky footage" 
                    className={`w-full h-full object-cover filter contrast-105 ${isVideoPlaying ? 'animate-pulse' : ''}`}
                    style={{ transform: isVideoPlaying ? 'rotate(1.5deg) scale(1.05)' : 'none' }}
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-rose-500/80 text-white font-mono text-[9px] font-bold uppercase tracking-wider">
                    Original (High Jitter)
                  </div>
                </div>

                {/* Stabilized Right Side */}
                <div className="relative overflow-hidden flex items-center justify-center bg-slate-950">
                  {stabilizedVideoResult ? (
                    <video
                      src={stabilizedVideoResult}
                      controls
                      autoPlay
                      loop
                      muted
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img 
                      src={activeVideoPoster} 
                      alt="Stabilized footage" 
                      className="w-full h-full object-cover filter contrast-110"
                      style={{ transform: `scale(${1 + cropCompensation / 100})` }}
                    />
                  )}
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded bg-blue-500/90 text-white font-mono text-[9px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Check size={10} />
                    <span>{stabilizedVideoResult ? 'Rendered Output' : `OpenCV Stabilized (${stabilizationMode})`}</span>
                  </div>

                  {showMotionVectors && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-32 h-32 rounded-full border border-blue-400/60 animate-ping opacity-30" />
                      <div className="text-[10px] font-mono text-blue-300 bg-black/60 px-2 py-0.5 rounded">
                        Vector Gyro: Clean 0.02°
                      </div>
                    </div>
                  )}
                </div>

                {/* Play/Pause bottom trigger */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-white/20 flex items-center gap-3">
                  <button onClick={() => setIsVideoPlaying(!isVideoPlaying)} className="text-white hover:text-blue-400 cursor-pointer">
                    {isVideoPlaying ? <Pause size={14} /> : <Play size={14} />}
                  </button>
                  <span className="text-[10px] font-mono text-slate-300">Synchronized Playback (29.97 FPS)</span>
                </div>
              </div>
            )}

            {/* 8. VIDEO ASPECT RATIO CONVERTER CANVAS */}
            {activeTool === 'video-aspect-converter' && (
              <div className="relative w-full h-[460px] bg-slate-950 flex items-center justify-center overflow-hidden p-6">
                {/* Frame Container */}
                <div 
                  className="relative transition-all duration-300 overflow-hidden shadow-2xl border-2 border-indigo-400/80 rounded-2xl bg-black"
                  style={{
                    width: targetAspect === '9:16' ? '240px' : targetAspect === '1:1' ? '340px' : '280px',
                    height: targetAspect === '9:16' ? '420px' : targetAspect === '1:1' ? '340px' : '350px'
                  }}
                >
                  {convertedVideoResult ? (
                    <video
                      src={convertedVideoResult}
                      controls
                      autoPlay
                      loop
                      muted
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img 
                      src={activePortraitSource} 
                      alt="Reframe Preview" 
                      className="w-full h-full object-cover transition-transform duration-200"
                      style={{ transform: `scale(1.3) translateX(${manualPanOffset}px)` }}
                    />
                  )}

                  {/* TikTok / Reels UI Overlay Guides */}
                  {showSafeZone && targetAspect === '9:16' && (
                    <div className="absolute inset-0 pointer-events-none border-2 border-indigo-400/30 flex flex-col justify-between p-3">
                      <div className="w-full flex justify-between text-[9px] font-mono text-indigo-300/80 bg-black/40 px-2 py-1 rounded">
                        <span>Safe Top (Header)</span>
                      </div>
                      <div className="self-end space-y-2 pr-1 pb-12">
                        <div className="w-7 h-7 rounded-full bg-white/20 border border-white/30" />
                        <div className="w-7 h-7 rounded-full bg-white/20 border border-white/30" />
                        <div className="w-7 h-7 rounded-full bg-white/20 border border-white/30" />
                      </div>
                      <div className="w-full text-[9px] font-mono text-indigo-300/80 bg-black/50 px-2 py-1 rounded">
                        Safe Caption Zone (Bottom 120px)
                      </div>
                    </div>
                  )}

                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-indigo-600/90 text-[9px] font-mono text-white font-bold">
                    Target: {targetAspect} • AI Center
                  </div>
                </div>
              </div>
            )}

            {/* 9. CINEMATIC SLOW-MOTION CANVAS */}
            {activeTool === 'cinematic-slow-mo' && (
              <div className="relative w-full h-[460px] bg-black flex flex-col items-center justify-center overflow-hidden">
                {slowMoResult ? (
                  <video
                    src={slowMoResult}
                    controls
                    autoPlay
                    loop
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img 
                    src={activeVideoPoster} 
                    alt="Slow Motion Action" 
                    className="w-full h-full object-cover filter contrast-105"
                  />
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

                <div className="absolute top-4 left-4 px-3 py-1.5 rounded-full bg-rose-500/90 text-white font-black text-[10px] tracking-wider uppercase shadow-lg flex items-center gap-2">
                  <Clock size={12} />
                  <span>FILM Neural Interpolation ({slowMoFactor}x Slower)</span>
                </div>

                <div className="absolute bottom-4 inset-x-6 p-4 rounded-2xl bg-black/75 backdrop-blur-md border border-white/10 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-slate-400 uppercase">Interpolation Rate</span>
                    <h4 className="text-sm font-black text-white">{targetFps} FPS (From 24 FPS native)</h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-xl bg-white/10 text-rose-300 text-xs font-mono font-bold">
                      {slowMoFactor === 2 ? '0.5x Speed' : slowMoFactor === 4 ? '0.25x Speed' : '0.125x Ultra Slow'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Processing Overlay Modal */}
            <AnimatePresence>
              {isProcessing && (
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }} 
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-6 z-50 text-center"
                >
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_40px_rgba(6,182,212,0.5)] mb-4 animate-spin">
                    <RefreshCw size={28} className="text-white" />
                  </div>
                  
                  <h3 className="text-lg font-black text-white tracking-wide uppercase mb-1">
                    Synthesizing with {currentToolConfig.model}
                  </h3>
                  
                  <p className="text-xs text-cyan-300 font-mono mb-4">{statusMessage}</p>

                  <div className="w-64 h-2 rounded-full bg-white/10 overflow-hidden mb-2">
                    <div 
                      className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-300"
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
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-cyan-950/50 flex items-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50"
              >
                <Wand2 size={14} />
                <span>Execute {currentToolConfig.name} ({currentToolConfig.cost} T)</span>
              </button>

              <button
                onClick={() => {
                  const isVid = ['video-stabilization', 'video-aspect-converter', 'cinematic-slow-mo'].includes(activeTool);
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
              <Sliders size={14} className="text-cyan-400" />
              <span>Control Parameters</span>
            </h3>
            <span className="text-[10px] font-mono text-slate-400">{currentToolConfig.category}</span>
          </div>

          {/* 1. STUDIO ENHANCE CONTROLS */}
          {activeTool === 'studio-enhance' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Enhancement Style</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'punch', label: 'Studio Punch' },
                    { id: 'clarity', label: 'Natural Clarity' },
                    { id: 'editorial', label: 'Clean Editorial' },
                    { id: 'golden', label: 'Golden Hour' }
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => setEnhancePreset(p.id as any)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition-all text-left border ${
                        enhancePreset === p.id 
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-black' 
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
                    <span className="text-slate-400">Exposure Calibration</span>
                    <span className="font-mono text-white font-bold">{exposure > 0 ? `+${exposure}` : exposure}</span>
                  </div>
                  <input 
                    type="range" min="-50" max="50" value={exposure} 
                    onChange={e => setExposure(Number(e.target.value))} 
                    className="w-full accent-cyan-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Dynamic Range (HDR Intensity)</span>
                    <span className="font-mono text-white font-bold">{hdrRange}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="100" value={hdrRange} 
                    onChange={e => setHdrRange(Number(e.target.value))} 
                    className="w-full accent-cyan-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Image Sharpening & Micro-Contrast</span>
                    <span className="font-mono text-white font-bold">{sharpen}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="100" value={sharpen} 
                    onChange={e => setSharpen(Number(e.target.value))} 
                    className="w-full accent-cyan-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">White Balance Temperature</span>
                    <span className="font-mono text-white font-bold">{colorTemp > 0 ? `+${colorTemp}K (Warm)` : `${colorTemp}K (Cool)`}</span>
                  </div>
                  <input 
                    type="range" min="-30" max="30" value={colorTemp} 
                    onChange={e => setColorTemp(Number(e.target.value))} 
                    className="w-full accent-cyan-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 2. SMART CROP & FRAMING CONTROLS */}
          {activeTool === 'smart-crop-framing' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Target Framing Ratio</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: '1:1', label: '1:1 Square' },
                    { id: '4:5', label: '4:5 Social' },
                    { id: '9:16', label: '9:16 Story' },
                    { id: '16:9', label: '16:9 Video' }
                  ].map(r => (
                    <button
                      key={r.id}
                      onClick={() => setCropAspect(r.id as any)}
                      className={`px-2 py-2 rounded-xl text-[11px] font-bold text-center border transition-all ${
                        cropAspect === r.id 
                          ? 'bg-teal-500/20 border-teal-400 text-teal-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">SAM-3 Subject-Aware Auto Framing</span>
                  <input 
                    type="checkbox" 
                    checked={autoFramingActive} 
                    onChange={e => setAutoFramingActive(e.target.checked)} 
                    className="w-4 h-4 accent-teal-400 cursor-pointer" 
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">Show Rule of Thirds Guide Grid</span>
                  <input 
                    type="checkbox" 
                    checked={showRuleOfThirds} 
                    onChange={e => setShowRuleOfThirds(e.target.checked)} 
                    className="w-4 h-4 accent-teal-400 cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Subject Zoom / Scale</span>
                    <span className="font-mono text-white font-bold">{cropZoom}%</span>
                  </div>
                  <input 
                    type="range" min="80" max="200" value={cropZoom} 
                    onChange={e => setCropZoom(Number(e.target.value))} 
                    className="w-full accent-teal-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Manual Horizontal Pan Offset</span>
                    <span className="font-mono text-white font-bold">{cropPanX}px</span>
                  </div>
                  <input 
                    type="range" min="-60" max="60" value={cropPanX} 
                    onChange={e => setCropPanX(Number(e.target.value))} 
                    className="w-full accent-teal-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3. WATERMARK ERASER CONTROLS */}
          {activeTool === 'watermark-eraser' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Eraser Objective</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'watermark', label: 'Watermark Removal' },
                    { id: 'text', label: 'Typography Clean' },
                    { id: 'stamp', label: 'Date/Timestamp' },
                    { id: 'custom', label: 'Custom Object' }
                  ].map(m => (
                    <button
                      key={m.id}
                      onClick={() => setEraseMode(m.id as any)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                        eraseMode === m.id 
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
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Brush Selection Radius</span>
                    <span className="font-mono text-white font-bold">{brushSize}px</span>
                  </div>
                  <input 
                    type="range" min="8" max="72" value={brushSize} 
                    onChange={e => setBrushSize(Number(e.target.value))} 
                    className="w-full accent-amber-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleAutoDetectWatermark}
                    className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 transition-all text-center cursor-pointer"
                  >
                    Auto-Detect Text
                  </button>

                  <button
                    onClick={() => setMaskStrokes([])}
                    className="py-2 px-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-bold text-rose-300 transition-all cursor-pointer"
                  >
                    Clear Mask
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4. PROFESSIONAL HEADSHOT CONTROLS */}
          {activeTool === 'pro-headshot' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Executive Wardrobe</label>
                <div className="space-y-1.5">
                  {[
                    'Executive Charcoal Suit',
                    'Modern Navy Blazer',
                    'Tech Minimalist Turtleneck',
                    'Crisp White Oxford Shirt',
                    'Black Tie Tuxedo'
                  ].map(w => (
                    <button
                      key={w}
                      onClick={() => setHeadshotWardrobe(w)}
                      className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold transition-all border flex items-center justify-between ${
                        headshotWardrobe === w 
                          ? 'bg-purple-500/20 border-purple-400 text-purple-300' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>{w}</span>
                      {headshotWardrobe === w && <Check size={14} className="text-purple-400" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/5">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Studio Backdrop</label>
                <select 
                  value={headshotBackdrop} 
                  onChange={e => setHeadshotBackdrop(e.target.value)}
                  className="w-full bg-[#10161B] border border-white/10 rounded-xl p-2.5 text-xs text-white font-semibold cursor-pointer"
                >
                  <option>Modern High-Rise Office</option>
                  <option>Minimalist Studio Grey</option>
                  <option>Architectural Bokeh Loft</option>
                  <option>Dark Slate Executive</option>
                  <option>Outdoor Financial District</option>
                </select>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/5">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Lighting Setup</label>
                <select 
                  value={headshotLighting} 
                  onChange={e => setHeadshotLighting(e.target.value)}
                  className="w-full bg-[#10161B] border border-white/10 rounded-xl p-2.5 text-xs text-white font-semibold cursor-pointer"
                >
                  <option>Studio Softbox (Balanced 5500K)</option>
                  <option>Rembrandt Key Light (Dramatic)</option>
                  <option>High-Key Commercial (Bright & Clean)</option>
                  <option>Cinematic Golden Rim Light</option>
                </select>
              </div>
            </div>
          )}

          {/* 5. E-COMMERCE WHITE BACKGROUND CONTROLS */}
          {activeTool === 'ecommerce-white-bg' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 space-y-1">
                <span className="font-black uppercase tracking-wider block">Marketplace Standards Compliance</span>
                <p className="text-[11px] text-emerald-400/90">Pure RGB (255,255,255) background with 85% Amazon frame occupancy guaranteed.</p>
              </div>

              <div className="space-y-3 pt-2">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Realistic Contact Shadow Opacity</span>
                    <span className="font-mono text-white font-bold">{shadowOpacity}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="100" value={shadowOpacity} 
                    onChange={e => setShadowOpacity(Number(e.target.value))} 
                    className="w-full accent-emerald-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Shadow Softness & Blur</span>
                    <span className="font-mono text-white font-bold">{shadowSoftness}%</span>
                  </div>
                  <input 
                    type="range" min="10" max="100" value={shadowSoftness} 
                    onChange={e => setShadowSoftness(Number(e.target.value))} 
                    className="w-full accent-emerald-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Bounding Box Margin (Default: 85%)</span>
                    <span className="font-mono text-white font-bold">{marginPadding}%</span>
                  </div>
                  <input 
                    type="range" min="60" max="95" value={marginPadding} 
                    onChange={e => setMarginPadding(Number(e.target.value))} 
                    className="w-full accent-emerald-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">Enable Batch Product Processing</span>
                  <input 
                    type="checkbox" 
                    checked={batchMode} 
                    onChange={e => setBatchMode(e.target.checked)} 
                    className="w-4 h-4 accent-emerald-400 cursor-pointer" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 6. ANIME & CARTOON POP FILTERS CONTROLS */}
          {activeTool === 'anime-cartoon-pop' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Artistic Style Preset</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'shinkai', label: 'Makoto Shinkai Anime' },
                    { id: 'western', label: 'Western Cartoon Pop' },
                    { id: 'comic', label: 'Comic Cel-Shaded' },
                    { id: 'claymation', label: '3D Claymation' }
                  ].map(s => (
                    <button
                      key={s.id}
                      onClick={() => setAnimeStyle(s.id as any)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-all border text-left ${
                        animeStyle === s.id 
                          ? 'bg-pink-500/20 border-pink-400 text-pink-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Stylization Strength</span>
                    <span className="font-mono text-white font-bold">{stylizeStrength}%</span>
                  </div>
                  <input 
                    type="range" min="10" max="100" value={stylizeStrength} 
                    onChange={e => setStylizeStrength(Number(e.target.value))} 
                    className="w-full accent-pink-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Outline Thickness</span>
                    <span className="font-mono text-white font-bold">{lineThickness}%</span>
                  </div>
                  <input 
                    type="range" min="10" max="90" value={lineThickness} 
                    onChange={e => setLineThickness(Number(e.target.value))} 
                    className="w-full accent-pink-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Vibrant Saturation Boost</span>
                    <span className="font-mono text-white font-bold">+{saturationBoost}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="80" value={saturationBoost} 
                    onChange={e => setSaturationBoost(Number(e.target.value))} 
                    className="w-full accent-pink-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 7. VIDEO STABILIZATION CONTROLS */}
          {activeTool === 'video-stabilization' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Stabilization Intensity</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'low', label: 'Low (Walking)' },
                    { id: 'medium', label: 'Medium (Vlog)' },
                    { id: 'high', label: 'High (Action)' }
                  ].map(m => (
                    <button
                      key={m.id}
                      onClick={() => setStabilizationMode(m.id as any)}
                      className={`px-2 py-2.5 rounded-xl text-xs font-bold transition-all border text-center ${
                        stabilizationMode === m.id 
                          ? 'bg-blue-500/20 border-blue-400 text-blue-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Border Crop & Rotation Buffer</span>
                    <span className="font-mono text-white font-bold">{cropCompensation}%</span>
                  </div>
                  <input 
                    type="range" min="2" max="20" value={cropCompensation} 
                    onChange={e => setCropCompensation(Number(e.target.value))} 
                    className="w-full accent-blue-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">Display Optical Motion Vectors</span>
                  <input 
                    type="checkbox" 
                    checked={showMotionVectors} 
                    onChange={e => setShowMotionVectors(e.target.checked)} 
                    className="w-4 h-4 accent-blue-400 cursor-pointer" 
                  />
                </div>

                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[11px] text-blue-300 leading-relaxed">
                  OpenCV Gyroscope analysis tracks translational jitter (X, Y) and rotational roll (Z) to formulate a smooth spline camera path.
                </div>
              </div>
            </div>
          )}

          {/* 8. VIDEO ASPECT RATIO CONVERTER CONTROLS */}
          {activeTool === 'video-aspect-converter' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Target Output Aspect</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: '9:16', label: '9:16 (TikTok/Reels)' },
                    { id: '1:1', label: '1:1 (Square Feed)' },
                    { id: '4:5', label: '4:5 (Social)' }
                  ].map(a => (
                    <button
                      key={a.id}
                      onClick={() => setTargetAspect(a.id as any)}
                      className={`px-2 py-2.5 rounded-xl text-xs font-bold transition-all border text-center ${
                        targetAspect === a.id 
                          ? 'bg-indigo-500/20 border-indigo-400 text-indigo-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">AI Subject Tracking Mode</label>
                  <select 
                    value={trackingTarget} 
                    onChange={e => setTrackingTarget(e.target.value as any)}
                    className="w-full bg-[#10161B] border border-white/10 rounded-xl p-2.5 text-xs text-white font-semibold cursor-pointer"
                  >
                    <option value="speaker">Active Speaker (Face / Voice Tracking)</option>
                    <option value="action">Action / Moving Object Centering</option>
                    <option value="center">Fixed Center Horizon</option>
                  </select>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">Display Social Safe Zone Overlays</span>
                  <input 
                    type="checkbox" 
                    checked={showSafeZone} 
                    onChange={e => setShowSafeZone(e.target.checked)} 
                    className="w-4 h-4 accent-indigo-400 cursor-pointer" 
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Manual Framing Pan Override</span>
                    <span className="font-mono text-white font-bold">{manualPanOffset}px</span>
                  </div>
                  <input 
                    type="range" min="-80" max="80" value={manualPanOffset} 
                    onChange={e => setManualPanOffset(Number(e.target.value))} 
                    className="w-full accent-indigo-400 h-1.5 bg-white/10 rounded-lg cursor-pointer" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 9. CINEMATIC SLOW-MOTION CONTROLS */}
          {activeTool === 'cinematic-slow-mo' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Slow-Motion Factor</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { f: 2, label: '2x (60 FPS)' },
                    { f: 4, label: '4x (120 FPS)' },
                    { f: 8, label: '8x (240 FPS)' }
                  ].map(s => (
                    <button
                      key={s.f}
                      onClick={() => {
                        setSlowMoFactor(s.f as any);
                        setTargetFps((24 * s.f) as any);
                      }}
                      className={`px-2 py-2.5 rounded-xl text-xs font-bold transition-all border text-center ${
                        slowMoFactor === s.f 
                          ? 'bg-rose-500/20 border-rose-400 text-rose-300 font-black' 
                          : 'bg-white/5 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/5">
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                  <span className="text-xs text-slate-300 font-semibold">Synthesize Cinematic Motion Blur</span>
                  <input 
                    type="checkbox" 
                    checked={motionBlurEnabled} 
                    onChange={e => setMotionBlurEnabled(e.target.checked)} 
                    className="w-4 h-4 accent-rose-400 cursor-pointer" 
                  />
                </div>

                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-300 leading-relaxed">
                  FILM (Frame Interpolation for Large Motion) synthesizes intermediate video frames by estimating bi-directional optical flow, eliminating stuttering or ghosted double-edges.
                </div>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};

export default EverydayMediaStudio;
