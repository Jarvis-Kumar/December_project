import React, { useState } from 'react';
import {
  Compass,
  ShieldAlert,
  CheckCircle2,
  GripVertical,
  Sparkles,
  Download,
  FileText,
  Film,
  Loader2,
  Sliders,
  Layers,
  Clapperboard,
} from 'lucide-react';
import type {
  CinemaShot,
  ContinuityReport,
  AiDirectorRecommendation,
  ShotTransitionType,
} from '../../services/cinemaStudioTypes';

// =========================================================================
// STORYBOARD STUDIO + ALTERNATIVE ENDINGS
// =========================================================================
export const StoryboardStudioView: React.FC<{
  shots: CinemaShot[];
  activeShotIdx: number;
  onSelectShot: (idx: number) => void;
  onUpdateShot: (idx: number, updates: Partial<CinemaShot>) => void;
  onGenerateAltEndings: () => Promise<void>;
  altEndings: { title: string; summary: string; shotPrompt: string; narrationCue: string }[];
  isLoadingEndings: boolean;
  onApplyEnding: (ending: { title: string; shotPrompt: string; narrationCue: string }) => void;
}> = ({
  shots,
  activeShotIdx,
  onSelectShot,
  onUpdateShot,
  onGenerateAltEndings,
  altEndings,
  isLoadingEndings,
  onApplyEnding,
}) => (
  <div className="space-y-6">
    <div className="bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1D242E]">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Layers size={16} className="text-[#E5B869]" />
            <span>Pre-Visualization Storyboard Grid</span>
          </h2>
          <p className="text-xs text-[#9AA4B2]">
            Inspect framing beats, edit scene prompts, and approve pacing before spending 4K mastering credits.
          </p>
        </div>
        <button
          onClick={onGenerateAltEndings}
          disabled={isLoadingEndings}
          className="px-4 py-2 rounded-xl bg-[#141A23] hover:bg-[#1E2735] border border-[#E5B869]/45 text-xs font-semibold text-[#E5B869] flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
        >
          {isLoadingEndings ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          <span>Generate 3 Alternative Endings</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {shots.map((shot, idx) => (
          <div
            key={shot.id}
            onClick={() => onSelectShot(idx)}
            className={`rounded-xl border p-4 space-y-3 cursor-pointer transition-colors ${
              idx === activeShotIdx
                ? 'bg-[#161C26] border-[#E5B869]'
                : 'bg-[#0E1219] border-[#232B36] hover:border-[#3A4759]'
            }`}
          >
            <div className="aspect-video rounded-lg bg-[#050709] border border-[#232B36] overflow-hidden relative flex items-center justify-center">
              {shot.videoUrl ? (
                <video src={shot.videoUrl} muted playsInline className="w-full h-full object-cover" />
              ) : shot.startFrameUrl ? (
                <img src={shot.startFrameUrl} alt={shot.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <div className="p-4 text-center space-y-1">
                  <div className="text-[10px] font-mono text-[#E5B869]">SHOT 0{shot.shotNumber} · {shot.cameraAngle || 'Wide'}</div>
                  <div className="text-xs font-bold text-white">{shot.title}</div>
                  <div className="text-[11px] text-[#9AA4B2] line-clamp-2">{shot.lightingSetup}</div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#E5B869] font-bold">SCENE 0{shot.shotNumber}</span>
                <span className="text-[#9AA4B2] tabular-nums">{shot.durationSec}s · {shot.cameraMove}</span>
              </div>
              <textarea
                rows={2}
                value={shot.visualPrompt}
                onClick={e => e.stopPropagation()}
                onChange={e => onUpdateShot(idx, { visualPrompt: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#080B10] border border-[#232B36] focus:border-[#E5B869] text-xs text-white outline-none resize-none"
              />
            </div>
          </div>
        ))}
      </div>
    </div>

    {altEndings.length > 0 && (
      <div className="bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-white">Alternative Finale Options (Click to Apply to Final Scene)</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {altEndings.map((end, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-[#0E1219] border border-[#232B36] flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#E5B869]">{end.title}</div>
                <p className="text-xs text-[#CBD3DC]">{end.summary}</p>
                <p className="text-[11px] text-[#7D8794] italic">&ldquo;{end.narrationCue}&rdquo;</p>
              </div>
              <button
                onClick={() => onApplyEnding(end)}
                className="w-full py-2 rounded-lg bg-[#E5B869] hover:bg-[#f0c87e] text-[#050709] text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Apply to Final Scene
              </button>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

// =========================================================================
// DIRECTOR CONTROLS (AI DIRECTOR + CAMERA BLOCKING + CONTINUITY INTELLIGENCE)
// =========================================================================
export const DirectorControlsView: React.FC<{
  brief: string;
  aiRecommendation: AiDirectorRecommendation | null;
  continuityReport: ContinuityReport | null;
  isCalibrating: boolean;
  isAuditingContinuity: boolean;
  onRunAiDirector: () => Promise<void>;
  onApplyRecommendation: (rec: AiDirectorRecommendation) => void;
  onRunContinuityAudit: () => Promise<void>;
  cameraAngle: string;
  cameraSpeed: number;
  onChangeCameraSpeed: (speed: number) => void;
}> = ({
  aiRecommendation,
  continuityReport,
  isCalibrating,
  isAuditingContinuity,
  onRunAiDirector,
  onApplyRecommendation,
  onRunContinuityAudit,
  cameraAngle,
  cameraSpeed,
  onChangeCameraSpeed,
}) => (
  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
    <div className="xl:col-span-6 bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1D242E]">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Compass size={16} className="text-[#E5B869]" />
            <span>AI Director &amp; Virtual Camera Blocking</span>
          </h2>
          <p className="text-xs text-[#9AA4B2]">
            Automatically selects camera body, focal lens, rig velocity, lighting mood, and framing angle from your script.
          </p>
        </div>
        <button
          onClick={onRunAiDirector}
          disabled={isCalibrating}
          className="px-4 py-2 rounded-xl bg-[#E5B869] hover:bg-[#f0c87e] text-[#050709] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
        >
          {isCalibrating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          <span>Calibrate Optics</span>
        </button>
      </div>

      {/* Overhead Stage Blocking Preview */}
      <div className="rounded-xl bg-[#070A0F] border border-[#232B36] p-5 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono text-[#9AA4B2]">
          <span>STAGE BLOCKING DIAGRAM</span>
          <span className="text-[#E5B869] tabular-nums">{cameraAngle} · Velocity {cameraSpeed}/10</span>
        </div>
        <div className="h-44 rounded-lg border border-dashed border-[#2A3342] relative flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(229,184,105,0.08),transparent_70%)]">
          <div className="w-12 h-12 rounded-full border-2 border-[#E5B869] flex items-center justify-center text-[10px] font-mono text-[#E5B869]">
            SUBJECT
          </div>
          <div
            className="absolute bottom-4 px-3 py-1.5 rounded-lg bg-[#141A23] border border-[#E5B869]/50 text-[11px] font-mono text-white"
            style={{ transform: `translateX(${(cameraSpeed - 5) * 14}px)` }}
          >
            CAMERA RIG ({cameraAngle})
          </div>
        </div>
        <div className="flex items-center gap-3 pt-1">
          <span className="text-xs font-mono text-[#A8B0B7] whitespace-nowrap">Dolly / Rig Velocity</span>
          <input
            type="range"
            min={1}
            max={10}
            value={cameraSpeed}
            onChange={e => onChangeCameraSpeed(Number(e.target.value))}
            className="flex-1 accent-[#E5B869]"
          />
          <span className="text-xs font-mono text-[#E5B869] tabular-nums w-8 text-right">{cameraSpeed}x</span>
        </div>
      </div>

      {aiRecommendation && (
        <div className="p-4 rounded-xl bg-[#0E1219] border border-[#E5B869]/40 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#E5B869]">AI Director Optical Spec</span>
            <button
              onClick={() => onApplyRecommendation(aiRecommendation)}
              className="px-3 py-1.5 rounded-lg bg-[#E5B869] text-[#050709] text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Apply Preset
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono text-[#CBD3DC]">
            <div>Sensor: {aiRecommendation.cameraRig}</div>
            <div>Lens: {aiRecommendation.lensFocal}</div>
            <div>Rig: {aiRecommendation.motionRig}</div>
            <div>LUT: {aiRecommendation.colorLut}</div>
          </div>
          <p className="text-xs text-[#9AA4B2]">{aiRecommendation.rationale}</p>
        </div>
      )}
    </div>

    {/* Right: Continuity Intelligence Audit */}
    <div className="xl:col-span-6 bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1D242E]">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <CheckCircle2 size={16} className="text-[#E5B869]" />
            <span>Scene Continuity Intelligence</span>
          </h2>
          <p className="text-xs text-[#9AA4B2]">
            Audits character appearance, wardrobe persistence, props, weather, and lighting across every scene.
          </p>
        </div>
        <button
          onClick={onRunContinuityAudit}
          disabled={isAuditingContinuity}
          className="px-4 py-2 rounded-xl bg-[#141A23] hover:bg-[#1E2735] border border-[#E5B869]/45 text-xs font-semibold text-[#E5B869] flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
        >
          {isAuditingContinuity ? <Loader2 size={14} className="animate-spin" /> : <Sliders size={14} />}
          <span>Run Continuity Audit</span>
        </button>
      </div>

      {!continuityReport ? (
        <div className="py-12 text-center border border-dashed border-[#232B36] rounded-xl text-xs text-[#9AA4B2]">
          Click &ldquo;Run Continuity Audit&rdquo; to scan all storyboard scenes for character, outfit, prop, and lighting consistency.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="p-3.5 rounded-xl bg-[#0E1219] border border-[#232B36] flex items-center justify-between">
            <span className="text-xs text-[#CBD3DC]">{continuityReport.summary}</span>
            <span className="text-xs font-mono font-bold text-[#E5B869] shrink-0 ml-3">{continuityReport.overallScore}</span>
          </div>
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto">
            {continuityReport.issues.map((issue, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-[#0E1219] border border-[#232B36] space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-white flex items-center gap-1.5">
                    {issue.severity === 'warning' ? (
                      <ShieldAlert size={13} className="text-amber-400" />
                    ) : (
                      <CheckCircle2 size={13} className="text-emerald-400" />
                    )}
                    Shot 0{issue.shotNumber} · {issue.category.toUpperCase()}
                  </span>
                </div>
                <p className="text-xs text-[#CBD3DC]">{issue.message}</p>
                <p className="text-[11px] text-[#E5B869]">Fix: {issue.suggestedFix}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  </div>
);

// =========================================================================
// SCENE BUILDER (DRAG & DROP NLE TIMELINE + TRANSITIONS + CREDITS EDITOR)
// =========================================================================
const TRANSITION_OPTIONS: ShotTransitionType[] = ['cut', 'crossfade', 'whip-pan', 'dissolve', 'dip-to-black'];

export const SceneBuilderView: React.FC<{
  shots: CinemaShot[];
  onReorderShots: (fromIdx: number, toIdx: number) => void;
  onUpdateShot: (idx: number, updates: Partial<CinemaShot>) => void;
  title: string;
  brandName: string;
  closingCta: string;
  onChangeTitle: (v: string) => void;
  onChangeBrand: (v: string) => void;
  onChangeClosing: (v: string) => void;
}> = ({
  shots,
  onReorderShots,
  onUpdateShot,
  title,
  brandName,
  closingCta,
  onChangeTitle,
  onChangeBrand,
  onChangeClosing,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const totalRuntime = shots.reduce((acc, s) => acc + Number(s.durationSec || 4), 0);

  return (
    <div className="space-y-6">
      <div className="bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1D242E]">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Clapperboard size={16} className="text-[#E5B869]" />
              <span>Multi-Shot Drag &amp; Drop Sequence Timeline</span>
            </h2>
            <p className="text-xs text-[#9AA4B2]">
              Drag scene cards to reorder sequence timing, adjust per-shot duration, and set cut transitions.
            </p>
          </div>
          <span className="text-xs font-mono text-[#E5B869] tabular-nums">
            Total Sequence Runtime: {totalRuntime}s
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {shots.map((shot, idx) => (
            <div
              key={shot.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={e => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null && dragIdx !== idx) {
                  onReorderShots(dragIdx, idx);
                }
                setDragIdx(null);
              }}
              className={`p-4 rounded-xl bg-[#0E1219] border transition-colors cursor-grab active:cursor-grabbing space-y-3 ${
                dragIdx === idx ? 'border-[#E5B869]' : 'border-[#232B36] hover:border-[#3A4759]'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-mono text-[#E5B869] font-bold">
                  <GripVertical size={14} className="text-[#7D8794]" />
                  <span>SLOT 0{idx + 1} (SHOT 0{shot.shotNumber})</span>
                </div>
                <span className="text-xs font-mono text-[#CBD3DC] tabular-nums">{shot.durationSec}s</span>
              </div>

              <div className="text-xs font-bold text-white truncate">{shot.title}</div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[#7D8794] mb-1">Duration (sec)</label>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={shot.durationSec}
                    onChange={e => onUpdateShot(idx, { durationSec: Math.max(2, Math.min(20, Number(e.target.value) || 4)) })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#080B10] border border-[#232B36] text-xs font-mono text-white outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[#7D8794] mb-1">Transition Out</label>
                  <select
                    value={shot.transition || 'cut'}
                    onChange={e => onUpdateShot(idx, { transition: e.target.value as ShotTransitionType })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#080B10] border border-[#232B36] text-xs text-white outline-none capitalize"
                  >
                    {TRANSITION_OPTIONS.map(tr => (
                      <option key={tr} value={tr}>{tr}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Opening & Closing Credits Slate Editor */}
      <div className="bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-white">Opening Title &amp; Closing Endboard Credits</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">Opening Film Title</label>
            <input
              type="text"
              value={title}
              onChange={e => onChangeTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] text-sm text-white outline-none focus:border-[#E5B869]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">Studio / Production House</label>
            <input
              type="text"
              value={brandName}
              onChange={e => onChangeBrand(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] text-sm text-white outline-none focus:border-[#E5B869]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">Closing Credits / Endboard</label>
            <input
              type="text"
              value={closingCta}
              onChange={e => onChangeClosing(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] text-sm text-white outline-none focus:border-[#E5B869]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// FINAL PRODUCTION (COLOR, AUDIO BALANCE, SUBTITLES & EXPORTS)
// =========================================================================
export const FinalProductionView: React.FC<{
  shots: CinemaShot[];
  title: string;
  colorLut: string;
  resolution: string;
  fps: number;
  onExportVideo: (quality: '4K' | '480p') => void;
  onExportSrt: () => void;
  onExportJson: () => void;
  isExporting: boolean;
}> = ({
  shots,
  title,
  colorLut,
  resolution,
  fps,
  onExportVideo,
  onExportSrt,
  onExportJson,
  isExporting,
}) => {
  const readyCount = shots.filter(s => !!s.videoUrl).length;
  return (
    <div className="bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1D242E]">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Film size={16} className="text-[#E5B869]" />
            <span>Final Mastering &amp; Delivery Suite</span>
          </h2>
          <p className="text-xs text-[#9AA4B2]">
            {title} · {colorLut} · {resolution} @ {fps}fps · {readyCount}/{shots.length} scene plates mastered
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onExportSrt}
            className="px-4 py-2 rounded-xl bg-[#121822] hover:bg-[#1B2432] border border-[#232B36] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileText size={14} className="text-[#E5B869]" />
            <span>Download Subtitles (.srt)</span>
          </button>

          <button
            onClick={onExportJson}
            className="px-4 py-2 rounded-xl bg-[#121822] hover:bg-[#1B2432] border border-[#232B36] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileText size={14} className="text-[#E5B869]" />
            <span>Export Script JSON</span>
          </button>

          <button
            onClick={() => onExportVideo('4K')}
            disabled={isExporting || readyCount === 0}
            className="px-5 py-2 rounded-xl bg-[#E5B869] hover:bg-[#f0c87e] text-[#050709] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-45"
          >
            <Download size={14} />
            <span>Export Cohesive Master (.webm)</span>
          </button>
        </div>
      </div>

      {/* Live SRT Cue Sheet Table */}
      <div className="overflow-x-auto border border-[#232B36] rounded-xl">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#0E1219] border-b border-[#232B36] font-mono text-[#9AA4B2]">
              <th className="py-2.5 px-4">Scene</th>
              <th className="py-2.5 px-4">Timecode</th>
              <th className="py-2.5 px-4">Voice / Score</th>
              <th className="py-2.5 px-4">Subtitle / Dialogue Cue</th>
            </tr>
          </thead>
          <tbody>
            {shots.map((s, idx) => {
              const startSec = shots.slice(0, idx).reduce((a, b) => a + Number(b.durationSec || 4), 0);
              const endSec = startSec + Number(s.durationSec || 4);
              return (
                <tr key={s.id} className="border-b border-[#1A212B] last:border-b-0">
                  <td className="py-2.5 px-4 font-mono text-[#E5B869] tabular-nums">0{s.shotNumber}</td>
                  <td className="py-2.5 px-4 font-mono text-[#CBD3DC] tabular-nums">
                    00:{String(startSec).padStart(2, '0')} &rarr; 00:{String(endSec).padStart(2, '0')}
                  </td>
                  <td className="py-2.5 px-4 text-[#9AA4B2]">
                    {s.voiceActor || 'Narrator'} · {s.scoreIntensity || 'balanced'}
                  </td>
                  <td className="py-2.5 px-4 text-white">{s.dialogueText || s.narrationCue}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
