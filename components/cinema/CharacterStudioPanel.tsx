import React, { useState, useRef } from 'react';
import {
  UserCheck,
  Upload,
  Plus,
  Trash2,
  Check,
  Loader2,
  Mic,
  Eye,
  Shirt,
  Sparkles,
} from 'lucide-react';
import type { CharacterProfile, VisualReferenceAsset } from '../../services/cinemaStudioTypes';

interface CharacterStudioPanelProps {
  userId?: string;
  characters: CharacterProfile[];
  isLoading: boolean;
  onSaveCharacter: (char: Partial<CharacterProfile>) => Promise<void>;
  onDeleteCharacter: (id: string) => Promise<void>;
  onBindReferenceAsset: (asset: VisualReferenceAsset) => void;
  onInsertTagToBrief: (tag: string) => void;
  requireSignIn: () => boolean;
}

const ACTING_ACTIONS: CharacterProfile['actingAction'][] = [
  'walking',
  'running',
  'fighting',
  'dancing',
  'speaking',
  'standing',
];

const EXPRESSIONS: CharacterProfile['expression'][] = [
  'determined',
  'calm',
  'intense',
  'warm',
  'mysterious',
];

const GAZES: CharacterProfile['gaze'][] = [
  'camera',
  'off-camera-left',
  'off-camera-right',
  'horizon',
];

const VOICE_PROFILES = [
  'Executive Narrator',
  'Hero Baritone',
  'Lead Alto',
  'Documentary Sage',
  'Crisp Commercial Lead',
];

