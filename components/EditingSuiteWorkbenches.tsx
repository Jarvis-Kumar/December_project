import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FeaturePageId, OnNavigateType, User, Asset } from '../types';
import { featuresData } from '../data/features';
import {
  ArrowLeft,
  Play,
  Pause,
  Download,
  Upload,
  Sparkles,
  Scissors,
  Aperture,
  Music,
  Grid3X3,
  RotateCcw,
  Plus,
  Trash2,
  Volume2,
  VolumeX,
  Check,
  Copy,
  Sliders,
  Layers,
  Eye,
  Film,
  Type,
  Package,
  ShieldCheck,
  SplitSquareVertical,
} from 'lucide-react';

interface EditingSuiteWorkbenchesProps {
  toolId: FeaturePageId;
  user: User | null;
  onNavigate: OnNavigateType;
  requireSignIn: () => boolean;
  deductTokens: (amount: number, description?: string) => boolean;
  onMediaGenerated: (name: string, type: Asset['type'], size: number, url: string) => void;
}

interface SectionContextMeta {
  sectionId: FeaturePageId;
  sectionLabel: string;
  accentText: string;
  accentBg: string;
  accentBorder: string;
  tools: FeaturePageId[];
}

const SUITE_CONTEXTS: SectionContextMeta[] = [
  {
    sectionId: 'section-ai-animator',
    sectionLabel: 'AI Animator',
    accentText: 'text-cyan-300',
    accentBg: 'bg-cyan-500/15',
    accentBorder: 'border-cyan-400/40',
    tools: [
      'anim-keyframe-tween',
      'anim-puppet-rig',
      'anim-sprite-forge',
      'anim-parallax-depth',
      'anim-kinetic-type',
      'anim-onion-skin',
    ],
  },
  {
    sectionId: 'section-timeline-editor',
    sectionLabel: 'Timeline & Cut Editor',
    accentText: 'text-rose-300',
    accentBg: 'bg-rose-500/15',
    accentBorder: 'border-rose-400/40',
    tools: [
      'edit-timeline-composer',
      'edit-transcript-cut',
      'edit-kinetic-captions',
      'edit-scene-detector',
      'edit-broll-matcher',
      'edit-master-exporter',
    ],
  },
  {
    sectionId: 'section-color-finishing',
    sectionLabel: 'Color & Finishing Lab',
    accentText: 'text-amber-300',
    accentBg: 'bg-amber-500/15',
    accentBorder: 'border-amber-400/40',
    tools: [
      'color-lut-grader',
      'color-shot-match',
      'color-skin-retouch',
      'color-hdr-scopes',
      'color-film-texture',
    ],
  },
  {
    sectionId: 'section-ai-audio-studio',
    sectionLabel: 'Audio & Music Studio',
    accentText: 'text-emerald-300',
    accentBg: 'bg-emerald-500/15',
    accentBorder: 'border-emerald-400/40',
    tools: [
      'audio-stem-splitter',
      'audio-music-forge',
      'audio-voice-master',
      'audio-beat-sync',
      'audio-dubbing-sync',
    ],
  },
  {
    sectionId: 'section-brand-batch',
    sectionLabel: 'Brand & Batch Engine',
    accentText: 'text-violet-300',
    accentBg: 'bg-violet-500/15',
    accentBorder: 'border-violet-400/40',
    tools: [
      'batch-csv-generator',
      'batch-3d-mockup',
      'batch-brand-vault',
      'batch-reverse-prompt',
      'batch-compare-slider',
    ],
  },
];

