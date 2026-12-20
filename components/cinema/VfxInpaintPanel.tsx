import React, { useRef, useState, useEffect } from 'react';
import {
  Wand2,
  Eraser,
  CloudRain,
  Sun,
  Moon,
  Sparkles,
  Loader2,
  Brush,
  Sliders,
} from 'lucide-react';
import type { CinemaShot } from '../../services/cinemaStudioTypes';
import { TokenPricing } from '../../services/tokenPricingConfig';

interface VfxInpaintPanelProps {
  shot: CinemaShot | null;
  onUpdateShot: (updates: Partial<CinemaShot>) => void;
  onRunInpaintFix: (inpaintPrompt: string, maskDataUrl: string) => Promise<void>;
  isProcessing: boolean;
}

const WEATHER_OPTIONS: NonNullable<CinemaShot['vfxWeather']>[] = [
  'none',
  'rain',
  'snow',
  'fog',
  'storm',
];

const RELIGHT_OPTIONS: NonNullable<CinemaShot['relightingPreset']>[] = [
  'none',
  'golden-hour',
  'neon-rim',
  'moonlight',
  'studio-key',
];

const VfxInpaintPanel: React.FC<VfxInpaintPanelProps> = ({
  shot,
  onUpdateShot,
  onRunInpaintFix,
  isProcessing,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [brushSize, setBrushSize] = useState(26);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasMaskStrokes, setHasMaskStrokes] = useState(false);
  const [inpaintPrompt, setInpaintPrompt] = useState(
    shot?.inpaintPrompt || 'Fix hand anatomy glitch and clean background artifacts cleanly'
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasMaskStrokes(false);
  }, [shot?.id]);

  const getCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    setIsDrawing(true);
    setHasMaskStrokes(true);
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;
    ctx.strokeStyle = 'rgba(229, 184, 105, 0.72)';
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleMouseUp = () => {
    setIsDrawing(false);
  };

  const handleClearMask = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasMaskStrokes(false);
  };

  const handleApplyFix = async () => {
    const maskDataUrl = canvasRef.current?.toDataURL('image/png') || '';
    onUpdateShot({ inpaintMaskDataUrl: maskDataUrl, inpaintPrompt });
    await onRunInpaintFix(inpaintPrompt, maskDataUrl);
  };

  if (!shot) {
    return (
      <div className="bg-[#0A0D12] border border-[#232B36] rounded-2xl p-10 text-center text-sm text-[#9AA4B2]">
        Select or draft a shot first to unlock Video Inpainting, Relighting, and Weather VFX.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Interactive Region Inpaint Brush Canvas */}
      <div className="xl:col-span-7 bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1D242E]">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Brush size={16} className="text-[#E5B869]" />
              <span>Video Inpainting &amp; Region Fix — Shot 0{shot.shotNumber}</span>
            </h2>
            <p className="text-xs text-[#9AA4B2]">
              Brush over any glitch, background object, or hand error to repair only that region without regenerating the full film.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-mono text-[#A8B0B7] tabular-nums">
              Brush: {brushSize}px
            </label>
            <input
              type="range"
              min={8}
              max={64}
              value={brushSize}
              onChange={e => setBrushSize(Number(e.target.value))}
              className="w-24 accent-[#E5B869]"
            />
            <button
              onClick={handleClearMask}
              className="px-3 py-1.5 rounded-lg bg-[#121822] border border-[#232B36] text-xs text-[#CBD3DC] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Eraser size={13} />
              <span>Clear Mask</span>
            </button>
          </div>
        </div>

        {/* Canvas Stack over Shot Video / Frame */}
        <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#050709] border border-[#232B36]">
          {shot.videoUrl ? (
            <video
              src={shot.videoUrl}
              muted
              playsInline
              loop
              autoPlay
              className="w-full h-full object-cover opacity-85 pointer-events-none"
            />
          ) : shot.startFrameUrl ? (
            <img
              src={shot.startFrameUrl}
              alt={shot.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85 pointer-events-none"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#7D8794] px-6 text-center pointer-events-none">
              Paint region mask on Shot 0{shot.shotNumber} ({shot.title}) canvas
            </div>
          )}

          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className="absolute inset-0 w-full h-full cursor-crosshair z-10"
          />
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">
              Region Repair / Object Replacement Instruction
            </label>
            <input
              type="text"
              value={inpaintPrompt}
              onChange={e => setInpaintPrompt(e.target.value)}
              placeholder="e.g. Remove background microphone boom and sharpen jacket sleeve"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1219] border border-[#232B36] focus:border-[#E5B869] text-sm text-white outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-mono text-[#9AA4B2]">
              {hasMaskStrokes ? 'Region mask painted and ready for surgical repair' : 'Paint over target region above or apply global VFX pass'}
            </span>
            <button
              onClick={handleApplyFix}
              disabled={isProcessing}
              className="px-5 py-2.5 rounded-xl bg-[#E5B869] hover:bg-[#f0c87e] text-[#050709] text-xs font-bold uppercase tracking-wider flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
              <span>Apply VFX Region Fix ({TokenPricing.features.cinemaInpaintFix} Credits)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right: Weather, Relighting, Day-to-Night & Enhancement Passes */}
      <div className="xl:col-span-5 bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[#1D242E]">
          <Sliders size={16} className="text-[#E5B869]" />
          <h3 className="text-sm font-bold text-white">Atmospheric VFX &amp; Post-Production</h3>
        </div>

        {/* Weather Effects */}
        <div className="space-y-2">
          <label className="block text-xs font-mono text-[#CBD3DC] flex items-center gap-1.5">
            <CloudRain size={13} className="text-[#E5B869]" /> Weather &amp; Particle Atmosphere
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {WEATHER_OPTIONS.map(w => (
              <button
                key={w}
                onClick={() => onUpdateShot({ vfxWeather: w })}
                className={`py-2 px-2 rounded-lg border text-xs font-medium capitalize cursor-pointer whitespace-nowrap transition-colors ${
                  (shot.vfxWeather || 'none') === w
                    ? 'bg-[#E5B869] text-[#050709] border-[#E5B869] font-bold'
                    : 'bg-[#0E1219] border-[#232B36] text-[#A8B0B7] hover:text-white'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        {/* AI Relighting */}
        <div className="space-y-2">
          <label className="block text-xs font-mono text-[#CBD3DC] flex items-center gap-1.5">
            <Sun size={13} className="text-[#E5B869]" /> AI Scene Relighting Rig
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {RELIGHT_OPTIONS.map(r => (
              <button
                key={r}
                onClick={() => onUpdateShot({ relightingPreset: r })}
                className={`py-2 px-3 rounded-lg border text-xs font-medium capitalize cursor-pointer whitespace-nowrap transition-colors ${
                  (shot.relightingPreset || 'none') === r
                    ? 'bg-[#E5B869]/15 border-[#E5B869] text-white'
                    : 'bg-[#0E1219] border-[#232B36] text-[#A8B0B7] hover:text-white'
                }`}
              >
                {r.replace('-', ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Toggles: Day-to-Night, Stabilization, 4K Upscaling */}
        <div className="space-y-2.5 pt-2 border-t border-[#1D242E]">
          <button
            onClick={() => onUpdateShot({ dayToNight: !shot.dayToNight })}
            className={`w-full p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
              shot.dayToNight
                ? 'bg-[#161B24] border-[#E5B869] text-white'
                : 'bg-[#0E1219] border-[#232B36] text-[#A8B0B7]'
            }`}
          >
            <span className="flex items-center gap-2 text-xs font-semibold">
              <Moon size={14} className="text-[#E5B869]" />
              Day-to-Night Grade Conversion
            </span>
            <span className="text-xs font-mono">{shot.dayToNight ? 'Enabled' : 'Off'}</span>
          </button>

          <button
            onClick={() => onUpdateShot({ stabilize: !shot.stabilize })}
            className={`w-full p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
              shot.stabilize
                ? 'bg-[#161B24] border-[#E5B869] text-white'
                : 'bg-[#0E1219] border-[#232B36] text-[#A8B0B7]'
            }`}
          >
            <span className="flex items-center gap-2 text-xs font-semibold">
              <Sparkles size={14} className="text-[#E5B869]" />
              Optical Motion Stabilization
            </span>
            <span className="text-xs font-mono">{shot.stabilize ? 'Locked' : 'Standard'}</span>
          </button>

          <button
            onClick={() => onUpdateShot({ upscale4k: !shot.upscale4k })}
            className={`w-full p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
              shot.upscale4k
                ? 'bg-[#161B24] border-[#E5B869] text-white'
                : 'bg-[#0E1219] border-[#232B36] text-[#A8B0B7]'
            }`}
          >
            <span className="flex items-center gap-2 text-xs font-semibold">
              <Sparkles size={14} className="text-[#E5B869]" />
              AI 4K Detail Upscaler Pass
            </span>
            <span className="text-xs font-mono">{shot.upscale4k ? '4K Active' : 'Native'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default VfxInpaintPanel;
