import React, { useRef } from 'react';
import {
  RefreshCw,
  PlusCircle,
  Brush,
  Upload,
  Camera,
  Sparkles,
  Loader2,
  X,
  Mic,
  Volume2,
  CheckCircle2,
  Film,
} from 'lucide-react';
import type { CinemaShot, VisualReferenceAsset } from '../../services/cinemaStudioTypes';
import { TokenPricing } from '../../services/tokenPricingConfig';

interface DirectorShotWorkstationProps {
  shots: CinemaShot[];
  activeShotIdx: number;
  onSelectShot: (idx: number) => void;
  onUpdateShot: (idx: number, updates: Partial<CinemaShot>) => void;
  onReshootShot: (idx: number) => Promise<void>;
  onExtendShot: (idx: number) => Promise<void>;
  onGenerateAltTake: (idx: number) => Promise<void>;
  onOpenVfxFix: () => void;
  onCaptureCurrentFrame: (target: 'start' | 'end') => void;
  referenceAssets: VisualReferenceAsset[];
  reshootingShotId: string | null;
  extendingShotId: string | null;
  isProducingReel: boolean;
}

const VOICE_OPTIONS = ['Executive Narrator', 'Hero Baritone', 'Lead Alto', 'Documentary Sage'];
const SCORE_OPTIONS: NonNullable<CinemaShot['scoreIntensity']>[] = ['none', 'low', 'balanced', 'dramatic'];