function downloadDataUrl(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function downloadTextBlob(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* -------------------------------------------------------------------------- */
/* 1. AI ANIMATOR WORKBENCH                                                   */
/* -------------------------------------------------------------------------- */
const AnimatorWorkbench: React.FC<{
  toolId: FeaturePageId;
  onExportSuccess: (label: string, url: string) => void;
}> = ({ toolId, onExportSuccess }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0.35);
  const [fps, setFps] = useState(24);
  const [easing, setEasing] = useState<'linear' | 'easeInOut' | 'spring'>('easeInOut');
  const [startLabel, setStartLabel] = useState('Aurora Orbit');
  const [endLabel, setEndLabel] = useState('Solar Eclipse');

  // Puppet rig angles
  const [headTilt, setHeadTilt] = useState(8);
  const [leftArm, setLeftArm] = useState(-35);
  const [rightArm, setRightArm] = useState(42);
  const [stridePhase, setStridePhase] = useState(18);

  // Sprite sheet
  const [spriteAction, setSpriteAction] = useState<'run' | 'jump' | 'cast'>('run');
  const [spriteTheme, setSpriteTheme] = useState<'cyber' | 'emerald' | 'amber'>('cyber');

  // Parallax
  const [cameraMode, setCameraMode] = useState<'dolly' | 'orbit' | 'kenburns'>('dolly');
  const [depthAmount, setDepthAmount] = useState(65);

  // Kinetic type
  const [kineticHeadline, setKineticHeadline] = useState('FRAME BY FRAME MOTION');
  const [kineticPreset, setKineticPreset] = useState<'stomp' | 'typewriter' | 'slide'>('stomp');

  // Onion skin frames (up to 6 frames stored as dataURL or empty)
  const [onionIndex, setOnionIndex] = useState(0);
  const [onionFrames, setOnionFrames] = useState<string[]>(['', '', '', '', '', '']);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    if (!isPlaying || toolId === 'anim-onion-skin') return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setProgress((prev) => {
        const next = prev + dt * (fps / 48) * 0.45;
        return next > 1 ? next - 1 : next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, fps, toolId]);

  useEffect(() => {
    if (toolId !== 'anim-onion-skin' || !isPlaying) return;
    const id = window.setInterval(() => {
      setOnionIndex((i) => (i + 1) % 6);
    }, Math.max(80, Math.round(1000 / Math.max(6, Math.min(24, fps / 2)))));
    return () => window.clearInterval(id);
  }, [isPlaying, fps, toolId]);

  // Render procedural canvas frame
  useEffect(() => {
    if (toolId === 'anim-onion-skin') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Easing helper
    let t = progress;
    if (easing === 'easeInOut') {
      t = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    } else if (easing === 'spring') {
      t = 1 - Math.exp(-5 * t) * Math.cos(10 * t);
    }

    // Background grid
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#070C12');
    bg.addColorStop(1, '#0F1923');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    if (toolId === 'anim-keyframe-tween') {
      const cx = 110 + (W - 220) * t;
      const cy = H / 2 - Math.sin(t * Math.PI) * 70;
      const radius = 34 + Math.sin(t * Math.PI * 2) * 14;
      const rot = t * Math.PI * 2;

      // Guide curve
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(110, H / 2);
      ctx.quadraticCurveTo(W / 2, H / 2 - 140, W - 110, H / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Glow aura
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius * 2.2);
      glow.addColorStop(0, `rgba(${Math.round(56 + 180 * t)}, ${Math.round(189 - 60 * t)}, 248, 0.85)`);
      glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Morphing geometric core
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.fillStyle = t < 0.5 ? '#38BDF8' : '#A78BFA';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2;
      const sides = Math.round(4 + t * 4);
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const px = Math.cos(a) * radius;
        const py = Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '11px monospace';
      ctx.fillText(`A: ${startLabel}`, 24, H - 20);
      ctx.fillText(`B: ${endLabel}`, W - 150, H - 20);
    } else if (toolId === 'anim-puppet-rig') {
      const wave = isPlaying ? Math.sin(progress * Math.PI * 2) * 18 : 0;
      const rootX = W / 2;
      const rootY = H * 0.54 + Math.abs(wave) * 0.18;

      ctx.strokeStyle = '#38BDF8';
      ctx.lineCap = 'round';
      ctx.lineWidth = 10;

      // Legs
      const lLegA = ((stridePhase + wave) * Math.PI) / 180;
      const rLegA = ((-stridePhase - wave) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(rootX, rootY);
      ctx.lineTo(rootX + Math.sin(lLegA) * 78, rootY + Math.cos(lLegA) * 78);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(rootX, rootY);
      ctx.lineTo(rootX + Math.sin(rLegA) * 78, rootY + Math.cos(rLegA) * 78);
      ctx.stroke();

      // Torso
      const neckX = rootX + Math.sin((headTilt * Math.PI) / 180) * 12;
      const neckY = rootY - 72;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(rootX, rootY);
      ctx.lineTo(neckX, neckY);
      ctx.stroke();

      // Arms
      const lArmR = ((leftArm + wave * 0.8) * Math.PI) / 180;
      const rArmR = ((rightArm - wave * 0.8) * Math.PI) / 180;
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(neckX, neckY + 8);
      ctx.lineTo(neckX + Math.sin(lArmR) * 64, neckY + 8 + Math.cos(lArmR) * 64);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(neckX, neckY + 8);
      ctx.lineTo(neckX + Math.sin(rArmR) * 64, neckY + 8 + Math.cos(rArmR) * 64);
      ctx.stroke();

      // Head
      ctx.save();
      ctx.translate(neckX, neckY - 26);
      ctx.rotate((headTilt * Math.PI) / 180);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(7, -3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (toolId === 'anim-sprite-forge') {
      const palette =
        spriteTheme === 'cyber'
          ? ['#38BDF8', '#0EA5E9']
          : spriteTheme === 'emerald'
          ? ['#34D399', '#10B981']
          : ['#FBBF24', '#F59E0B'];
      const cols = 4;
      const rows = 2;
      const cellW = W / cols;
      const cellH = H / rows;
      const activeFrame = Math.floor(progress * 8) % 8;

      for (let i = 0; i < 8; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = col * cellW + cellW / 2;
        const cy = row * cellH + cellH / 2;
        const phase = (i / 8) * Math.PI * 2;
        const bob =
          spriteAction === 'jump'
            ? -Math.abs(Math.sin(phase / 2)) * 24
            : spriteAction === 'cast'
            ? Math.cos(phase) * 8
            : Math.sin(phase) * 6;

        ctx.strokeStyle = i === activeFrame ? palette[0] : 'rgba(148,163,184,0.18)';
        ctx.lineWidth = i === activeFrame ? 2 : 1;
        ctx.strokeRect(col * cellW + 8, row * cellH + 8, cellW - 16, cellH - 16);

        ctx.fillStyle = palette[0];
        ctx.beginPath();
        ctx.arc(cx, cy + bob - 14, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette[1];
        ctx.fillRect(cx - 10, cy + bob + 2, 20, 24);

        ctx.fillStyle = '#64748B';
        ctx.font = '10px monospace';
        ctx.fillText(`F0${i + 1}`, col * cellW + 14, row * cellH + 22);
      }
    } else if (toolId === 'anim-parallax-depth') {
      const shift = Math.sin(progress * Math.PI * 2) * (depthAmount * 0.45);
      const zoom = cameraMode === 'dolly' ? 1 + Math.sin(progress * Math.PI) * 0.14 : cameraMode === 'kenburns' ? 1 + progress * 0.18 : 1.06;

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-W / 2, -H / 2);

      // Far mountains (slow)
      ctx.fillStyle = '#0F2233';
      ctx.beginPath();
      ctx.moveTo(-40 + shift * 0.2, H);
      ctx.lineTo(140 + shift * 0.2, 110);
      ctx.lineTo(310 + shift * 0.2, 175);
      ctx.lineTo(480 + shift * 0.2, 95);
      ctx.lineTo(W + 40 + shift * 0.2, H);
      ctx.closePath();
      ctx.fill();

      // Midground ridges
      ctx.fillStyle = '#14334A';
      ctx.beginPath();
      ctx.moveTo(-40 + shift * 0.6, H);
      ctx.lineTo(180 + shift * 0.6, 170);
      ctx.lineTo(400 + shift * 0.6, 140);
      ctx.lineTo(W + 40 + shift * 0.6, H);
      ctx.closePath();
      ctx.fill();

      // Foreground silhouette (fast)
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(W / 2 - 42 + shift * 1.25, H - 105, 84, 70);
      ctx.fillStyle = '#082F49';
      ctx.fillRect(W / 2 - 28 + shift * 1.25, H - 90, 56, 38);
      ctx.restore();
    } else if (toolId === 'anim-kinetic-type') {
      const words = kineticHeadline.trim().split(/\s+/).filter(Boolean);
      const step = Math.floor(progress * words.length);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (kineticPreset === 'typewriter') {
        const full = kineticHeadline.slice(0, Math.max(1, Math.round(progress * kineticHeadline.length)));
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 30px sans-serif';
        ctx.fillText(full + '|', W / 2, H / 2);
      } else {
        const activeWord = words[step % Math.max(1, words.length)] || 'MOTION';
        const localT = (progress * words.length) % 1;
        const scale = kineticPreset === 'stomp' ? 1.35 - Math.min(0.35, localT * 0.6) : 1;
        const yOff = kineticPreset === 'slide' ? (1 - Math.min(1, localT * 2.5)) * 45 : 0;

        ctx.save();
        ctx.translate(W / 2, H / 2 + yOff);
        ctx.scale(scale, scale);
        ctx.fillStyle = '#38BDF8';
        ctx.font = '900 44px sans-serif';
        ctx.fillText(activeWord.toUpperCase(), 0, 0);
        ctx.restore();

        ctx.fillStyle = '#94A3B8';
        ctx.font = '12px monospace';
        ctx.fillText(kineticHeadline.toUpperCase(), W / 2, H - 30);
      }
    }
  }, [
    toolId,
    progress,
    easing,
    startLabel,
    endLabel,
    headTilt,
    leftArm,
    rightArm,
    stridePhase,
    spriteAction,
    spriteTheme,
    cameraMode,
    depthAmount,
    kineticHeadline,
    kineticPreset,
    isPlaying,
  ]);

  // Restore saved frame into drawing canvas for onion-skin tool
  useEffect(() => {
    if (toolId !== 'anim-onion-skin') return;
    const c = drawCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    const currentData = onionFrames[onionIndex];
    if (currentData) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0);
      img.src = currentData;
    }
  }, [toolId, onionIndex, onionFrames]);

  const handleDrawPointer = (e: React.PointerEvent<HTMLCanvasElement>, start: boolean) => {
    const c = drawCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * c.width;
    const y = ((e.clientY - rect.top) / rect.height) * c.height;
    if (start) {
      isDrawingRef.current = true;
      ctx.beginPath();
      ctx.moveTo(x, y);
      return;
    }
    if (!isDrawingRef.current) return;
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const commitCurrentOnionFrame = () => {
    isDrawingRef.current = false;
    const c = drawCanvasRef.current;
    if (!c) return;
    const url = c.toDataURL('image/png');
    setOnionFrames((prev) => prev.map((f, idx) => (idx === onionIndex ? url : f)));
  };

  const handleExport = () => {
    const target = toolId === 'anim-onion-skin' ? drawCanvasRef.current : canvasRef.current;
    if (!target) return;
    const url = target.toDataURL('image/png');
    downloadDataUrl(url, `${toolId}-frame.png`);
    onExportSuccess(`${toolId}-output.png`, url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 rounded-2xl bg-[#070B10] border border-[#26313A] p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlaying((p) => !p)}
              className="px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#050709] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {fps} FPS · {Math.round(progress * 100)}%
            </span>
          </div>

          <button
            onClick={handleExport}
            className="px-3.5 py-2 rounded-xl bg-[#10161B] hover:bg-[#18212A] border border-[#26313A] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download size={14} className="text-cyan-300" />
            <span>Export PNG</span>
          </button>
        </div>

        {toolId === 'anim-onion-skin' ? (
          <div className="space-y-3">
            <div className="relative rounded-xl overflow-hidden border border-white/10 bg-[#05080D] h-[320px]">
              {onionIndex > 0 && onionFrames[onionIndex - 1] && (
                <img
                  src={onionFrames[onionIndex - 1]}
                  alt="Previous ghost frame"
                  className="absolute inset-0 w-full h-full object-contain opacity-25 pointer-events-none"
                />
              )}
              {onionIndex < 5 && onionFrames[onionIndex + 1] && (
                <img
                  src={onionFrames[onionIndex + 1]}
                  alt="Next ghost frame"
                  className="absolute inset-0 w-full h-full object-contain opacity-20 pointer-events-none"
                />
              )}
              <canvas
                ref={drawCanvasRef}
                width={640}
                height={320}
                onPointerDown={(e) => handleDrawPointer(e, true)}
                onPointerMove={(e) => handleDrawPointer(e, false)}
                onPointerUp={commitCurrentOnionFrame}
                onPointerLeave={commitCurrentOnionFrame}
                className="relative z-10 w-full h-full cursor-crosshair touch-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {onionFrames.map((frame, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setIsPlaying(false);
                      setOnionIndex(i);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                      onionIndex === i
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-[#0A0E12] border-[#26313A] text-slate-400'
                    }`}
                  >
                    F{i + 1} {frame ? '●' : '○'}
                  </button>
                ))}
              </div>
              <button
                onClick={() =>
                  setOnionFrames((prev) => prev.map((f, i) => (i === onionIndex ? '' : f)))
                }
                className="px-3 py-1.5 rounded-lg bg-[#10161B] border border-[#26313A] text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Clear Frame {onionIndex + 1}
              </button>
            </div>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            width={640}
            height={320}
            className="w-full h-[320px] rounded-xl border border-white/10 bg-[#05080D]"
          />
        )}

        <div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(progress * 100)}
            onChange={(e) => {
              setIsPlaying(false);
              setProgress(Number(e.target.value) / 100);
            }}
            className="w-full accent-cyan-400"
          />
        </div>
      </div>

      <div className="lg:col-span-4 rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-4">
        <h3 className="text-sm font-bold text-white">Animation Parameters</h3>

        <div>
          <label className="text-xs text-slate-400 flex justify-between mb-1">
            <span>Frame Rate</span>
            <span className="font-mono text-white tabular-nums">{fps} FPS</span>
          </label>
          <input
            type="range"
            min={12}
            max={60}
            step={6}
            value={fps}
            onChange={(e) => setFps(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        {toolId === 'anim-keyframe-tween' && (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Keyframe A State</label>
              <input
                value={startLabel}
                onChange={(e) => setStartLabel(e.target.value)}
                className="w-full bg-[#050709] border border-[#26313A] rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Keyframe B State</label>
              <input
                value={endLabel}
                onChange={(e) => setEndLabel(e.target.value)}
                className="w-full bg-[#050709] border border-[#26313A] rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Easing Curve</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['linear', 'easeInOut', 'spring'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setEasing(mode)}
                    className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      easing === mode
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-[#050709] border-[#26313A] text-slate-400'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {toolId === 'anim-puppet-rig' && (
          <div className="space-y-3">
            {[
              { label: 'Head Tilt', value: headTilt, min: -40, max: 40, set: setHeadTilt },
              { label: 'Left Arm Angle', value: leftArm, min: -120, max: 60, set: setLeftArm },
              { label: 'Right Arm Angle', value: rightArm, min: -60, max: 120, set: setRightArm },
              { label: 'Stride Spread', value: stridePhase, min: 0, max: 50, set: setStridePhase },
            ].map((ctl) => (
              <div key={ctl.label}>
                <label className="text-xs text-slate-400 flex justify-between mb-1">
                  <span>{ctl.label}</span>
                  <span className="font-mono text-white tabular-nums">{ctl.value}°</span>
                </label>
                <input
                  type="range"
                  min={ctl.min}
                  max={ctl.max}
                  value={ctl.value}
                  onChange={(e) => ctl.set(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
            ))}
          </div>
        )}

        {toolId === 'anim-sprite-forge' && (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Motion Cycle</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['run', 'jump', 'cast'] as const).map((a) => (
                  <button
                    key={a}
                    onClick={() => setSpriteAction(a)}
                    className={`py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                      spriteAction === a
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-[#050709] border-[#26313A] text-slate-400'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Palette Theme</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['cyber', 'emerald', 'amber'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setSpriteTheme(p)}
                    className={`py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                      spriteTheme === p
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-[#050709] border-[#26313A] text-slate-400'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {toolId === 'anim-parallax-depth' && (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Camera Trajectory</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['dolly', 'orbit', 'kenburns'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setCameraMode(m)}
                    className={`py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                      cameraMode === m
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-[#050709] border-[#26313A] text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-400 flex justify-between mb-1">
                <span>Parallax Strength</span>
                <span className="font-mono text-white tabular-nums">{depthAmount}%</span>
              </label>
              <input
                type="range"
                min={10}
                max={100}
                value={depthAmount}
                onChange={(e) => setDepthAmount(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>
          </div>
        )}

        {toolId === 'anim-kinetic-type' && (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Headline Copy</label>
              <input
                value={kineticHeadline}
                onChange={(e) => setKineticHeadline(e.target.value)}
                className="w-full bg-[#050709] border border-[#26313A] rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Kinetic Behavior</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['stomp', 'typewriter', 'slide'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setKineticPreset(p)}
                    className={`py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                      kineticPreset === p
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-[#050709] border-[#26313A] text-slate-400'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. TIMELINE & CUT EDITOR WORKBENCH                                         */
/* -------------------------------------------------------------------------- */
interface ClipBlock {
  id: string;
  label: string;
  durationSec: number;
  color: string;
}

const TimelineEditorWorkbench: React.FC<{
  toolId: FeaturePageId;
  onExportSuccess: (label: string, url: string) => void;
}> = ({ toolId, onExportSuccess }) => {
  const [clips, setClips] = useState<ClipBlock[]>([
    { id: 'c1', label: 'Intro Hook', durationSec: 4, color: 'bg-rose-500/30 border-rose-400/60' },
    { id: 'c2', label: 'Product Reveal', durationSec: 6, color: 'bg-amber-500/30 border-amber-400/60' },
    { id: 'c3', label: 'Creator Demo', durationSec: 8, color: 'bg-cyan-500/30 border-cyan-400/60' },
    { id: 'c4', label: 'End Card CTA', durationSec: 4, color: 'bg-emerald-500/30 border-emerald-400/60' },
  ]);
  const [playheadSec, setPlayheadSec] = useState(3.2);
  const [selectedClipId, setSelectedClipId] = useState('c1');

  // Transcript words
  const [words, setWords] = useState([
    { id: 1, text: 'Welcome', filler: false, cut: false },
    { id: 2, text: 'um', filler: true, cut: false },
    { id: 3, text: 'to', filler: false, cut: false },
    { id: 4, text: 'our', filler: false, cut: false },
    { id: 5, text: 'new', filler: false, cut: false },
    { id: 6, text: '[2.4s pause]', filler: true, cut: false },
    { id: 7, text: 'AI', filler: false, cut: false },
    { id: 8, text: 'post-production', filler: false, cut: false },
    { id: 9, text: 'pipeline', filler: false, cut: false },
    { id: 10, text: 'like', filler: true, cut: false },
    { id: 11, text: 'built', filler: false, cut: false },
    { id: 12, text: 'for', filler: false, cut: false },
    { id: 13, text: 'fast', filler: false, cut: false },
    { id: 14, text: 'cuts.', filler: false, cut: false },
  ]);

  // Captions
  const [captionStyle, setCaptionStyle] = useState<'hormozi' | 'doc' | 'neon'>('hormozi');
  const [captionFontSize, setCaptionFontSize] = useState(28);
  const [captionLine, setCaptionLine] = useState('Edit sequences twice as fast');

  // Scene cuts
  const [jlOffsetMs, setJlOffsetMs] = useState(-350);

  // B-Roll matcher
  const [brollRows, setBrollRows] = useState([
    { cue: '00:02', keyword: 'studio lighting setup', mode: 'Full Cutaway', active: true },
    { cue: '00:08', keyword: 'timeline keyframe zoom', mode: 'Picture-in-Picture', active: true },
    { cue: '00:15', keyword: 'final 4K delivery monitor', mode: 'Split Vertical', active: false },
  ]);

  // Exporter
  const [exportAspect, setExportAspect] = useState<'16:9' | '9:16' | '1:1' | '4:5'>('16:9');
  const [exportRes, setExportRes] = useState<'1080p' | '4K'>('4K');

  const totalSec = useMemo(() => clips.reduce((acc, c) => acc + c.durationSec, 0), [clips]);

  const splitSelectedClip = () => {
    setClips((prev) => {
      const idx = prev.findIndex((c) => c.id === selectedClipId);
      if (idx === -1 || prev[idx].durationSec < 2) return prev;
      const target = prev[idx];
      const half = Math.max(1, Math.floor(target.durationSec / 2));
      const rem = target.durationSec - half;
      const clone = [...prev];
      clone.splice(
        idx,
        1,
        { ...target, durationSec: half },
        { ...target, id: `${target.id}-${Date.now()}`, label: `${target.label} Pt.2`, durationSec: rem }
      );
      return clone;
    });
  };

  const exportTimelineManifest = () => {
    if (toolId === 'edit-kinetic-captions') {
      const srt = `1\n00:00:00,000 --> 00:00:03,000\n${captionLine}\n\n2\n00:00:03,100 --> 00:00:06,000\nRendered with ${captionStyle.toUpperCase()} preset\n`;
      downloadTextBlob(srt, 'captions.srt');
      onExportSuccess('captions.srt', 'data:text/plain;base64,' + btoa(srt));
      return;
    }

    const payload = JSON.stringify(
      {
        toolId,
        aspect: exportAspect,
        resolution: exportRes,
        totalDurationSec: totalSec,
        jlOffsetMs,
        clips,
        activeTranscript: words.filter((w) => !w.cut).map((w) => w.text).join(' '),
        brollRows: brollRows.filter((r) => r.active),
      },
      null,
      2
    );
    downloadTextBlob(payload, `${toolId}-sequence.json`, 'application/json');
    onExportSuccess(`${toolId}-sequence.json`, 'data:application/json;base64,' + btoa(payload));
  };

  return (
    <div className="space-y-6">
      {/* Shared Program Monitor */}
      <div className="rounded-2xl bg-[#070B10] border border-[#26313A] p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 flex justify-center bg-[#04060A] rounded-xl border border-white/5 p-6">
          <div
            className={`relative rounded-xl bg-gradient-to-br from-[#121A24] via-[#0B1018] to-[#1A1016] border border-white/15 flex flex-col items-center justify-center p-6 text-center overflow-hidden ${
              exportAspect === '9:16'
                ? 'w-44 h-72'
                : exportAspect === '1:1'
                ? 'w-64 h-64'
                : exportAspect === '4:5'
                ? 'w-56 h-68'
                : 'w-full max-w-md aspect-video'
            }`}
          >
            <div className="text-[11px] font-mono text-rose-300 mb-2 tabular-nums">
              {playheadSec.toFixed(1)}s / {totalSec.toFixed(1)}s · {exportAspect} · {exportRes}
            </div>
            <div className="text-sm font-bold text-white">
              {clips.find((c) => c.id === selectedClipId)?.label || clips[0]?.label}
            </div>

            {toolId === 'edit-kinetic-captions' && (
              <div
                style={{ fontSize: `${Math.min(32, Math.max(14, captionFontSize * 0.65))}px` }}
                className={`mt-4 px-3 py-1.5 rounded-lg font-extrabold tracking-tight ${
                  captionStyle === 'hormozi'
                    ? 'bg-amber-400 text-[#050709] uppercase'
                    : captionStyle === 'neon'
                    ? 'text-cyan-300 border border-cyan-400/50 bg-cyan-950/60'
                    : 'text-white bg-black/75 border border-white/15'
                }`}
              >
                {captionLine}
              </div>
            )}

            <div className="absolute bottom-2 right-3 text-[10px] font-mono text-slate-500">
              SAFE ZONE
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400">Playhead Scrub</span>
            <span className="text-xs font-mono text-rose-300 tabular-nums">
              {playheadSec.toFixed(1)}s
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, totalSec)}
            step={0.1}
            value={Math.min(playheadSec, totalSec)}
            onChange={(e) => setPlayheadSec(Number(e.target.value))}
            className="w-full accent-rose-400"
          />

          <div className="flex flex-wrap gap-2">
            <button
              onClick={splitSelectedClip}
              className="px-3.5 py-2 rounded-xl bg-[#121920] hover:bg-[#1A242E] border border-[#26313A] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Scissors size={14} className="text-rose-300" />
              <span>Split Clip</span>
            </button>
            <button
              onClick={exportTimelineManifest}
              className="px-3.5 py-2 rounded-xl bg-rose-400 hover:bg-rose-300 text-[#050709] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>{toolId === 'edit-kinetic-captions' ? 'Export .SRT' : 'Export Cut Manifest'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mode-Specific Interactive Panels */}
      {toolId === 'edit-transcript-cut' ? (
        <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">Transcript Word Cutter</h3>
              <p className="text-xs text-slate-400">
                Click any word or highlighted pause/filler to remove it from the timeline.
              </p>
            </div>
            <button
              onClick={() =>
                setWords((prev) => prev.map((w) => (w.filler ? { ...w, cut: true } : w)))
              }
              className="px-3.5 py-2 rounded-xl bg-rose-400 hover:bg-rose-300 text-[#050709] text-xs font-bold cursor-pointer"
            >
              Strip All Fillers & Pauses
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {words.map((w) => (
              <button
                key={w.id}
                onClick={() =>
                  setWords((prev) =>
                    prev.map((x) => (x.id === w.id ? { ...x, cut: !x.cut } : x))
                  )
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer transition-colors ${
                  w.cut
                    ? 'bg-red-950/40 border-red-500/40 text-slate-500 line-through'
                    : w.filler
                    ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                    : 'bg-[#10161B] border-[#26313A] text-white'
                }`}
              >
                {w.text}
              </button>
            ))}
          </div>
        </div>
      ) : toolId === 'edit-kinetic-captions' ? (
        <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs text-slate-400 block mb-1">Active Caption Line</label>
            <input
              value={captionLine}
              onChange={(e) => setCaptionLine(e.target.value)}
              className="w-full bg-[#050709] border border-[#26313A] rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Caption Style</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['hormozi', 'doc', 'neon'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setCaptionStyle(s)}
                  className={`py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                    captionStyle === s
                      ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                      : 'bg-[#050709] border-[#26313A] text-slate-400'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 flex justify-between mb-1">
              <span>Font Scale</span>
              <span className="font-mono text-white tabular-nums">{captionFontSize}px</span>
            </label>
            <input
              type="range"
              min={18}
              max={48}
              value={captionFontSize}
              onChange={(e) => setCaptionFontSize(Number(e.target.value))}
              className="w-full accent-rose-400"
            />
          </div>
        </div>
      ) : toolId === 'edit-broll-matcher' ? (
        <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Auto-Matched B-Roll Cue Sheet</h3>
          <div className="space-y-2">
            {brollRows.map((row, idx) => (
              <div
                key={row.cue}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#070B10] border border-[#26313A]"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-rose-300 tabular-nums">{row.cue}</span>
                  <span className="text-xs font-semibold text-white">{row.keyword}</span>
                  <span className="text-xs text-slate-400">{row.mode}</span>
                </div>
                <button
                  onClick={() =>
                    setBrollRows((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, active: !r.active } : r))
                    )
                  }
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    row.active
                      ? 'bg-rose-400 text-[#050709] border-transparent'
                      : 'bg-[#10161B] text-slate-300 border-[#26313A]'
                  }`}
                >
                  {row.active ? 'Inserted' : 'Insert B-Roll'}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-white">Multi-Track Sequence</h3>
            {toolId === 'edit-scene-detector' && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400">J/L-Cut Audio Lead:</span>
                <input
                  type="range"
                  min={-1000}
                  max={1000}
                  step={50}
                  value={jlOffsetMs}
                  onChange={(e) => setJlOffsetMs(Number(e.target.value))}
                  className="accent-rose-400"
                />
                <span className="text-xs font-mono text-rose-300 tabular-nums">{jlOffsetMs}ms</span>
              </div>
            )}
            {toolId === 'edit-master-exporter' && (
              <div className="flex items-center gap-2">
                {(['16:9', '9:16', '1:1', '4:5'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setExportAspect(r)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                      exportAspect === r
                        ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                        : 'bg-[#050709] border-[#26313A] text-slate-400'
                    }`}
                  >
                    {r}
                  </button>
                ))}
                {(['1080p', '4K'] as const).map((res) => (
                  <button
                    key={res}
                    onClick={() => setExportRes(res)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                      exportRes === res
                        ? 'bg-white text-[#050709] border-transparent font-bold'
                        : 'bg-[#050709] border-[#26313A] text-slate-400'
                    }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {clips.map((clip) => (
              <button
                key={clip.id}
                onClick={() => setSelectedClipId(clip.id)}
                style={{ flexGrow: clip.durationSec }}
                className={`min-w-[110px] p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  clip.color
                } ${selectedClipId === clip.id ? 'ring-2 ring-white/70' : 'opacity-85 hover:opacity-100'}`}
              >
                <div className="text-xs font-bold text-white truncate">{clip.label}</div>
                <div className="text-[11px] font-mono text-slate-200 mt-1 tabular-nums">
                  {clip.durationSec}s
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. COLOR & FINISHING LAB WORKBENCH                                         */
/* -------------------------------------------------------------------------- */
const ColorLabWorkbench: React.FC<{
  toolId: FeaturePageId;
  onExportSuccess: (label: string, url: string) => void;
}> = ({ toolId, onExportSuccess }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [exposure, setExposure] = useState(105);
  const [contrast, setContrast] = useState(110);
  const [saturation, setSaturation] = useState(112);
  const [warmth, setWarmth] = useState(12);
  const [tint, setTint] = useState(0);
  const [grain, setGrain] = useState(toolId === 'color-film-texture' ? 28 : 8);
  const [lutName, setLutName] = useState('Kodak 2383 Print');
  const [skinSmooth, setSkinSmooth] = useState(30);
  const [histogram, setHistogram] = useState<{ r: number[]; g: number[]; b: number[] }>({
    r: [],
    g: [],
    b: [],
  });

  const applyPreset = (name: string) => {
    setLutName(name);
    if (name === 'Teal & Orange') {
      setExposure(102);
      setContrast(118);
      setSaturation(122);
      setWarmth(18);
      setTint(-8);
    } else if (name === 'Kodak 2383 Print') {
      setExposure(105);
      setContrast(114);
      setSaturation(108);
      setWarmth(10);
      setTint(2);
    } else if (name === 'Bleach Noir') {
      setExposure(96);
      setContrast(132);
      setSaturation(45);
      setWarmth(-6);
      setTint(0);
    } else {
      setExposure(100);
      setContrast(100);
      setSaturation(100);
      setWarmth(0);
      setTint(0);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    const renderSampleAndGrade = (img?: HTMLImageElement) => {
      ctx.clearRect(0, 0, W, H);
      ctx.filter = `brightness(${exposure}%) contrast(${contrast}%) saturate(${saturation}%) ${
        toolId === 'color-skin-retouch' ? `blur(${(skinSmooth / 100) * 0.8}px)` : ''
      }`;

      if (img) {
        ctx.drawImage(img, 0, 0, W, H);
      } else {
        // Procedural studio gradient & portrait silhouette so tool works with zero external fetch
        const sky = ctx.createLinearGradient(0, 0, W, H);
        sky.addColorStop(0, '#1B2D42');
        sky.addColorStop(0.55, '#D98A4E');
        sky.addColorStop(1, '#121822');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Sun highlight
        const sun = ctx.createRadialGradient(W * 0.68, H * 0.34, 8, W * 0.68, H * 0.34, 150);
        sun.addColorStop(0, 'rgba(255, 240, 210, 0.95)');
        sun.addColorStop(1, 'rgba(255, 180, 90, 0)');
        ctx.fillStyle = sun;
        ctx.fillRect(0, 0, W, H);

        // Foreground hills & subject circle
        ctx.fillStyle = '#18222F';
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(W * 0.45, H * 0.58);
        ctx.lineTo(W, H * 0.72);
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#E5B293';
        ctx.beginPath();
        ctx.arc(W * 0.34, H * 0.56, 42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.filter = 'none';

      // Apply warmth / tint overlay
      if (warmth !== 0 || tint !== 0) {
        ctx.fillStyle =
          warmth >= 0
            ? `rgba(255, 165, 60, ${Math.min(0.24, Math.abs(warmth) / 220)})`
            : `rgba(56, 189, 248, ${Math.min(0.24, Math.abs(warmth) / 220)})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Film grain
      if (grain > 0) {
        const step = 4;
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let y = 0; y < H; y += step * 2) {
          for (let x = 0; x < W; x += step * 3) {
            if (((x * 13 + y * 7) % 100) < grain) {
              ctx.fillRect(x, y, 2, 2);
            }
          }
        }
      }

      // Sample 24-bin RGB histogram from rendered pixels
      const pixels = ctx.getImageData(0, 0, W, H).data;
      const bins = 24;
      const rB = new Array(bins).fill(0);
      const gB = new Array(bins).fill(0);
      const bB = new Array(bins).fill(0);
      for (let i = 0; i < pixels.length; i += 64) {
        rB[Math.min(bins - 1, Math.floor((pixels[i] / 256) * bins))]++;
        gB[Math.min(bins - 1, Math.floor((pixels[i + 1] / 256) * bins))]++;
        bB[Math.min(bins - 1, Math.floor((pixels[i + 2] / 256) * bins))]++;
      }
      const maxVal = Math.max(1, ...rB, ...gB, ...bB);
      setHistogram({
        r: rB.map((v) => Math.round((v / maxVal) * 100)),
        g: gB.map((v) => Math.round((v / maxVal) * 100)),
        b: bB.map((v) => Math.round((v / maxVal) * 100)),
      });
    };

    if (sourceUrl) {
      const img = new Image();
      img.onload = () => renderSampleAndGrade(img);
      img.src = sourceUrl;
    } else {
      renderSampleAndGrade();
    }
  }, [sourceUrl, exposure, contrast, saturation, warmth, tint, grain, skinSmooth, toolId]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setSourceUrl(String(reader.result));
    reader.readAsDataURL(f);
  };

  const handleExportStill = () => {
    const c = canvasRef.current;
    if (!c) return;
    const url = c.toDataURL('image/png');
    downloadDataUrl(url, `${toolId}-graded.png`);
    onExportSuccess(`${toolId}-graded.png`, url);
  };

  const handleExportCubeLut = () => {
    const eMult = exposure / 100;
    const lines = [
      `TITLE "${lutName}"`,
      'LUT_3D_SIZE 2',
      '0.0000 0.0000 0.0000',
      `${Math.min(1, 1 * eMult).toFixed(4)} 0.0000 0.0000`,
      `0.0000 ${Math.min(1, 1 * eMult).toFixed(4)} 0.0000`,
      `${Math.min(1, 1 * eMult).toFixed(4)} ${Math.min(1, 1 * eMult).toFixed(4)} 0.0000`,
      `0.0000 0.0000 ${Math.min(1, 1 * eMult).toFixed(4)}`,
      `${Math.min(1, 1 * eMult).toFixed(4)} 0.0000 ${Math.min(1, 1 * eMult).toFixed(4)}`,
      `0.0000 ${Math.min(1, 1 * eMult).toFixed(4)} ${Math.min(1, 1 * eMult).toFixed(4)}`,
      '1.0000 1.0000 1.0000',
    ].join('\n');
    downloadTextBlob(lines, `${lutName.toLowerCase().replace(/\s+/g, '-')}.cube`);
    onExportSuccess(`${lutName}.cube`, 'data:text/plain;base64,' + btoa(lines));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 space-y-4">
        <div className="rounded-2xl bg-[#070B10] border border-[#26313A] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="px-3.5 py-2 rounded-xl bg-[#10161B] hover:bg-[#19222B] border border-[#26313A] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer">
              <Upload size={14} className="text-amber-300" />
              <span>Load Photo</span>
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>

            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCubeLut}
                className="px-3 py-2 rounded-xl bg-[#10161B] border border-[#26313A] text-xs font-semibold text-amber-200 hover:text-white cursor-pointer"
              >
                Export .CUBE LUT
              </button>
              <button
                onClick={handleExportStill}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#050709] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} />
                <span>Export Graded PNG</span>
              </button>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={640}
            height={340}
            className="w-full h-[340px] rounded-xl border border-white/10"
          />

          {/* Live RGB Parade / Waveform Histogram */}
          <div className="rounded-xl bg-[#04060A] border border-white/10 p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Live RGB Histogram Scopes</span>
              <span className="tabular-nums">LUT: {lutName}</span>
            </div>
            <div className="h-16 flex items-end gap-1">
              {histogram.r.map((rv, idx) => (
                <div key={idx} className="flex-1 flex items-end gap-px h-full">
                  <div className="flex-1 bg-rose-400/70 rounded-t-xs" style={{ height: `${rv}%` }} />
                  <div
                    className="flex-1 bg-emerald-400/70 rounded-t-xs"
                    style={{ height: `${histogram.g[idx] || 0}%` }}
                  />
                  <div
                    className="flex-1 bg-sky-400/70 rounded-t-xs"
                    style={{ height: `${histogram.b[idx] || 0}%` }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-4">
        <h3 className="text-sm font-bold text-white">Color & Finishing Controls</h3>

        <div className="grid grid-cols-2 gap-1.5">
          {['Kodak 2383 Print', 'Teal & Orange', 'Bleach Noir', 'Neutral Rec.709'].map((preset) => (
            <button
              key={preset}
              onClick={() => applyPreset(preset)}
              className={`px-2.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer truncate ${
                lutName === preset
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-[#050709] border-[#26313A] text-slate-400 hover:text-white'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        {[
          { label: 'Exposure', val: exposure, min: 60, max: 150, unit: '%', set: setExposure },
          { label: 'Contrast', val: contrast, min: 60, max: 160, unit: '%', set: setContrast },
          { label: 'Saturation', val: saturation, min: 0, max: 180, unit: '%', set: setSaturation },
          { label: 'Warmth / Temp', val: warmth, min: -40, max: 40, unit: '', set: setWarmth },
          { label: '35mm Film Grain', val: grain, min: 0, max: 60, unit: '%', set: setGrain },
          ...(toolId === 'color-skin-retouch'
            ? [{ label: 'Skin Smoothness', val: skinSmooth, min: 0, max: 80, unit: '%', set: setSkinSmooth }]
            : []),
        ].map((ctl) => (
          <div key={ctl.label}>
            <label className="text-xs text-slate-400 flex justify-between mb-1">
              <span>{ctl.label}</span>
              <span className="font-mono text-white tabular-nums">
                {ctl.val}
                {ctl.unit}
              </span>
            </label>
            <input
              type="range"
              min={ctl.min}
              max={ctl.max}
              value={ctl.val}
              onChange={(e) => ctl.set(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. AUDIO & MUSIC STUDIO WORKBENCH (Real Web Audio API Synth)               */
/* -------------------------------------------------------------------------- */
const AudioStudioWorkbench: React.FC<{
  toolId: FeaturePageId;
  onExportSuccess: (label: string, url: string) => void;
}> = ({ toolId, onExportSuccess }) => {
  const [bpm, setBpm] = useState(118);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // 4-stem levels
  const [stems, setStems] = useState([
    { id: 'vocals', name: 'Vocals / Dialogue', level: 88, muted: false, solo: false },
    { id: 'drums', name: 'Drums & Transients', level: 76, muted: false, solo: false },
    { id: 'bass', name: 'Sub Bass', level: 70, muted: false, solo: false },
    { id: 'synth', name: 'Harmony Synth', level: 82, muted: false, solo: false },
  ]);

  // 16-step pattern for 4 rows
  const [grid, setGrid] = useState<boolean[][]>([
    [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
    [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, true],
    [true, false, false, true, false, false, true, false, true, false, false, true, false, false, true, false],
    [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
  ]);

  // Voice master preset
  const [voicePreset, setVoicePreset] = useState<'podcast' | 'trailer' | 'studio'>('podcast');
  const [lufsTarget, setLufsTarget] = useState(-14);

  // Dubbing script
  const [dubTargetLang, setDubTargetLang] = useState<'Spanish' | 'Japanese' | 'French'>('Spanish');
  const [dubSourceText, setDubSourceText] = useState(
    'Every frame in this sequence locks cleanly to the musical beat.'
  );

  const playTriggerSound = (row: number) => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      const freqs = [110, 220, 65.4, 440];
      osc.type = row === 0 ? 'sine' : row === 2 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freqs[row] || 220, now);
      if (row === 0) osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {
      // Audio context blocked or unavailable
    }
  };

  useEffect(() => {
    if (!isPlaying) return;
    const msPerStep = (60 / bpm / 4) * 1000;
    const id = window.setInterval(() => {
      setActiveStep((prev) => {
        const next = (prev + 1) % 16;
        grid.forEach((rowArr, rIdx) => {
          const stem = stems[rIdx];
          const anySolo = stems.some((s) => s.solo);
          const audible = anySolo ? stem?.solo : !stem?.muted;
          if (rowArr[next] && audible) {
            playTriggerSound(rIdx);
          }
        });
        return next;
      });
    }, msPerStep);
    return () => window.clearInterval(id);
  }, [isPlaying, bpm, grid, stems]);

  const beatMarkers = useMemo(() => {
    const secPerBeat = 60 / bpm;
    return Array.from({ length: 8 }, (_, i) => ({
      bar: `Beat ${i + 1}`,
      timestamp: (i * secPerBeat).toFixed(2) + 's',
      cutType: i % 4 === 0 ? 'Hard Scene Drop' : 'Micro Cut',
    }));
  }, [bpm]);

  const dubTranslations: Record<string, string> = {
    Spanish: 'Cada fotograma de esta secuencia se sincroniza exactamente con el ritmo musical.',
    Japanese: 'このシーケンスのすべてのフレームは音楽のビートに正確に同期します。',
    French: 'Chaque image de cette séquence se cale avec précision sur le tempo musical.',
  };

  const handleExportAudioCue = () => {
    const payload = JSON.stringify(
      {
        toolId,
        bpm,
        lufsTarget,
        voicePreset,
        stems,
        beatMarkers,
        dubTargetLang,
        dubText: dubTranslations[dubTargetLang],
      },
      null,
      2
    );
    downloadTextBlob(payload, `${toolId}-mix-cues.json`, 'application/json');
    onExportSuccess(`${toolId}-mix-cues.json`, 'data:application/json;base64,' + btoa(payload));
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#070B10] border border-[#26313A] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsPlaying((p) => !p)}
            className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#050709] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            <span>{isPlaying ? 'Stop Synth Preview' : 'Play Web Audio Preview'}</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <span>Tempo</span>
            <input
              type="range"
              min={70}
              max={160}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="w-28 accent-emerald-400"
            />
            <span className="tabular-nums text-emerald-300">{bpm} BPM</span>
          </div>
        </div>

        <button
          onClick={handleExportAudioCue}
          className="px-3.5 py-2 rounded-xl bg-[#10161B] hover:bg-[#19222B] border border-[#26313A] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
        >
          <Download size={14} className="text-emerald-300" />
          <span>Export Mix Spec</span>
        </button>
      </div>

      {toolId === 'audio-stem-splitter' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {stems.map((s, idx) => (
            <div
              key={s.id}
              className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">{s.name}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() =>
                      setStems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, muted: !x.muted } : x))
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                      s.muted
                        ? 'bg-red-500/20 border-red-400 text-red-200'
                        : 'bg-[#10161B] border-[#26313A] text-slate-300'
                    }`}
                  >
                    M
                  </button>
                  <button
                    onClick={() =>
                      setStems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, solo: !x.solo } : x))
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                      s.solo
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#10161B] border-[#26313A] text-slate-300'
                    }`}
                  >
                    S
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={s.level}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setStems((prev) => prev.map((x, i) => (i === idx ? { ...x, level: val } : x)));
                }}
                className="w-full accent-emerald-400"
              />
              <div className="text-xs font-mono text-slate-400 tabular-nums">
                Gain: {s.level}%
              </div>
            </div>
          ))}
        </div>
      )}

      {toolId === 'audio-music-forge' && (
        <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-3 overflow-x-auto">
          <div className="text-xs font-mono text-slate-400">
            16-Step Procedural Backing Sequencer (Click pads to toggle)
          </div>
          {['Kick / Impact', 'Snare / Snap', 'Sub Bass', 'Lead Synth'].map((rowLabel, rIdx) => (
            <div key={rowLabel} className="flex items-center gap-3 min-w-[640px]">
              <span className="w-28 text-xs font-semibold text-slate-300 shrink-0">{rowLabel}</span>
              <div
                className="flex-1 grid gap-1"
                style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
              >
                {grid[rIdx].map((active, stepIdx) => (
                  <button
                    key={stepIdx}
                    onClick={() =>
                      setGrid((prev) =>
                        prev.map((r, ri) =>
                          ri === rIdx ? r.map((v, si) => (si === stepIdx ? !v : v)) : r
                        )
                      )
                    }
                    className={`h-8 rounded-md border cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-400 border-emerald-300'
                        : stepIdx === activeStep && isPlaying
                        ? 'bg-white/20 border-white/40'
                        : 'bg-[#050709] border-[#26313A]'
                    }`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {toolId === 'audio-voice-master' && (
        <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-white">Broadcast Mastering Chain</h3>
            <div className="grid grid-cols-3 gap-2">
              {(['podcast', 'trailer', 'studio'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setVoicePreset(p)}
                  className={`py-2 rounded-xl text-xs font-semibold capitalize border cursor-pointer ${
                    voicePreset === p
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-[#050709] border-[#26313A] text-slate-400'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-slate-400 flex justify-between">
              <span>Loudness Ceiling Target</span>
              <span className="font-mono text-emerald-300 tabular-nums">{lufsTarget} LUFS</span>
            </label>
            <input
              type="range"
              min={-24}
              max={-9}
              value={lufsTarget}
              onChange={(e) => setLufsTarget(Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </div>
        </div>
      )}

      {toolId === 'audio-beat-sync' && (
        <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Detected Cut Markers at {bpm} BPM</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {beatMarkers.map((m) => (
              <div
                key={m.bar}
                className="rounded-xl bg-[#070B10] border border-[#26313A] p-3 space-y-1"
              >
                <div className="text-xs font-mono text-emerald-300 tabular-nums">{m.timestamp}</div>
                <div className="text-xs font-bold text-white">{m.bar}</div>
                <div className="text-[11px] text-slate-400">{m.cutType}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {toolId === 'audio-dubbing-sync' && (
        <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label className="text-xs text-slate-400">Source Narration Script</label>
            <textarea
              rows={3}
              value={dubSourceText}
              onChange={(e) => setDubSourceText(e.target.value)}
              className="w-full bg-[#050709] border border-[#26313A] rounded-xl p-3 text-xs text-white"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Time-Matched Dub Track</span>
              <div className="flex gap-1.5">
                {(['Spanish', 'Japanese', 'French'] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => setDubTargetLang(l)}
                    className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${
                      dubTargetLang === l
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#050709] border-[#26313A] text-slate-400'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#070B10] border border-emerald-400/30 text-xs text-slate-200 leading-relaxed">
              {dubTranslations[dubTargetLang]}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. BRAND & BATCH ENGINE WORKBENCH                                          */
/* -------------------------------------------------------------------------- */
const BrandBatchWorkbench: React.FC<{
  toolId: FeaturePageId;
  onExportSuccess: (label: string, url: string) => void;
}> = ({ toolId, onExportSuccess }) => {
  // Batch CSV rows
  const [rows, setRows] = useState([
    { id: 1, headline: 'Autumn Studio Drop', cta: 'Shop Collection', bg: '#1E1B4B' },
    { id: 2, headline: '4K Mastering Suite', cta: 'Start Rendering', bg: '#0F292E' },
    { id: 3, headline: 'Creator Pro Tier', cta: 'Upgrade Today', bg: '#2D142C' },
  ]);

  // 3D Mockup surface
  const [surface, setSurface] = useState<'box' | 'can' | 'tee'>('box');
  const [brandTitle, setBrandTitle] = useState('ALGO STUDIO');
  const [brandColor, setBrandColor] = useState('#A78BFA');
  const mockupCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // WCAG Contrast checker
  const [fgHex, setFgHex] = useState('#F8FAFC');
  const [bgHex, setBgHex] = useState('#1E1B4B');

  // Reverse prompt analyzer
  const [refPalette, setRefPalette] = useState(['#0F172A', '#38BDF8', '#A78BFA', '#F59E0B']);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Compare slider
  const [splitPos, setSplitPos] = useState(52);

  // Draw 3D Mockup on canvas
  useEffect(() => {
    if (toolId !== 'batch-3d-mockup') return;
    const c = mockupCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const W = c.width;
    const H = c.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070B10';
    ctx.fillRect(0, 0, W, H);

    // Pedestal shadow
    const sh = ctx.createRadialGradient(W / 2, H * 0.78, 12, W / 2, H * 0.78, 140);
    sh.addColorStop(0, 'rgba(0,0,0,0.85)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, H * 0.65, W, 100);

    if (surface === 'box') {
      // Front face
      ctx.fillStyle = brandColor;
      ctx.fillRect(W / 2 - 90, 75, 135, 175);
      // Side perspective face
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(W / 2 + 45, 75);
      ctx.lineTo(W / 2 + 95, 95);
      ctx.lineTo(W / 2 + 95, 232);
      ctx.lineTo(W / 2 + 45, 250);
      ctx.closePath();
      ctx.fill();
    } else if (surface === 'can') {
      const grad = ctx.createLinearGradient(W / 2 - 65, 0, W / 2 + 65, 0);
      grad.addColorStop(0, '#0F172A');
      grad.addColorStop(0.35, brandColor);
      grad.addColorStop(0.75, '#E2E8F0');
      grad.addColorStop(1, '#1E293B');
      ctx.fillStyle = grad;
      ctx.fillRect(W / 2 - 62, 68, 124, 185);
    } else {
      // Minimal apparel silhouette
      ctx.fillStyle = brandColor;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 55, 72);
      ctx.lineTo(W / 2 - 110, 115);
      ctx.lineTo(W / 2 - 80, 145);
      ctx.lineTo(W / 2 - 55, 128);
      ctx.lineTo(W / 2 - 55, 245);
      ctx.lineTo(W / 2 + 55, 245);
      ctx.lineTo(W / 2 + 55, 128);
      ctx.lineTo(W / 2 + 80, 145);
      ctx.lineTo(W / 2 + 110, 115);
      ctx.lineTo(W / 2 + 55, 72);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#050709';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(brandTitle.toUpperCase(), surface === 'box' ? W / 2 - 22 : W / 2, 165);
  }, [toolId, surface, brandTitle, brandColor]);

  // Compute WCAG luminance contrast ratio
  const contrastRatio = useMemo(() => {
    const lum = (hex: string) => {
      const clean = hex.replace('#', '');
      const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
      if (Number.isNaN(n)) return 0.5;
      const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    };
    const l1 = lum(fgHex);
    const l2 = lum(bgHex);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }, [fgHex, bgHex]);

  const reversePromptString = `Editorial commercial photograph, ${refPalette.join(
    ', '
  )} harmonic palette, 50mm anamorphic prime f/1.8, soft key rim light, crisp micro-contrast`;

  const handleReferenceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 40;
        c.height = 40;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 40, 40);
        const samples = [
          [8, 8],
          [32, 8],
          [20, 20],
          [30, 32],
        ].map(([x, y]) => {
          const d = ctx.getImageData(x, y, 1, 1).data;
          return (
            '#' +
            [d[0], d[1], d[2]]
              .map((v) => v.toString(16).padStart(2, '0'))
              .join('')
              .toUpperCase()
          );
        });
        setRefPalette(samples);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  if (toolId === 'batch-csv-generator') {
    const exportCsv = () => {
      const csv = ['headline,cta,bgColor', ...rows.map((r) => `"${r.headline}","${r.cta}",${r.bg}`)].join('\n');
      downloadTextBlob(csv, 'campaign-batch.csv', 'text/csv');
      onExportSuccess('campaign-batch.csv', 'data:text/csv;base64,' + btoa(csv));
    };

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            Edit any campaign row below to preview & export bulk banner deliverables.
          </div>
          <div className="flex gap-2">
            <button
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  { id: Date.now(), headline: 'New Campaign Variant', cta: 'Learn More', bg: '#1E293B' },
                ])
              }
              className="px-3 py-2 rounded-xl bg-[#10161B] border border-[#26313A] text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
            >
              <Plus size={14} />
              <span>Add Variant</span>
            </button>
            <button
              onClick={exportCsv}
              className="px-3.5 py-2 rounded-xl bg-violet-400 hover:bg-violet-300 text-[#050709] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Export Batch CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {rows.map((r, idx) => (
            <div
              key={r.id}
              className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-4 space-y-3"
            >
              <div
                className="h-36 rounded-xl p-4 flex flex-col justify-between border border-white/10"
                style={{ backgroundColor: r.bg }}
              >
                <div className="text-base font-bold text-white">{r.headline}</div>
                <span className="self-start px-3 py-1 rounded-lg bg-white text-[#050709] text-xs font-bold">
                  {r.cta}
                </span>
              </div>
              <input
                value={r.headline}
                onChange={(e) =>
                  setRows((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, headline: e.target.value } : x))
                  )
                }
                className="w-full bg-[#050709] border border-[#26313A] rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
              <input
                value={r.cta}
                onChange={(e) =>
                  setRows((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, cta: e.target.value } : x))
                  )
                }
                className="w-full bg-[#050709] border border-[#26313A] rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (toolId === 'batch-3d-mockup') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-2xl bg-[#070B10] border border-[#26313A] p-4 space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-xs font-mono text-violet-300">Perspective Mockup Canvas</span>
            <button
              onClick={() => {
                const c = mockupCanvasRef.current;
                if (!c) return;
                const url = c.toDataURL('image/png');
                downloadDataUrl(url, `mockup-${surface}.png`);
                onExportSuccess(`mockup-${surface}.png`, url);
              }}
              className="px-3.5 py-2 rounded-xl bg-violet-400 hover:bg-violet-300 text-[#050709] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Export Mockup PNG</span>
            </button>
          </div>
          <canvas
            ref={mockupCanvasRef}
            width={640}
            height={310}
            className="w-full h-[310px] rounded-xl border border-white/10"
          />
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-4">
          <h3 className="text-sm font-bold text-white">Mockup Controls</h3>
          <div className="grid grid-cols-3 gap-1.5">
            {(['box', 'can', 'tee'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSurface(s)}
                className={`py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                  surface === s
                    ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                    : 'bg-[#050709] border-[#26313A] text-slate-400'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Brand Mark Text</label>
            <input
              value={brandTitle}
              onChange={(e) => setBrandTitle(e.target.value)}
              className="w-full bg-[#050709] border border-[#26313A] rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Primary Surface Hex</label>
            <input
              type="color"
              value={brandColor}
              onChange={(e) => setBrandColor(e.target.value)}
              className="w-full h-10 rounded-xl bg-transparent border border-[#26313A] cursor-pointer"
            />
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'batch-brand-vault') {
    const tokensJson = JSON.stringify({ foreground: fgHex, background: bgHex, contrastRatio: Number(contrastRatio.toFixed(2)) }, null, 2);
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div
          className="rounded-2xl border border-[#26313A] p-8 flex flex-col justify-between min-h-[240px]"
          style={{ backgroundColor: bgHex, color: fgHex }}
        >
          <div className="text-xs font-mono opacity-80">Brand Safe Zone Specimen</div>
          <div className="text-2xl font-bold">Accessible Visual Identity</div>
          <div className="text-xs font-mono tabular-nums">
            Contrast Ratio {contrastRatio.toFixed(2)}:1 · {contrastRatio >= 4.5 ? 'WCAG AA PASS' : 'NEEDS MORE CONTRAST'}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Text Color</label>
              <input
                type="color"
                value={fgHex}
                onChange={(e) => setFgHex(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#26313A] cursor-pointer"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Surface Color</label>
              <input
                type="color"
                value={bgHex}
                onChange={(e) => setBgHex(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#26313A] cursor-pointer"
              />
            </div>
          </div>

          <button
            onClick={() => {
              downloadTextBlob(tokensJson, 'brand-tokens.json', 'application/json');
              onExportSuccess('brand-tokens.json', 'data:application/json;base64,' + btoa(tokensJson));
            }}
            className="w-full py-2.5 rounded-xl bg-violet-400 hover:bg-violet-300 text-[#050709] text-xs font-bold cursor-pointer"
          >
            Export Brand Tokens JSON
          </button>
        </div>
      </div>
    );
  }

  if (toolId === 'batch-reverse-prompt') {
    return (
      <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">Reference Image Optical & Palette Extractor</h3>
            <p className="text-xs text-slate-400">
              Upload any image to extract dominant swatches and compile a reusable prompt blueprint.
            </p>
          </div>
          <label className="px-3.5 py-2 rounded-xl bg-violet-400 hover:bg-violet-300 text-[#050709] text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Upload size={14} />
            <span>Analyze Image</span>
            <input type="file" accept="image/*" onChange={handleReferenceUpload} className="hidden" />
          </label>
        </div>

        <div className="grid grid-cols-4 gap-3">
          {refPalette.map((hex, i) => (
            <div key={`${hex}-${i}`} className="rounded-xl border border-white/10 overflow-hidden">
              <div className="h-14" style={{ backgroundColor: hex }} />
              <div className="p-2 bg-[#070B10] text-xs font-mono text-slate-200">{hex}</div>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-[#070B10] border border-[#26313A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-mono text-slate-200 leading-relaxed">{reversePromptString}</p>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(reversePromptString);
              setCopiedPrompt(true);
              setTimeout(() => setCopiedPrompt(false), 1800);
            }}
            className="px-3.5 py-2 rounded-xl bg-[#121920] border border-[#26313A] text-xs font-semibold text-white shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            {copiedPrompt ? <Check size={14} className="text-emerald-300" /> : <Copy size={14} />}
            <span>{copiedPrompt ? 'Copied' : 'Copy Prompt'}</span>
          </button>
        </div>
      </div>
    );
  }

  // batch-compare-slider
  return (
    <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono text-slate-300">Before / After Interactive Split Wipe</span>
        <span className="text-xs font-mono text-violet-300 tabular-nums">{splitPos}%</span>
      </div>

      <div className="relative h-[300px] rounded-xl overflow-hidden border border-white/10 select-none">
        {/* After layer */}
        <div className="absolute inset-0 bg-gradient-to-tr from-[#0B1D2E] via-[#4C1D95] to-[#F59E0B] flex items-center justify-end p-6">
          <span className="px-3 py-1 rounded-lg bg-black/60 text-xs font-mono text-violet-200">
            AFTER · GRADED 4K
          </span>
        </div>

        {/* Before clipped layer */}
        <div
          className="absolute inset-0 bg-gradient-to-tr from-slate-800 via-slate-600 to-slate-400 flex items-center justify-start p-6"
          style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
        >
          <span className="px-3 py-1 rounded-lg bg-black/60 text-xs font-mono text-slate-200">
            BEFORE · RAW LOG
          </span>
        </div>

        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)]"
          style={{ left: `${splitPos}%` }}
        />
      </div>

      <input
        type="range"
        min={5}
        max={95}
        value={splitPos}
        onChange={(e) => setSplitPos(Number(e.target.value))}
        className="w-full accent-violet-400"
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* UNIFIED SHELL FOR ALL 5 NEW EDITING SECTIONS                               */
/* -------------------------------------------------------------------------- */
export const EditingSuiteWorkbenches: React.FC<EditingSuiteWorkbenchesProps> = ({
  toolId,
  onNavigate,
  requireSignIn,
  deductTokens,
  onMediaGenerated,
}) => {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const feature = featuresData[toolId];
  const suite =
    SUITE_CONTEXTS.find((s) => s.tools.includes(toolId)) || SUITE_CONTEXTS[0];

  const handleExportSuccess = (label: string, url: string) => {
    if (!requireSignIn()) return;
    const cost = feature?.tokenCost ?? 0;
    if (cost > 0 && !deductTokens(cost, `${feature?.name || toolId} export`)) {
      return;
    }
    const assetType: Asset['type'] = url.startsWith('data:image') ? 'image' : 'document';
    onMediaGenerated(label, assetType, Math.max(1024, url.length), url);
    setStatusMessage(`Saved "${label}" and downloaded output.`);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Header & Section Navigation */}
      <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <button
              onClick={() => onNavigate(suite.sectionId)}
              className={`hover:text-white cursor-pointer ${suite.accentText}`}
            >
              {suite.sectionLabel}
            </button>
            <span className="text-slate-600">/</span>
            <span className="text-white font-semibold">{feature?.name || toolId}</span>
          </div>

          <button
            onClick={() => onNavigate(suite.sectionId)}
            className="px-3.5 py-1.5 rounded-xl bg-[#10161B] hover:bg-[#19222B] border border-[#26313A] text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft size={13} />
            <span>Back to {suite.sectionLabel}</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">{feature?.name}</h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">{feature?.description}</p>
          </div>
          <div className="text-xs font-mono text-slate-300 shrink-0 tabular-nums">
            {(feature?.tokenCost ?? 0) === 0 ? 'Free Tool' : `${feature?.tokenCost} Credits / Export`}
          </div>
        </div>

        {/* Sibling Tool Switcher within the same Section */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-white/5">
          {suite.tools.map((siblingId) => {
            const sibling = featuresData[siblingId];
            if (!sibling) return null;
            const active = siblingId === toolId;
            return (
              <button
                key={siblingId}
                onClick={() => onNavigate(siblingId)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                  active
                    ? `${suite.accentBg} ${suite.accentText} ${suite.accentBorder}`
                    : 'bg-[#070B10] border-[#26313A] text-slate-400 hover:text-white'
                }`}
              >
                {sibling.name}
              </button>
            );
          })}
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-4 py-2.5 text-xs font-medium text-emerald-200 flex items-center gap-2">
          <Check size={14} />
          <span>{statusMessage}</span>
        </div>
      )}

      {suite.sectionId === 'section-ai-animator' && (
        <AnimatorWorkbench toolId={toolId} onExportSuccess={handleExportSuccess} />
      )}
      {suite.sectionId === 'section-timeline-editor' && (
        <TimelineEditorWorkbench toolId={toolId} onExportSuccess={handleExportSuccess} />
      )}
      {suite.sectionId === 'section-color-finishing' && (
        <ColorLabWorkbench toolId={toolId} onExportSuccess={handleExportSuccess} />
      )}
      {suite.sectionId === 'section-ai-audio-studio' && (
        <AudioStudioWorkbench toolId={toolId} onExportSuccess={handleExportSuccess} />
      )}
      {suite.sectionId === 'section-brand-batch' && (
        <BrandBatchWorkbench toolId={toolId} onExportSuccess={handleExportSuccess} />
      )}
    </div>
  );
};

export default EditingSuiteWorkbenches;
