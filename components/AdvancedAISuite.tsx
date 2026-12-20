import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  Wand2, 
  Image as ImageIcon, 
  Video, 
  Layers, 
  Scissors, 
  RefreshCw, 
  Download, 
  Check, 
  AlertTriangle, 
  Upload, 
  Sliders, 
  ChevronRight, 
  Maximize2, 
  Share2, 
  Eraser, 
  Paintbrush, 
  Palette, 
  Cpu, 
  Layout, 
  CheckCircle2, 
  ExternalLink,
  Zap,
  Undo2,
  Trash2,
  Workflow
} from 'lucide-react';
import { User, Asset } from '../types';
import { ADVANCED_AI_FEATURES, AdvancedFeatureSpec, AIModelSpec } from '../services/advancedFeaturesConfig';
import { falService } from '../services/falService';
import LoadingSpinner from './LoadingSpinner';
import IntelligentPipelinesStudio from './IntelligentPipelinesStudio';

interface AdvancedAISuiteProps {
  user: User | null;
  userTokens?: number;
  hasTokens?: (amount: number) => boolean;
  deductTokens?: (amount: number, description?: string) => boolean;
  requireSignIn?: () => boolean;
  onMediaGenerated?: (name: string, type: Asset['type'], size: number, url: string) => void;
  initialFeatureId?: string;
}

