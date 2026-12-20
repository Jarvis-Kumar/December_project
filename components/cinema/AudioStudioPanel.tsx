import React, { useRef, useState } from 'react';
import {
  Volume2,
  Mic,
  Upload,
  Globe,
  Music,
  Play,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type { CinemaShot } from '../../services/cinemaStudioTypes';
import { TokenPricing } from '../../services/tokenPricingConfig';

interface AudioStudioPanelProps {
  shot: CinemaShot | null;
  onUpdateShot: (updates: Partial<CinemaShot>) => void;
  onSynthesizeDialogue: (shotId: string, text: string, language: string, voiceActor: string) => Promise<void>;
  isSynthesizing: boolean;
}

const VOICE_ACTORS = [
  'Executive Narrator',
  'Hero Baritone',
  'Lead Alto',
  'Documentary Sage',
  'Crisp Commercial Lead',
];

const LANGUAGES = ['English', 'Spanish', 'French', 'Japanese', 'Hindi', 'German'];
const FOLEY_SFX = ['Footsteps', 'Rain', 'Explosions', 'Ambient Synth', 'Crowd Murmur', 'Mechanical Servo'];
const SCORE_LEVELS: NonNullable<CinemaShot['scoreIntensity']>[] = ['none', 'low', 'balanced', 'dramatic'];

const AudioStudioPanel: React.FC<AudioStudioPanelProps> = ({
  shot,
  onUpdateShot,
  onSynthesizeDialogue,
  isSynthesizing,
}) => {
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const [isSpeakingPreview, setIsSpeakingPreview] = useState(false);

  if (!shot) {
    return (
      <div className="bg-[#0A0D12] border border-[#232B36] rounded-2xl p-10 text-center text-sm text-[#9AA4B2]">
        Select or draft a shot first to access Dialogue Lip-Sync, Multilingual Dubbing, and Auto-Foley SFX.
      </div>
    );
  }

  const handleUploadAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateShot({
          customAudioUrl: reader.result,
          customAudioName: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleToggleFoley = (cue: string) => {
    const current = shot.sfxCues || [];
    const next = current.includes(cue)
      ? current.filter(item => item !== cue)
      : [...current, cue];
    onUpdateShot({ sfxCues: next });
  };

  const handlePreviewSpeech = () => {
    const line = shot.dialogueText || shot.narrationCue;
    if (!line || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(line);
    utter.rate = 0.96;
    utter.onstart = () => setIsSpeakingPreview(true);
    utter.onend = () => setIsSpeakingPreview(false);
    utter.onerror = () => setIsSpeakingPreview(false);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Dialogue, Lip-Sync & Translation */}
      <div className="xl:col-span-7 bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1D242E]">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Mic size={16} className="text-[#E5B869]" />
              <span>Dialogue &amp; Lip-Sync Studio — Shot 0{shot.shotNumber}</span>
            </h2>
            <p className="text-xs text-[#9AA4B2]">
              Sync spoken dialogue with Kling 3.0 / Wan 3.0 facial acting, translate for global markets, or attach studio voice recordings.
            </p>
          </div>
          <button
            onClick={handlePreviewSpeech}
            className="px-3.5 py-2 rounded-lg bg-[#141A23] hover:bg-[#1C2430] border border-[#2B3543] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Play size={13} className="text-[#E5B869]" />
            <span>{isSpeakingPreview ? 'Speaking...' : 'Preview Voice'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">Character Voice Actor</label>
            <select
              value={shot.voiceActor || VOICE_ACTORS[0]}
              onChange={e => onUpdateShot({ voiceActor: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] text-xs text-white outline-none focus:border-[#E5B869]"
            >
              {VOICE_ACTORS.map(actor => (
                <option key={actor} value={actor}>{actor}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1 flex items-center gap-1">
              <Globe size={11} className="text-[#E5B869]" /> Target Language &amp; Dubbing
            </label>
            <select
              value={shot.language || 'English'}
              onChange={e => onUpdateShot({ language: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] text-xs text-white outline-none focus:border-[#E5B869]"
            >
              {LANGUAGES.map(lang => (
                <option key={lang} value={lang}>{lang}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">
            Spoken Dialogue / Narration Script
          </label>
          <textarea
            rows={3}
            value={shot.dialogueText ?? shot.narrationCue}
            onChange={e => onUpdateShot({ dialogueText: e.target.value, narrationCue: e.target.value })}
            placeholder="Enter spoken dialogue for lip-sync or executive narration..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1219] border border-[#232B36] focus:border-[#E5B869] text-sm text-white outline-none resize-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <button
              onClick={() => audioInputRef.current?.click()}
              className="px-3.5 py-2 rounded-lg bg-[#121822] hover:bg-[#1B2432] border border-[#232B36] text-xs text-[#CBD3DC] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Upload size={13} className="text-[#E5B869]" />
              <span>{shot.customAudioName ? `Voice: ${shot.customAudioName}` : 'Upload Voice (.mp3/.wav)'}</span>
            </button>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleUploadAudio}
            />
          </div>

          <button
            onClick={() =>
              onSynthesizeDialogue(
                shot.id,
                shot.dialogueText ?? shot.narrationCue,
                shot.language || 'English',
                shot.voiceActor || VOICE_ACTORS[0]
              )
            }
            disabled={isSynthesizing}
            className="px-5 py-2.5 rounded-xl bg-[#E5B869] hover:bg-[#f0c87e] text-[#050709] text-xs font-bold uppercase tracking-wider flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {isSynthesizing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            <span>Translate &amp; Sync Lip-Track ({TokenPricing.features.cinemaAudioDub} Credits)</span>
          </button>
        </div>

        {shot.customAudioUrl && (
          <div className="p-3 rounded-xl bg-[#0E1219] border border-[#232B36]">
            <audio src={shot.customAudioUrl} controls className="w-full h-9" />
          </div>
        )}
      </div>

      {/* Right: Auto-Foley SFX & Cinematic Score */}
      <div className="xl:col-span-5 bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[#1D242E]">
          <Music size={16} className="text-[#E5B869]" />
          <h3 className="text-sm font-bold text-white">Auto-Foley SFX &amp; Cinematic Score</h3>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-mono text-[#CBD3DC] flex items-center gap-1.5">
            <Volume2 size={13} className="text-[#E5B869]" /> Orchestral / Electronic Score Intensity
          </label>
          <div className="grid grid-cols-4 gap-2">
            {SCORE_LEVELS.map(level => (
              <button
                key={level}
                onClick={() => onUpdateShot({ scoreIntensity: level })}
                className={`py-2 px-2 rounded-lg border text-xs font-medium capitalize cursor-pointer whitespace-nowrap transition-colors ${
                  (shot.scoreIntensity || 'balanced') === level
                    ? 'bg-[#E5B869] text-[#050709] border-[#E5B869] font-bold'
                    : 'bg-[#0E1219] border-[#232B36] text-[#A8B0B7] hover:text-white'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-[#1D242E]">
          <label className="block text-xs font-mono text-[#CBD3DC]">
            Synced Foley Sound Effects for Shot 0{shot.shotNumber}
          </label>
          <div className="grid grid-cols-2 gap-2">
            {FOLEY_SFX.map(cue => {
              const active = (shot.sfxCues || []).includes(cue);
              return (
                <button
                  key={cue}
                  onClick={() => handleToggleFoley(cue)}
                  className={`px-3 py-2 rounded-lg border text-xs text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#E5B869]/15 border-[#E5B869] text-white font-semibold'
                      : 'bg-[#0E1219] border-[#232B36] text-[#A8B0B7] hover:text-white'
                  }`}
                >
                  {cue}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AudioStudioPanel;