const DirectorShotWorkstation: React.FC<DirectorShotWorkstationProps> = ({
  shots,
  activeShotIdx,
  onSelectShot,
  onUpdateShot,
  onReshootShot,
  onExtendShot,
  onGenerateAltTake,
  onOpenVfxFix,
  onCaptureCurrentFrame,
  referenceAssets,
  reshootingShotId,
  extendingShotId,
  isProducingReel,
}) => {
  const startFrameInputRef = useRef<HTMLInputElement | null>(null);
  const endFrameInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const currentShot = shots[activeShotIdx] || null;
  if (!currentShot) return null;

  const handleFrameFile = (e: React.ChangeEvent<HTMLInputElement>, key: 'startFrameUrl' | 'endFrameUrl') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateShot(activeShotIdx, { [key]: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateShot(activeShotIdx, { customAudioUrl: reader.result, customAudioName: file.name });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const insertTagIntoShotPrompt = (tag: string) => {
    const normalized = tag.startsWith('@') ? tag : `@${tag}`;
    const existing = currentShot.visualPrompt || '';
    if (existing.includes(normalized)) return;
    onUpdateShot(activeShotIdx, { visualPrompt: `${normalized} — ${existing}` });
  };

  return (
    <div className="bg-[#0A0D12] border border-[#232B36] rounded-2xl p-5 space-y-4">
      {/* Clickable 4-to-6 Shot Visual Filmstrip right above Inspector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-mono text-[#9AA4B2]">
          <span className="text-[#E5B869] font-bold">SHOT WORKSTATION FILMSTRIP</span>
          <span className="tabular-nums">
            Editing Shot 0{currentShot.shotNumber} of 0{shots.length} · {currentShot.durationSec}s
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {shots.map((s, idx) => {
            const active = idx === activeShotIdx;
            const ready = s.status === 'ready' && !!s.videoUrl;
            return (
              <button
                key={s.id}
                onClick={() => onSelectShot(idx)}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#171D28] border-[#E5B869] text-white'
                    : 'bg-[#0E1219] border-[#232B36] text-[#A8B0B7] hover:border-[#3A4759] hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className={active ? 'text-[#E5B869] font-bold' : 'text-[#9AA4B2]'}>
                    SHOT 0{s.shotNumber}
                  </span>
                  {ready ? (
                    <CheckCircle2 size={11} className="text-emerald-400" />
                  ) : (
                    <Film size={11} className="text-[#6F7982]" />
                  )}
                </div>
                <div className="text-xs font-semibold truncate mt-1">{s.title}</div>
                <div className="text-[10px] font-mono text-[#7D8794] mt-0.5 tabular-nums">
                  {s.durationSec}s {s.isPreviewDraft ? '· 480p' : ready ? '· Ready' : '· Draft'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inspector Header & Shot Actions */}
      <div className="pt-3 border-t border-[#1D242E] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#E5B869]">
          <span>SHOT 0{currentShot.shotNumber} INSPECTOR</span>
          <span className="text-[#3C4655]">·</span>
          <span className="text-[#CBD3DC]">{currentShot.beatType}</span>
          <span className="text-[#3C4655]">·</span>
          <span className="text-[#9AA4B2]">{currentShot.cameraAngle || 'Wide-Angle'}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onExtendShot(activeShotIdx)}
            disabled={extendingShotId === currentShot.id || isProducingReel}
            className="px-3 py-1.5 rounded-lg bg-[#121822] hover:bg-[#1B2432] border border-[#2B3543] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {extendingShotId === currentShot.id ? (
              <Loader2 size={12} className="animate-spin text-[#E5B869]" />
            ) : (
              <PlusCircle size={12} className="text-[#E5B869]" />
            )}
            <span>+5s Extend ({TokenPricing.features.cinemaExtendScene} Credits)</span>
          </button>

          <button
            onClick={onOpenVfxFix}
            className="px-3 py-1.5 rounded-lg bg-[#121822] hover:bg-[#1B2432] border border-[#2B3543] text-xs font-semibold text-[#CBD3DC] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Brush size={12} className="text-[#E5B869]" />
            <span>Region Inpaint</span>
          </button>

          <button
            onClick={() => onGenerateAltTake(activeShotIdx)}
            disabled={reshootingShotId === currentShot.id || isProducingReel}
            className="px-3 py-1.5 rounded-lg bg-[#121822] hover:bg-[#1B2432] border border-[#2B3543] text-xs font-semibold text-[#CBD3DC] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Sparkles size={12} className="text-[#E5B869]" />
            <span>Alt Take</span>
          </button>

          <button
            onClick={() => onReshootShot(activeShotIdx)}
            disabled={reshootingShotId === currentShot.id || isProducingReel}
            className="px-3 py-1.5 rounded-lg bg-[#141A23] hover:bg-[#1E2735] border border-[#E5B869]/45 text-xs font-bold text-[#E5B869] flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {reshootingShotId === currentShot.id ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <RefreshCw size={12} />
            )}
            <span>Re-Shoot ({TokenPricing.features.cinemaDirectorReshoot} Credits)</span>
          </button>
        </div>
      </div>

      {/* First-Frame & End-Frame Anchors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          {
            key: 'startFrameUrl' as const,
            label: 'Start Frame Anchor (First Frame)',
            val: currentShot.startFrameUrl,
            inputRef: startFrameInputRef,
            captureTarget: 'start' as const,
          },
          {
            key: 'endFrameUrl' as const,
            label: 'End Frame Anchor (Target Resolve)',
            val: currentShot.endFrameUrl,
            inputRef: endFrameInputRef,
            captureTarget: 'end' as const,
          },
        ].map(anchor => (
          <div
            key={anchor.key}
            className="p-3 rounded-xl bg-[#0E1219] border border-[#232B36] flex items-center gap-3"
          >
            <div className="w-20 h-14 rounded-lg bg-[#080B10] border border-[#2B3543] overflow-hidden shrink-0 flex items-center justify-center text-[10px] font-mono text-[#7D8794]">
              {anchor.val ? (
                <img src={anchor.val} alt={anchor.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <span>EMPTY</span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-[11px] font-mono text-[#CBD3DC] truncate">{anchor.label}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => anchor.inputRef.current?.click()}
                  className="px-2.5 py-1 rounded bg-[#151C26] hover:bg-[#1E2837] text-[11px] text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Upload size={11} className="text-[#E5B869]" />
                  <span>Upload</span>
                </button>
                <button
                  onClick={() => onCaptureCurrentFrame(anchor.captureTarget)}
                  className="px-2.5 py-1 rounded bg-[#151C26] hover:bg-[#1E2837] text-[11px] text-[#CBD3DC] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Camera size={11} className="text-[#E5B869]" />
                  <span>Grab Frame</span>
                </button>
                {anchor.val && (
                  <button
                    onClick={() => onUpdateShot(activeShotIdx, { [anchor.key]: '' })}
                    className="p-1 rounded text-[#7D8794] hover:text-rose-400 cursor-pointer"
                    title="Clear frame"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
              <input
                ref={anchor.inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => handleFrameFile(e, anchor.key)}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Reference @Tag Quick Inserters */}
      {referenceAssets.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono text-[#9AA4B2]">Click tag to insert into Shot 0{currentShot.shotNumber}:</span>
          {referenceAssets.map(ref => (
            <button
              key={ref.id}
              onClick={() => insertTagIntoShotPrompt(ref.tag)}
              className="px-2.5 py-1 rounded-lg bg-[#141A23] hover:bg-[#1E2735] border border-[#E5B869]/35 font-mono text-[11px] text-[#E5B869] cursor-pointer whitespace-nowrap"
            >
              {ref.tag}
            </button>
          ))}
        </div>
      )}

      {/* Shot Visual Prompt & Narration + Audio Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-mono text-[#9AA4B2] mb-1">
            Visual Shot Prompt
          </label>
          <textarea
            rows={3}
            value={currentShot.visualPrompt}
            onChange={e => onUpdateShot(activeShotIdx, { visualPrompt: e.target.value })}
            className="w-full px-3 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] focus:border-[#E5B869] text-xs text-white outline-none resize-none"
          />
        </div>

        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-mono text-[#9AA4B2] mb-1">
              Executive Narration / Dialogue Cue
            </label>
            <textarea
              rows={2}
              value={currentShot.narrationCue}
              onChange={e =>
                onUpdateShot(activeShotIdx, { narrationCue: e.target.value, dialogueText: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] focus:border-[#E5B869] text-xs text-white outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <select
              value={currentShot.voiceActor || VOICE_OPTIONS[0]}
              onChange={e => onUpdateShot(activeShotIdx, { voiceActor: e.target.value })}
              className="px-2.5 py-1.5 rounded-lg bg-[#0E1219] border border-[#232B36] text-[11px] text-white outline-none"
              title="Voice Actor"
            >
              {VOICE_OPTIONS.map(v => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>

            <select
              value={currentShot.scoreIntensity || 'balanced'}
              onChange={e =>
                onUpdateShot(activeShotIdx, { scoreIntensity: e.target.value as CinemaShot['scoreIntensity'] })
              }
              className="px-2.5 py-1.5 rounded-lg bg-[#0E1219] border border-[#232B36] text-[11px] text-white outline-none capitalize"
              title="Background Score"
            >
              {SCORE_OPTIONS.map(s => (
                <option key={s} value={s}>Score: {s}</option>
              ))}
            </select>

            <button
              onClick={() => audioInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-[#121822] hover:bg-[#1B2432] border border-[#232B36] text-[11px] text-[#CBD3DC] hover:text-white flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap truncate"
            >
              <Volume2 size={11} className="text-[#E5B869] shrink-0" />
              <span className="truncate">{currentShot.customAudioName ? 'Audio Locked' : 'Attach .mp3'}</span>
            </button>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleAudioFile}
            />
          </div>
        </div>
      </div>

      {/* Alternative Takes Strip if generated */}
      {Array.isArray(currentShot.altTakes) && currentShot.altTakes.length > 0 && (
        <div className="pt-2 border-t border-[#1D242E] flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono text-[#9AA4B2] flex items-center gap-1">
            <Mic size={12} className="text-[#E5B869]" /> Takes:
          </span>
          {currentShot.altTakes.map((takeUrl, tIdx) => (
            <button
              key={tIdx}
              onClick={() => onUpdateShot(activeShotIdx, { videoUrl: takeUrl })}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer ${
                currentShot.videoUrl === takeUrl
                  ? 'bg-[#E5B869] text-[#050709] border-[#E5B869] font-bold'
                  : 'bg-[#0E1219] border-[#232B36] text-[#CBD3DC]'
              }`}
            >
              Take 0{tIdx + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default DirectorShotWorkstation;