const CharacterStudioPanel: React.FC<CharacterStudioPanelProps> = ({
  characters,
  isLoading,
  onSaveCharacter,
  onDeleteCharacter,
  onBindReferenceAsset,
  onInsertTagToBrief,
  requireSignIn,
}) => {
  const [name, setName] = useState('Commander Elena Vance');
  const [tag, setTag] = useState('@Character1');
  const [description, setDescription] = useState(
    'Sharp architectural jawline, composed posture, silver watch on left wrist'
  );
  const [outfit, setOutfit] = useState('Charcoal structured wool trench coat over slate turtleneck');
  const [hairstyle, setHairstyle] = useState('Sleek low chignon, dark espresso tone');
  const [actingAction, setActingAction] = useState<CharacterProfile['actingAction']>('walking');
  const [expression, setExpression] = useState<CharacterProfile['expression']>('determined');
  const [gaze, setGaze] = useState<CharacterProfile['gaze']>('horizon');
  const [voiceProfile, setVoiceProfile] = useState(VOICE_PROFILES[2]);
  const [frontImageUrl, setFrontImageUrl] = useState('');
  const [sideImageUrl, setSideImageUrl] = useState('');
  const [backImageUrl, setBackImageUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const frontRef = useRef<HTMLInputElement | null>(null);
  const sideRef = useRef<HTMLInputElement | null>(null);
  const backRef = useRef<HTMLInputElement | null>(null);

  const handleImagePick = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async () => {
    if (!requireSignIn()) return;
    setIsSaving(true);
    try {
      await onSaveCharacter({
        name,
        tag,
        description,
        outfit,
        hairstyle,
        actingAction,
        expression,
        gaze,
        voiceProfile,
        frontImageUrl,
        sideImageUrl,
        backImageUrl,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadIntoForm = (c: CharacterProfile) => {
    setName(c.name);
    setTag(c.tag);
    setDescription(c.description);
    setOutfit(c.outfit);
    setHairstyle(c.hairstyle);
    setActingAction(c.actingAction);
    setExpression(c.expression);
    setGaze(c.gaze);
    setVoiceProfile(c.voiceProfile);
    setFrontImageUrl(c.frontImageUrl || '');
    setSideImageUrl(c.sideImageUrl || '');
    setBackImageUrl(c.backImageUrl || '');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Character Sheet Builder */}
      <div className="xl:col-span-7 bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1D242E]">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <UserCheck size={18} className="text-[#E5B869]" />
              <span>Character &amp; Wardrobe Consistency Lock</span>
            </h2>
            <p className="text-xs text-[#9AA4B2] mt-0.5">
              Upload multi-angle portraits and lock outfits, hairstyle, acting pose, and voice identity across every shot.
            </p>
          </div>
          <button
            onClick={() => onInsertTagToBrief(tag)}
            className="px-3.5 py-2 rounded-lg bg-[#141A23] hover:bg-[#1C2430] border border-[#E5B869]/40 text-xs font-mono font-semibold text-[#E5B869] whitespace-nowrap cursor-pointer"
          >
            Insert {tag.startsWith('@') ? tag : `@${tag}`} in Brief
          </button>
        </div>

        {/* Multi-Angle Character Sheet Uploads */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Front Portrait Sheet', value: frontImageUrl, setter: setFrontImageUrl, inputRef: frontRef },
            { label: 'Side Profile Sheet', value: sideImageUrl, setter: setSideImageUrl, inputRef: sideRef },
            { label: 'Back / Wardrobe Ref', value: backImageUrl, setter: setBackImageUrl, inputRef: backRef },
          ].map((slot, idx) => (
            <div
              key={idx}
              className="rounded-xl bg-[#0E1219] border border-[#232B36] p-3 flex flex-col justify-between gap-2.5"
            >
              <div className="text-[11px] font-mono text-[#CBD3DC]">{slot.label}</div>
              <div
                onClick={() => slot.inputRef.current?.click()}
                className="h-32 rounded-lg border border-dashed border-[#344052] hover:border-[#E5B869]/60 bg-[#080B10] flex items-center justify-center overflow-hidden cursor-pointer relative"
              >
                {slot.value ? (
                  <img
                    src={slot.value}
                    alt={slot.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center space-y-1 px-2">
                    <Upload size={16} className="mx-auto text-[#E5B869]" />
                    <span className="block text-[11px] text-[#9AA4B2]">Upload Angle</span>
                  </div>
                )}
              </div>
              <input
                ref={slot.inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => handleImagePick(e, slot.setter)}
              />
              {slot.value && (
                <button
                  onClick={() => slot.setter('')}
                  className="text-[11px] text-[#9AA4B2] hover:text-rose-400 text-left cursor-pointer"
                >
                  Clear slot
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Identity & Acting Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">Character Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] focus:border-[#E5B869] text-sm text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">Prompt Reference Tag</label>
            <input
              type="text"
              value={tag}
              onChange={e => setTag(e.target.value)}
              placeholder="@Character1"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] focus:border-[#E5B869] text-sm font-mono text-[#E5B869] outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1 flex items-center gap-1">
              <Shirt size={12} className="text-[#E5B869]" /> Locked Outfit &amp; Wardrobe
            </label>
            <input
              type="text"
              value={outfit}
              onChange={e => setOutfit(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] focus:border-[#E5B869] text-xs text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">Hairstyle &amp; Key Features</label>
            <input
              type="text"
              value={hairstyle}
              onChange={e => setHairstyle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] focus:border-[#E5B869] text-xs text-white outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">Physical Identity &amp; Continuity Notes</label>
          <textarea
            rows={2}
            value={description}
            onChange={e => setDescription(e.target.value)}
            className="w-full px-3.5 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] focus:border-[#E5B869] text-xs text-white outline-none resize-none"
          />
        </div>

        {/* Acting, Expression, Gaze & Voice */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">Action / Motion</label>
            <select
              value={actingAction}
              onChange={e => setActingAction(e.target.value as CharacterProfile['actingAction'])}
              className="w-full px-3 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] text-xs text-white outline-none focus:border-[#E5B869]"
            >
              {ACTING_ACTIONS.map(a => (
                <option key={a} value={a}>{a.charAt(0).toUpperCase() + a.slice(1)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1">Facial Expression</label>
            <select
              value={expression}
              onChange={e => setExpression(e.target.value as CharacterProfile['expression'])}
              className="w-full px-3 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] text-xs text-white outline-none focus:border-[#E5B869]"
            >
              {EXPRESSIONS.map(exp => (
                <option key={exp} value={exp}>{exp.charAt(0).toUpperCase() + exp.slice(1)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1 flex items-center gap-1">
              <Eye size={11} /> Gaze Direction
            </label>
            <select
              value={gaze}
              onChange={e => setGaze(e.target.value as CharacterProfile['gaze'])}
              className="w-full px-3 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] text-xs text-white outline-none focus:border-[#E5B869]"
            >
              {GAZES.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-mono text-[#A8B0B7] mb-1 flex items-center gap-1">
              <Mic size={11} /> Voice Track
            </label>
            <select
              value={voiceProfile}
              onChange={e => setVoiceProfile(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0E1219] border border-[#232B36] text-xs text-white outline-none focus:border-[#E5B869]"
            >
              {VOICE_PROFILES.map(v => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            onClick={handleSubmit}
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl bg-[#E5B869] hover:bg-[#f0c87e] text-[#050709] text-xs font-bold uppercase tracking-wider flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            <span>Save to Character Library</span>
          </button>

          {frontImageUrl && (
            <button
              onClick={() =>
                onBindReferenceAsset({
                  id: `char_ref_${Date.now()}`,
                  tag: tag.startsWith('@') ? tag : `@${tag}`,
                  label: `${name} (${actingAction})`,
                  role: 'character',
                  dataUrl: frontImageUrl,
                  fileName: `${name.toLowerCase().replace(/\s+/g, '_')}.png`,
                  mediaType: 'image',
                })
              }
              className="px-4 py-2.5 rounded-xl bg-[#121822] hover:bg-[#1B2432] border border-[#2B3543] text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Check size={14} className="text-[#E5B869]" />
              <span>Attach to Visual References</span>
            </button>
          )}
        </div>
      </div>

      {/* Right: Saved Personal Character Library */}
      <div className="xl:col-span-5 bg-[#0A0D12] border border-[#232B36] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#1D242E] pb-3">
          <div>
            <h3 className="text-sm font-bold text-white">Reusable Character Library</h3>
            <p className="text-xs text-[#9AA4B2]">Saved actors &amp; wardrobe presets across films</p>
          </div>
          <span className="text-xs font-mono text-[#E5B869] tabular-nums">{characters.length} Saved</span>
        </div>

        {isLoading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs font-mono text-[#A8B0B7]">
            <Loader2 size={15} className="animate-spin text-[#E5B869]" />
            <span>Loading character sheets...</span>
          </div>
        ) : characters.length === 0 ? (
          <div className="py-12 text-center space-y-2 border border-dashed border-[#232B36] rounded-xl px-4">
            <Sparkles size={20} className="mx-auto text-[#E5B869]" />
            <p className="text-xs text-[#CBD3DC] font-medium">No saved characters yet</p>
            <p className="text-[11px] text-[#7D8794]">
              Configure your actor sheet on the left and save it to reuse consistent faces and outfits across multiple productions.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {characters.map(c => (
              <div
                key={c.id}
                className="p-3.5 rounded-xl bg-[#0E1219] border border-[#232B36] flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-14 h-14 rounded-lg bg-[#141A23] border border-[#232B36] overflow-hidden shrink-0 flex items-center justify-center text-xs font-mono text-[#E5B869]">
                    {c.frontImageUrl ? (
                      <img src={c.frontImageUrl} alt={c.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span>{c.tag.slice(0, 3)}</span>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-white truncate">{c.name}</span>
                      <span className="font-mono text-[#E5B869]">{c.tag}</span>
                    </div>
                    <p className="text-[11px] text-[#9AA4B2] truncate">{c.outfit}</p>
                    <p className="text-[11px] text-[#7D8794]">
                      {c.actingAction} · {c.expression} · {c.voiceProfile}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleLoadIntoForm(c)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#151C26] hover:bg-[#1E2837] text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    Load
                  </button>
                  <button
                    onClick={() => onInsertTagToBrief(c.tag)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#E5B869]/15 hover:bg-[#E5B869]/25 text-[11px] font-mono text-[#E5B869] cursor-pointer whitespace-nowrap"
                  >
                    +Tag
                  </button>
                  <button
                    onClick={() => onDeleteCharacter(c.id)}
                    className="p-1.5 rounded-lg text-[#7D8794] hover:text-rose-400 cursor-pointer"
                    title="Delete character"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CharacterStudioPanel;