export const AdvancedAISuite: React.FC<AdvancedAISuiteProps> = ({
  user,
  userTokens = 200,
  hasTokens,
  deductTokens,
  requireSignIn,
  onMediaGenerated,
  initialFeatureId
}) => {
  const [selectedFeature, setSelectedFeature] = useState<AdvancedFeatureSpec>(() => {
    if (initialFeatureId) {
      const match = ADVANCED_AI_FEATURES.find(f => f.id === initialFeatureId);
      if (match) return match;
    }
    return ADVANCED_AI_FEATURES[0];
  });

  const [selectedModel, setSelectedModel] = useState<AIModelSpec>(selectedFeature.models[0]);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'individual' | 'pipelines'>('individual');
  const [prompt, setPrompt] = useState<string>(selectedFeature.defaultPrompt);

  // Uploaded media state
  const [sourceMediaUrl, setSourceMediaUrl] = useState<string | null>(null);
  const [referenceMediaUrl, setReferenceMediaUrl] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<string>('1:1');
  const [brushRadius, setBrushRadius] = useState<number>(24);
  const [maskDataUrl, setMaskDataUrl] = useState<string | null>(null);

  // Canvas drawing state for inpainting/eraser features
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [hasDrawnMask, setHasDrawnMask] = useState<boolean>(false);

  // Output states
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [savedToLibrary, setSavedToLibrary] = useState<boolean>(false);

  // Update model & prompt defaults when feature switches
  useEffect(() => {
    setSelectedModel(selectedFeature.models[0]);
    setPrompt(selectedFeature.defaultPrompt);
    setResultUrl(null);
    setError(null);
    setSavedToLibrary(false);
    clearMaskCanvas();
  }, [selectedFeature]);

  // Clear source media URL when switching to text-only features
  useEffect(() => {
    if (!selectedFeature.supportsUpload) {
      setSourceMediaUrl(null);
    }
  }, [selectedFeature]);

  const clearMaskCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    setMaskDataUrl(null);
    setHasDrawnMask(false);
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setIsDrawing(true);
    setHasDrawnMask(true);
    drawBrush(e);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    drawBrush(e);
  };

  const handleCanvasMouseUp = () => {
    setIsDrawing(false);
    if (canvasRef.current) {
      setMaskDataUrl(canvasRef.current.toDataURL());
    }
  };

  const drawBrush = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.fillStyle = 'rgba(255, 68, 68, 0.65)';
    ctx.beginPath();
    ctx.arc(x, y, brushRadius, 0, Math.PI * 2);
    ctx.fill();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, isReference = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (isReference) {
        setReferenceMediaUrl(dataUrl);
      } else {
        setSourceMediaUrl(dataUrl);
        clearMaskCanvas();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExecute = async () => {
    if (requireSignIn && !requireSignIn()) return;

    if (hasTokens && !hasTokens(selectedFeature.tokenCost)) {
      setError(`Insufficient computing tokens. This feature requires ${selectedFeature.tokenCost} tokens.`);
      return;
    }

    setIsLoading(true);
    setError(null);
    setResultUrl(null);
    setSavedToLibrary(false);
    setStatusMessage(`Initializing ${selectedModel.name}...`);

    try {
      const inputPayload: any = {
        prompt,
        aspect_ratio: aspectRatio,
        image_url: sourceMediaUrl || undefined,
        reference_image_url: referenceMediaUrl || undefined,
        mask_url: maskDataUrl || undefined,
        video_url: selectedFeature.mediaType === 'video' ? (sourceMediaUrl || undefined) : undefined,
      };

      setStatusMessage(`Running inference via ${selectedModel.id}...`);

      const res = await falService.generate(selectedModel.id, inputPayload);

      let finalUrl = '';
      if (selectedFeature.mediaType === 'video') {
        finalUrl = res.video?.url || res.url || '';
      } else {
        finalUrl = res.images?.[0]?.url || res.image?.url || res.url || '';
      }
      if (!finalUrl) {
        throw new Error(`Model ${selectedModel.id} returned no output media URL.`);
      }

      setResultUrl(finalUrl);

      // Deduct computing tokens
      if (deductTokens) {
        deductTokens(selectedFeature.tokenCost, `Ran ${selectedFeature.name} via ${selectedModel.name}`);
      }

      // Add to user cloud assets
      if (onMediaGenerated) {
        onMediaGenerated(
          `${selectedFeature.name} - ${Date.now()}`,
          selectedFeature.mediaType,
          selectedFeature.mediaType === 'video' ? 12400000 : 2500000,
          finalUrl
        );
        setSavedToLibrary(true);
      }
    } catch (err: any) {
      console.error('[AdvancedAISuite Error]', err);
      setError(err?.message || 'Processing failed. Please check your model parameters.');
    } finally {
      setIsLoading(false);
      setStatusMessage('');
    }
  };

  const handleCopyLink = () => {
    if (!resultUrl) return;
    navigator.clipboard.writeText(resultUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const categories = [
    'All',
    'E-Commerce Studios',
    'Next-Gen Motion',
    'Everyday Utilities',
    'Video Essentials',
    'Futuristic AI Editing',
    '1. Object Removal & Inpainting',
    '2. Image Generation & Studios',
    '3. Enhancement & Restoration',
    '4. Video Editing & Motion',
    '5. Poster & Marketing'
  ];

  const filteredFeatures = ADVANCED_AI_FEATURES.filter(f => {
    if (activeCategory === 'All') return true;
    if (activeCategory === 'E-Commerce Studios') return f.category.includes('Creative E-Commerce');
    if (activeCategory === 'Next-Gen Motion') return f.category.includes('Next-Gen Marketing');
    if (activeCategory === 'Everyday Utilities') return f.category.includes('Everyday Image Utilities');
    if (activeCategory === 'Video Essentials') return f.category.includes('Everyday Video Editing');
    if (activeCategory === 'Futuristic AI Editing') return f.category.includes('Futuristic');
    if (activeCategory === '1. Object Removal & Inpainting') return f.category.startsWith('1.');
    if (activeCategory === '2. Image Generation & Studios') return f.category.startsWith('2.');
    if (activeCategory === '3. Enhancement & Restoration') return f.category.startsWith('3.');
    if (activeCategory === '4. Video Editing & Motion') return f.category.startsWith('4.');
    if (activeCategory === '5. Poster & Marketing') return f.category.startsWith('5.');
    return true;
  });

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 py-2">
      {/* Top Header Banner */}
      <div className="p-6 md:p-8 rounded-3xl bg-gradient-to-br from-[#10161B] via-[#090D11] to-[#050709] border border-white/10 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#8DB8CC]/10 blur-[120px] rounded-full pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                43+ Advanced AI Editing & Production Capabilities
              </span>
              <span className="px-3 py-1 rounded-full text-[10px] font-mono uppercase bg-white/5 border border-white/10 text-zinc-300">
                Multi-Model Core
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-white tracking-tight uppercase">
              AlgoEdit AI Features & Models Suite
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
              Every specialized neural model for object removal, precision inpainting, 4K restoration, video element editing, character consistency, and poster automation.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-black/40 border border-white/10 p-3 rounded-2xl shrink-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Zap size={20} />
            </div>
            <div>
              <span className="block text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Available Tokens</span>
              <span className="text-lg font-black text-white font-mono">{userTokens.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Mode Switcher: Individual AI Features vs Multi-Model Pipelines */}
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/10 mt-6">
          <button
            onClick={() => setViewMode('individual')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
              viewMode === 'individual'
                ? 'bg-cyan-400 text-black shadow-lg shadow-cyan-400/20'
                : 'bg-black/40 text-zinc-400 hover:text-white border border-white/10'
            }`}
          >
            <Sparkles size={14} /> Individual AI Models ({ADVANCED_AI_FEATURES.length})
          </button>
          <button
            onClick={() => setViewMode('pipelines')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
              viewMode === 'pipelines'
                ? 'bg-cyan-400 text-black shadow-lg shadow-cyan-400/20'
                : 'bg-black/40 text-zinc-400 hover:text-white border border-white/10'
            }`}
          >
            <Workflow size={14} /> Intelligent Multi-Model Pipelines (4)
          </button>
        </div>

        {/* Category Filter Pills (Shown in Individual Mode) */}
        {viewMode === 'individual' && (
          <div className="flex items-center gap-2 mt-4 overflow-x-auto pb-2 scrollbar-none">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-white text-black shadow-lg shadow-white/20'
                    : 'bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10 border border-white/5'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {viewMode === 'pipelines' ? (
        <IntelligentPipelinesStudio 
          user={user}
          userTokens={userTokens}
          hasTokens={hasTokens}
          deductTokens={deductTokens}
          requireSignIn={requireSignIn}
          onMediaGenerated={onMediaGenerated}
        />
      ) : (
      /* Main 2-Column Workstation Layout */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Feature Selection Grid (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-mono uppercase font-bold text-zinc-400 tracking-wider">
              Select Feature ({filteredFeatures.length} of {ADVANCED_AI_FEATURES.length})
            </span>
            <span className="text-[11px] font-mono text-zinc-500">Click to load</span>
          </div>

          <div className="space-y-2.5 max-h-[750px] overflow-y-auto pr-1.5 custom-scrollbar">
            {filteredFeatures.map((feature) => {
              const isSelected = selectedFeature.id === feature.id;
              return (
                <div
                  key={feature.id}
                  onClick={() => setSelectedFeature(feature)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer select-none text-left relative ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#141C24] to-[#10161B] border-cyan-400/50 shadow-xl shadow-cyan-950/30 scale-[1.01]'
                      : 'bg-[#0E1317]/70 hover:bg-[#121920] border-white/5 hover:border-white/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black font-mono shrink-0 ${
                        isSelected ? 'bg-cyan-400 text-black' : 'bg-white/10 text-zinc-300'
                      }`}>
                        {feature.number}
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-white tracking-tight leading-tight">
                          {feature.name}
                        </h4>
                        <span className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                          {feature.tagline}
                        </span>
                      </div>
                    </div>

                    <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider bg-white/5 border border-white/10 text-zinc-400 shrink-0">
                      {feature.badge}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/5 text-[10px] font-mono text-zinc-500">
                    <span className="flex items-center gap-1.5 truncate max-w-[200px]">
                      <Cpu size={12} className="text-cyan-400 shrink-0" />
                      <span className="truncate">{feature.models[0].name}</span>
                    </span>
                    <span className="text-cyan-400 font-bold shrink-0">
                      {feature.tokenCost} Tokens
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Active Feature Canvas & Studio Controls (7 cols) */}
        <div className="lg:col-span-7 space-y-6 bg-[#0E1317]/90 border border-white/10 p-6 md:p-8 rounded-3xl shadow-2xl backdrop-blur-xl text-left">
          {/* Active Header & Details */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-cyan-400/10 text-cyan-400 border border-cyan-400/20">
                  Feature #{selectedFeature.number}
                </span>
                <span className="text-[10px] font-mono text-zinc-400">
                  {selectedFeature.category}
                </span>
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {selectedFeature.name}
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                {selectedFeature.description}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-mono text-zinc-400">Cost:</span>
              <span className="px-3 py-1 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 font-mono font-black text-xs">
                {selectedFeature.tokenCost} Tokens
              </span>
            </div>
          </div>

          {/* Model Selector Bar */}
          <div className="space-y-2">
            <label className="block text-xs font-mono uppercase tracking-wider font-bold text-zinc-300">
              Active Neural Model Endpoint
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {selectedFeature.models.map((mod) => {
                const isModelActive = selectedModel.id === mod.id;
                return (
                  <button
                    key={mod.id}
                    onClick={() => setSelectedModel(mod)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                      isModelActive
                        ? 'bg-cyan-500/15 border-cyan-400 text-white shadow-md shadow-cyan-500/10'
                        : 'bg-black/30 border-white/10 text-zinc-400 hover:text-white hover:border-white/20'
                    }`}
                  >
                    <div>
                      <span className="block text-xs font-bold leading-tight">{mod.name}</span>
                      <span className="block text-[10px] font-mono text-zinc-500 mt-0.5 truncate max-w-[200px]">
                        {mod.id}
                      </span>
                    </div>
                    {isModelActive && <CheckCircle2 size={16} className="text-cyan-400 shrink-0 ml-2" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Media Upload & Inpainting Canvas Area (if supported) */}
          {selectedFeature.supportsUpload && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-mono uppercase tracking-wider font-bold text-zinc-300">
                  Input Source {selectedFeature.mediaType === 'video' ? 'Video' : 'Image'}
                </label>
                {selectedFeature.requiresMask && (
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-mono text-zinc-400">
                      Brush Radius: {brushRadius}px
                    </span>
                    <button
                      onClick={clearMaskCanvas}
                      className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer font-mono"
                    >
                      <Trash2 size={12} /> Clear Mask
                    </button>
                  </div>
                )}
              </div>

              {/* Upload Dropzone / Canvas Preview */}
              <div className="relative border-2 border-dashed border-white/15 rounded-2xl overflow-hidden bg-black/40 min-h-[260px] flex items-center justify-center p-2">
                {sourceMediaUrl ? (
                  <div className="relative w-full max-h-[380px] flex items-center justify-center overflow-hidden rounded-xl bg-black">
                    {selectedFeature.mediaType === 'video' ? (
                      <video
                        src={sourceMediaUrl}
                        controls
                        className="max-h-[380px] w-full object-contain rounded-xl"
                      />
                    ) : (
                      <div className="relative inline-block max-h-[380px]">
                        <img
                          src={sourceMediaUrl}
                          alt="Source Input"
                          className="max-h-[380px] max-w-full object-contain rounded-xl select-none"
                        />

                        {/* Interactive Mask Overlay Canvas for Object Eraser / Inpaint */}
                        {selectedFeature.requiresMask && (
                          <canvas
                            ref={canvasRef}
                            width={640}
                            height={380}
                            onMouseDown={handleCanvasMouseDown}
                            onMouseMove={handleCanvasMouseMove}
                            onMouseUp={handleCanvasMouseUp}
                            className="absolute inset-0 w-full h-full cursor-crosshair z-10 touch-none"
                          />
                        )}
                      </div>
                    )}

                    {/* Change Media Button */}
                    <label className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-black/80 hover:bg-black text-white text-xs font-mono uppercase border border-white/20 cursor-pointer shadow-lg z-20 flex items-center gap-1.5">
                      <Upload size={12} /> Change File
                      <input
                        type="file"
                        accept={selectedFeature.mediaType === 'video' ? 'video/*' : 'image/*'}
                        onChange={(e) => handleFileUpload(e, false)}
                        className="hidden"
                      />
                    </label>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center p-8 cursor-pointer text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400">
                      <Upload size={22} />
                    </div>
                    <div>
                      <span className="text-sm font-bold text-white block">
                        Upload {selectedFeature.mediaType === 'video' ? 'Video File' : 'Image'}
                      </span>
                      <span className="text-xs text-zinc-500 font-mono mt-0.5 block">
                        Supports MP4, MOV, PNG, JPG, WEBP (Up to 50MB)
                      </span>
                    </div>
                    <input
                      type="file"
                      accept={selectedFeature.mediaType === 'video' ? 'video/*' : 'image/*'}
                      onChange={(e) => handleFileUpload(e, false)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {selectedFeature.requiresMask && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/20 text-xs text-cyan-300">
                  <Paintbrush size={16} className="shrink-0 text-cyan-400" />
                  <span>
                    Click and drag your mouse across the image above to paint a red mask over the object you want to erase or replace.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Reference Image Input (For Face Swap / Character Consistency) */}
          {selectedFeature.requiresReferenceImage && (
            <div className="space-y-2">
              <label className="block text-xs font-mono uppercase tracking-wider font-bold text-zinc-300">
                Target Identity / Reference Portrait
              </label>
              <div className="flex items-center gap-4 p-3 rounded-xl border border-white/10 bg-black/30">
                {referenceMediaUrl ? (
                  <img
                    src={referenceMediaUrl}
                    alt="Reference"
                    className="w-16 h-16 rounded-lg object-cover border border-white/20"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-zinc-500">
                    <ImageIcon size={20} />
                  </div>
                )}
                <div className="flex-grow">
                  <span className="text-xs font-bold text-white block">
                    {referenceMediaUrl ? 'Reference Identity Loaded' : 'No Reference Uploaded'}
                  </span>
                  <span className="text-[11px] text-zinc-400 font-mono block mt-0.5">
                    Select a clean portrait for character identity locking
                  </span>
                </div>
                <label className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-mono uppercase border border-white/15 cursor-pointer">
                  Browse
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, true)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Prompt Instructions */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-mono uppercase tracking-wider font-bold text-zinc-300">
                Synthesis Prompt & Guidance
              </label>
              <div className="flex items-center gap-1.5">
                {(['1:1', '16:9', '9:16', '4:3'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    onClick={() => setAspectRatio(ratio)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono transition-all cursor-pointer ${
                      aspectRatio === ratio
                        ? 'bg-cyan-500 text-black font-bold'
                        : 'bg-white/5 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder="Describe the desired output or modification..."
              className="w-full bg-black/50 border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono leading-relaxed"
            />

            {/* Quick Preset Prompts */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                Quick Preset Recipes:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {selectedFeature.presetPrompts.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => setPrompt(p)}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 text-[10.5px] text-zinc-300 hover:text-white transition-all text-left cursor-pointer truncate max-w-full"
                  >
                    "{p}"
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
              <AlertTriangle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Button */}
          <button
            onClick={handleExecute}
            disabled={isLoading}
            className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-cyan-400 to-[#8DB8CC] hover:brightness-110 active:scale-[0.99] text-black font-black uppercase tracking-wider text-xs shadow-xl shadow-cyan-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <LoadingSpinner size="sm" />
                <span>{statusMessage || 'Processing Synthesis...'}</span>
              </>
            ) : (
              <>
                <Sparkles size={16} />
                <span>Run {selectedFeature.name} ({selectedFeature.tokenCost} Tokens)</span>
              </>
            )}
          </button>

          {/* Generated Result Display */}
          {resultUrl && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-5 rounded-2xl bg-black/60 border border-cyan-400/30 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-cyan-400 flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Output Synthesized Successfully
                </span>
                <span className="text-[10px] font-mono text-zinc-500">
                  Generated via {selectedModel.name}
                </span>
              </div>

              <div className="relative rounded-xl overflow-hidden bg-black border border-white/10 flex items-center justify-center min-h-[220px]">
                {selectedFeature.mediaType === 'video' ? (
                  <video
                    src={resultUrl}
                    controls
                    autoPlay
                    loop
                    className="max-h-[380px] w-full object-contain rounded-xl"
                  />
                ) : (
                  <img
                    src={resultUrl}
                    alt="Synthesized Output"
                    className="max-h-[380px] max-w-full object-contain rounded-xl"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="text-[11px] text-zinc-400 font-mono">
                  {savedToLibrary ? '✓ Saved to your Cloud Assets' : 'Non-destructive render preserved'}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyLink}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-mono flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check size={12} className="text-cyan-400" /> : <Share2 size={12} />}
                    <span>{copied ? 'Copied' : 'Share URL'}</span>
                  </button>

                  <a
                    href={resultUrl}
                    download={`algoedit-${selectedFeature.id}-${Date.now()}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold font-mono flex items-center gap-1.5 cursor-pointer shadow-lg"
                  >
                    <Download size={12} />
                    <span>Download</span>
                  </a>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
      )}
    </div>
  );
};

export default AdvancedAISuite;
