import React, { useState, useEffect, useMemo } from 'react';
import {
  Layers,
  Plus,
  Search,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  Trash2,
  GitBranch,
  History,
  RotateCcw,
  ExternalLink,
  Download,
  Frame,
  Maximize2,
  BookmarkCheck,
  Loader2,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  User,
  ProjectCanvas,
  CanvasLayer,
  CanvasRevision,
  OnNavigateType,
} from '../types';
import { DraftService } from '../services/draftService';
import { useToast } from './ui/Toast';
import { authFetch } from '../utils/auth';

interface ProjectCanvasesWorkspaceProps {
  user: User | null;
  onNavigate: OnNavigateType;
}

const ASPECT_OPTIONS: {
  ratio: ProjectCanvas['aspectRatio'];
  width: number;
  height: number;
  dpi: number;
  label: string;
}[] = [
  { ratio: '16:9', width: 3840, height: 2160, dpi: 72, label: '4K Widescreen' },
  { ratio: '9:16', width: 1080, height: 1920, dpi: 72, label: 'Vertical Reel' },
  { ratio: '1:1', width: 2048, height: 2048, dpi: 150, label: 'Square Product' },
  { ratio: '4:5', width: 1600, height: 2000, dpi: 150, label: 'Editorial Feed' },
  { ratio: '3:2', width: 3000, height: 2000, dpi: 300, label: 'Print Poster' },
];

const CANVAS_TYPES: { id: ProjectCanvas['canvasType']; label: string; targetTool: string }[] = [
  { id: 'social-frame', label: 'Social Campaign Frame', targetTool: 'unified-canvas' },
  { id: 'product-staging', label: 'Product Studio Artboard', targetTool: 'product-shadow-staging' },
  { id: 'print-poster', label: 'High-DPI Print Poster', targetTool: 'poster-automation' },
  { id: 'storyboard', label: 'Motion Storyboard Frame', targetTool: 'sketch-to-video' },
  { id: 'cinema-widescreen', label: 'Cinema Widescreen Matte', targetTool: 'multi-layer-inpaint' },
];

const getAspectBoxClass = (ratio: ProjectCanvas['aspectRatio']) => {
  switch (ratio) {
    case '9:16':
      return 'w-14 h-24';
    case '1:1':
      return 'w-20 h-20';
    case '4:5':
      return 'w-16 h-20';
    case '3:2':
      return 'w-24 h-16';
    case '16:9':
    default:
      return 'w-28 h-16';
  }
};

export const ProjectCanvasesWorkspace: React.FC<ProjectCanvasesWorkspaceProps> = ({
  user,
  onNavigate,
}) => {
  const { showToast } = useToast();
  const effectiveUserId = user?.uid || 'guest_workspace';

  const [canvases, setCanvases] = useState<ProjectCanvas[]>([]);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<CanvasRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [aspectFilter, setAspectFilter] = useState<'all' | ProjectCanvas['aspectRatio']>('all');
  const [inspectorTab, setInspectorTab] = useState<'layers' | 'revisions'>('layers');

  // Create Artboard Modal State
  const [showCreator, setShowCreator] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAspect, setNewAspect] = useState<ProjectCanvas['aspectRatio']>('16:9');
  const [newCanvasType, setNewCanvasType] = useState<ProjectCanvas['canvasType']>('social-frame');
  const [newColorProfile, setNewColorProfile] = useState<ProjectCanvas['colorProfile']>('Display-P3');
  const [newNotes, setNewNotes] = useState('');

  // Add Layer Form State
  const [newLayerName, setNewLayerName] = useState('');
  const [newLayerType, setNewLayerType] = useState<CanvasLayer['layerType']>('image');
  const [revisionSummary, setRevisionSummary] = useState('');

  const loadCanvases = async () => {
    setLoading(true);
    try {
      const res = await authFetch(`/api/canvases?userId=${encodeURIComponent(effectiveUserId)}`);
      if (res.ok) {
        const data = await res.json();
        const list: ProjectCanvas[] = data.canvases || [];
        setCanvases(list);
        if (list.length > 0 && (!selectedId || !list.some((c) => c.id === selectedId))) {
          setSelectedId(list[0].id);
        } else if (list.length === 0) {
          setSelectedId(null);
        }
      }
      if (user?.uid) {
        const userDrafts = await DraftService.getUserDrafts(user.uid);
        setDrafts(userDrafts);
      } else {
        setDrafts([]);
      }
    } catch (err) {
      console.error('Failed to load project canvases:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCanvases();
  }, [effectiveUserId]);

  const selectedCanvas = useMemo(
    () => canvases.find((c) => c.id === selectedId) || null,
    [canvases, selectedId]
  );

  useEffect(() => {
    if (!selectedCanvas) {
      setRevisions([]);
      return;
    }
    authFetch(`/api/canvases/${encodeURIComponent(selectedCanvas.id)}/revisions`)
      .then((r) => (r.ok ? r.json() : { revisions: [] }))
      .then((data) => setRevisions(data.revisions || []))
      .catch(() => setRevisions([]));
  }, [selectedCanvas?.id, selectedCanvas?.revisionsCount]);

  const filteredCanvases = useMemo(() => {
    return canvases.filter((c) => {
      const matchesName =
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.canvasType.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesAspect = aspectFilter === 'all' || c.aspectRatio === aspectFilter;
      return matchesName && matchesAspect;
    });
  }, [canvases, searchQuery, aspectFilter]);

  const handleCreateCanvas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      showToast('Enter an artboard name.', 'error');
      return;
    }
    const preset = ASPECT_OPTIONS.find((a) => a.ratio === newAspect) || ASPECT_OPTIONS[0];
    const typeSpec = CANVAS_TYPES.find((t) => t.id === newCanvasType) || CANVAS_TYPES[0];
    setSaving(true);
    try {
      const res = await authFetch('/api/canvases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          name: newName.trim(),
          canvasType: newCanvasType,
          aspectRatio: newAspect,
          colorProfile: newColorProfile,
          targetTool: typeSpec.targetTool,
          width: preset.width,
          height: preset.height,
          dpi: preset.dpi,
          artboardNotes: newNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create artboard');
      setCanvases((prev) => [data.canvas, ...prev]);
      setSelectedId(data.canvas.id);
      setShowCreator(false);
      setNewName('');
      setNewNotes('');
      showToast(`Artboard "${data.canvas.name}" created (${preset.width}×${preset.height}).`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Could not create artboard.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const mutateLayer = async (payload: any) => {
    if (!selectedCanvas) return;
    try {
      const res = await authFetch(`/api/canvases/${encodeURIComponent(selectedCanvas.id)}/layers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.canvas) {
        setCanvases((prev) => prev.map((c) => (c.id === data.canvas.id ? data.canvas : c)));
      }
    } catch {
      showToast('Failed to update layer stack.', 'error');
    }
  };

  const handleAddLayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLayerName.trim()) return;
    await mutateLayer({ type: 'add', name: newLayerName.trim(), layerType: newLayerType });
    setNewLayerName('');
  };

  const handleCommitRevision = async () => {
    if (!selectedCanvas) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/canvases/${encodeURIComponent(selectedCanvas.id)}/revisions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: revisionSummary }),
      });
      const data = await res.json();
      if (res.ok && data.revision) {
        setRevisions((prev) => [data.revision, ...prev]);
        if (data.canvas) {
          setCanvases((prev) => prev.map((c) => (c.id === data.canvas.id ? data.canvas : c)));
        }
        setRevisionSummary('');
        showToast(`Saved snapshot ${data.revision.tag}.`, 'success');
      }
    } catch {
      showToast('Snapshot failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreRevision = async (revId: string, tag: string) => {
    if (!selectedCanvas) return;
    try {
      const res = await fetch(
        `/api/canvases/${encodeURIComponent(selectedCanvas.id)}/revisions/${encodeURIComponent(revId)}/restore`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (res.ok && data.canvas) {
        setCanvases((prev) => prev.map((c) => (c.id === data.canvas.id ? data.canvas : c)));
        showToast(`Canvas restored to ${tag}.`, 'success');
      }
    } catch {
      showToast('Failed to restore revision.', 'error');
    }
  };

  const handleForkCanvas = async (canvasId: string) => {
    try {
      const res = await authFetch(`/api/canvases/${encodeURIComponent(canvasId)}/fork`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: effectiveUserId }),
      });
      const data = await res.json();
      if (res.ok && data.canvas) {
        setCanvases((prev) => [data.canvas, ...prev]);
        setSelectedId(data.canvas.id);
        showToast(`Branched canvas "${data.canvas.name}".`, 'success');
      }
    } catch {
      showToast('Branch creation failed.', 'error');
    }
  };

  const handleDeleteCanvas = async (canvasId: string) => {
    try {
      const res = await authFetch(`/api/canvases/${encodeURIComponent(canvasId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const remaining = canvases.filter((c) => c.id !== canvasId);
        setCanvases(remaining);
        if (selectedId === canvasId) {
          setSelectedId(remaining[0]?.id || null);
        }
        showToast('Canvas removed from workspace.', 'success');
      }
    } catch {
      showToast('Delete failed.', 'error');
    }
  };

  const handleExportManifest = (canvas: ProjectCanvas) => {
    const blob = new Blob([JSON.stringify(canvas, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${canvas.name.toLowerCase().replace(/\s+/g, '-')}-canvas.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported canvas layer manifest.', 'success');
  };

  if (loading) {
    return (
      <div className="h-[55vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-[#8DB8CC] animate-spin" />
        <p className="text-xs font-semibold text-slate-400">Loading spatial canvases...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <span>Workspace</span>
            <span>/</span>
            <span className="text-[#8DB8CC] font-semibold">Spatial Documents</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Project Canvases</h1>
          <p className="text-xs text-slate-400 mt-1">
            Multi-layer artboards with fixed print/cinema dimensions, color profiles, and snapshot revisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={15} />
            <input
              type="text"
              placeholder="Search canvases..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-[#0B0F14] border border-white/10 rounded-xl py-2 pl-9 pr-4 text-xs text-white placeholder:text-slate-500 focus:border-[#8DB8CC] outline-none w-56"
            />
          </div>

          <button
            onClick={() => setShowCreator((v) => !v)}
            className="px-4 py-2 rounded-xl bg-white text-[#050709] text-xs font-bold hover:bg-[#E8F0F4] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus size={15} />
            New Artboard
          </button>
        </div>
      </div>

      {/* Aspect Ratio Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#0B0F14] p-1 rounded-xl border border-white/10">
          {(['all', '16:9', '9:16', '1:1', '4:5', '3:2'] as const).map((ratio) => (
            <button
              key={ratio}
              onClick={() => setAspectFilter(ratio)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                aspectFilter === ratio
                  ? 'bg-white/12 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {ratio === 'all' ? 'All Dimensions' : ratio}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-400 tabular-nums">
          {filteredCanvases.length} {filteredCanvases.length === 1 ? 'artboard' : 'artboards'} in workspace
        </div>
      </div>

      {/* Inline Artboard Creator Drawer */}
      {showCreator && (
        <form
          onSubmit={handleCreateCanvas}
          className="p-6 rounded-2xl bg-[#0B1016] border border-[#8DB8CC]/30 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Frame size={16} className="text-[#8DB8CC]" />
              Configure New Spatial Artboard
            </h3>
            <button
              type="button"
              onClick={() => setShowCreator(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Artboard Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Autumn Footwear Key Visual"
                className="w-full bg-[#06090D] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:border-[#8DB8CC] outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Document Class</label>
              <select
                value={newCanvasType}
                onChange={(e) => setNewCanvasType(e.target.value as ProjectCanvas['canvasType'])}
                className="w-full bg-[#06090D] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#8DB8CC] outline-none"
              >
                {CANVAS_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Color Space</label>
              <select
                value={newColorProfile}
                onChange={(e) => setNewColorProfile(e.target.value as ProjectCanvas['colorProfile'])}
                className="w-full bg-[#06090D] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#8DB8CC] outline-none"
              >
                <option value="Display-P3">Display-P3 (Wide Gamut)</option>
                <option value="sRGB">sRGB IEC61966-2.1</option>
                <option value="Rec.709">Rec.709 (Broadcast Video)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-2">Dimension Preset</label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.ratio}
                  type="button"
                  onClick={() => setNewAspect(opt.ratio)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    newAspect === opt.ratio
                      ? 'bg-[#8DB8CC]/15 border-[#8DB8CC] text-white'
                      : 'bg-[#06090D] border-white/10 text-slate-400 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-bold tabular-nums">{opt.ratio}</div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{opt.label}</div>
                  <div className="text-[10px] font-mono text-slate-500 mt-1 tabular-nums">
                    {opt.width}×{opt.height} · {opt.dpi} DPI
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-white/10">
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Optional art direction or safe-zone notes..."
              className="flex-1 bg-[#06090D] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:border-[#8DB8CC] outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#8DB8CC] text-[#050709] text-xs font-bold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Initializing...' : 'Create Artboard'}
            </button>
          </div>
        </form>
      )}

      {/* Main Master-Detail Split Layout */}
      {filteredCanvases.length === 0 ? (
        <div className="p-12 rounded-2xl border border-dashed border-white/15 bg-[#070A0F] flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#8DB8CC] mb-4">
            <Frame size={26} />
          </div>
          <h3 className="text-base font-bold text-white">No project canvases yet</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md">
            Project Canvases store spatial compositions with exact resolution presets, stacked image/vector/adjustment layers, and versioned snapshots.
          </p>
          <button
            onClick={() => setShowCreator(true)}
            className="mt-5 px-5 py-2.5 rounded-xl bg-white text-[#050709] text-xs font-bold hover:bg-[#E8F0F4] transition-colors cursor-pointer"
          >
            Create First Artboard
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Artboard Cards Grid */}
          <div className="xl:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCanvases.map((canvas) => {
              const isSelected = canvas.id === selectedId;
              const visibleLayerCount = canvas.layers.filter((l) => l.visible).length;

              return (
                <div
                  key={canvas.id}
                  onClick={() => setSelectedId(canvas.id)}
                  className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0D131A] border-[#8DB8CC]'
                      : 'bg-[#080B10] border-white/10 hover:border-white/25'
                  }`}
                >
                  {/* Proportional Spatial Frame Preview */}
                  <div className="h-36 rounded-xl bg-[#050709] border border-white/10 flex items-center justify-center relative overflow-hidden mb-4">
                    <div
                      className="absolute inset-0 opacity-15"
                      style={{
                        backgroundImage:
                          'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.28) 1px, transparent 0)',
                        backgroundSize: '14px 14px',
                      }}
                    />
                    <div
                      className={`relative border border-[#8DB8CC]/60 bg-[#101820]/80 flex flex-col items-center justify-center transition-transform ${getAspectBoxClass(
                        canvas.aspectRatio
                      )}`}
                    >
                      <span className="text-[10px] font-mono font-bold text-[#8DB8CC] tabular-nums">
                        {canvas.aspectRatio}
                      </span>
                      <span className="text-[9px] font-mono text-slate-400 tabular-nums">
                        {canvas.layers.length} layers
                      </span>
                    </div>
                    <div className="absolute bottom-2.5 right-3 text-[10px] font-mono text-slate-400 tabular-nums">
                      {canvas.width} × {canvas.height} px
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white truncate">{canvas.name}</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5 capitalize">
                        {canvas.canvasType.replace('-', ' ')} · {canvas.colorProfile} ·{' '}
                        <span className="font-mono tabular-nums">{canvas.dpi} DPI</span>
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-[#8DB8CC] tabular-nums shrink-0">
                      {canvas.latestRevisionTag}
                    </span>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="tabular-nums">
                      {visibleLayerCount}/{canvas.layers.length} layers visible
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(canvas.targetTool as any, {
                          canvasId: canvas.id,
                          aspectRatio: canvas.aspectRatio,
                          layers: canvas.layers,
                        });
                      }}
                      className="text-xs font-semibold text-white hover:text-[#8DB8CC] flex items-center gap-1 cursor-pointer"
                    >
                      Open Editor
                      <ExternalLink size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Dedicated Spatial Layer & Revision Inspector */}
          {selectedCanvas && (
            <div className="xl:col-span-5 rounded-2xl bg-[#080C12] border border-white/10 p-5 space-y-5 sticky top-20">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
                <div>
                  <h2 className="text-base font-bold text-white">{selectedCanvas.name}</h2>
                  <p className="text-xs font-mono text-slate-400 mt-0.5 tabular-nums">
                    {selectedCanvas.width}×{selectedCanvas.height}px · {selectedCanvas.colorProfile} ·{' '}
                    {selectedCanvas.dpi} DPI
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleForkCanvas(selectedCanvas.id)}
                    title="Fork Canvas Branch"
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    <GitBranch size={14} />
                  </button>
                  <button
                    onClick={() => handleExportManifest(selectedCanvas)}
                    title="Export Canvas JSON"
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    <Download size={14} />
                  </button>
                  <button
                    onClick={() => handleDeleteCanvas(selectedCanvas.id)}
                    title="Delete Artboard"
                    className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/15 text-slate-300 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {selectedCanvas.artboardNotes && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#05080C] border border-white/10 text-xs text-slate-300">
                  {selectedCanvas.artboardNotes}
                </div>
              )}

              {/* Inspector Tabs */}
              <div className="flex p-1 rounded-xl bg-[#05080C] border border-white/10">
                <button
                  onClick={() => setInspectorTab('layers')}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    inspectorTab === 'layers' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers size={14} />
                  Layer Stack ({selectedCanvas.layers.length})
                </button>
                <button
                  onClick={() => setInspectorTab('revisions')}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    inspectorTab === 'revisions' ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <History size={14} />
                  Snapshots ({revisions.length})
                </button>
              </div>

              {inspectorTab === 'layers' ? (
                <div className="space-y-4">
                  {/* Add New Layer Bar */}
                  <form onSubmit={handleAddLayer} className="flex gap-2">
                    <input
                      type="text"
                      value={newLayerName}
                      onChange={(e) => setNewLayerName(e.target.value)}
                      placeholder="New layer name..."
                      className="flex-1 bg-[#05080C] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#8DB8CC] outline-none"
                    />
                    <select
                      value={newLayerType}
                      onChange={(e) => setNewLayerType(e.target.value as CanvasLayer['layerType'])}
                      className="bg-[#05080C] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-slate-200 outline-none"
                    >
                      <option value="image">Image</option>
                      <option value="vector">Vector</option>
                      <option value="text">Text</option>
                      <option value="adjustment">Adjustment</option>
                      <option value="video">Video</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-[#8DB8CC] text-[#050709] text-xs font-bold hover:brightness-110 cursor-pointer"
                    >
                      Add
                    </button>
                  </form>

                  {/* Layer Stack Items */}
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {[...selectedCanvas.layers]
                      .sort((a, b) => b.order - a.order)
                      .map((layer) => (
                        <div
                          key={layer.id}
                          className="p-3 rounded-xl bg-[#05080C] border border-white/10 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <button
                                onClick={() =>
                                  mutateLayer({ type: 'toggle-visibility', layerId: layer.id })
                                }
                                className="text-slate-400 hover:text-white cursor-pointer"
                                title="Toggle Visibility"
                              >
                                {layer.visible ? <Eye size={14} /> : <EyeOff size={14} className="text-slate-600" />}
                              </button>
                              <button
                                onClick={() => mutateLayer({ type: 'toggle-lock', layerId: layer.id })}
                                className="text-slate-400 hover:text-white cursor-pointer"
                                title="Toggle Lock"
                              >
                                {layer.locked ? (
                                  <Lock size={13} className="text-amber-400" />
                                ) : (
                                  <Unlock size={13} className="text-slate-600" />
                                )}
                              </button>
                              <span
                                className={`text-xs font-medium truncate ${
                                  layer.visible ? 'text-white' : 'text-slate-500 line-through'
                                }`}
                              >
                                {layer.name}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[10px] font-mono text-slate-400 uppercase mr-1">
                                {layer.layerType}
                              </span>
                              <button
                                onClick={() =>
                                  mutateLayer({ type: 'reorder', layerId: layer.id, direction: 'down' })
                                }
                                className="p-1 text-slate-500 hover:text-white cursor-pointer"
                                title="Move Up in Stack"
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button
                                onClick={() =>
                                  mutateLayer({ type: 'reorder', layerId: layer.id, direction: 'up' })
                                }
                                className="p-1 text-slate-500 hover:text-white cursor-pointer"
                                title="Move Down in Stack"
                              >
                                <ArrowDown size={12} />
                              </button>
                              <button
                                onClick={() => mutateLayer({ type: 'remove', layerId: layer.id })}
                                className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                                title="Remove Layer"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-3 text-[11px] text-slate-400">
                            <div className="flex items-center gap-2 flex-1">
                              <span>Opacity</span>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={layer.opacity}
                                disabled={layer.locked}
                                onChange={(e) =>
                                  mutateLayer({
                                    type: 'set-opacity',
                                    layerId: layer.id,
                                    opacity: Number(e.target.value),
                                  })
                                }
                                className="w-24 accent-[#8DB8CC]"
                              />
                              <span className="font-mono tabular-nums text-slate-200">{layer.opacity}%</span>
                            </div>

                            <select
                              value={layer.blendMode}
                              disabled={layer.locked}
                              onChange={(e) =>
                                mutateLayer({
                                  type: 'set-blend',
                                  layerId: layer.id,
                                  blendMode: e.target.value,
                                })
                              }
                              className="bg-[#0B1016] border border-white/10 rounded-lg px-2 py-0.5 text-[11px] text-slate-300 outline-none"
                            >
                              <option value="normal">Normal</option>
                              <option value="multiply">Multiply</option>
                              <option value="screen">Screen</option>
                              <option value="overlay">Overlay</option>
                            </select>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Save Revision Form */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={revisionSummary}
                      onChange={(e) => setRevisionSummary(e.target.value)}
                      placeholder="Snapshot note (e.g. Color pass locked)..."
                      className="flex-1 bg-[#05080C] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#8DB8CC] outline-none"
                    />
                    <button
                      onClick={handleCommitRevision}
                      disabled={saving}
                      className="px-3.5 py-2 rounded-xl bg-[#8DB8CC] text-[#050709] text-xs font-bold hover:brightness-110 flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <BookmarkCheck size={14} />
                      Save Snapshot
                    </button>
                  </div>

                  {/* Revision Timeline */}
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {revisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3 rounded-xl bg-[#05080C] border border-white/10 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-[#8DB8CC] tabular-nums">
                              {rev.tag}
                            </span>
                            <span className="text-xs text-white truncate">{rev.summary}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {rev.layersSnapshot.length} layers ·{' '}
                            {new Date(rev.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <button
                          onClick={() => handleRestoreRevision(rev.id, rev.tag)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 text-xs text-slate-200 flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <RotateCcw size={12} />
                          Restore
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Primary Launch CTA */}
              <button
                onClick={() =>
                  onNavigate(selectedCanvas.targetTool as any, {
                    canvasId: selectedCanvas.id,
                    aspectRatio: selectedCanvas.aspectRatio,
                    layers: selectedCanvas.layers,
                  })
                }
                className="w-full py-2.5 rounded-xl bg-white text-[#050709] text-xs font-bold hover:bg-[#E8F0F4] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Maximize2 size={14} />
                Open Artboard in Studio Editor
              </button>
            </div>
          )}
        </div>
      )}

      {/* Auto-Saved Tool Drafts Strip (Only when real drafts exist for signed-in user) */}
      {drafts.length > 0 && (
        <div className="pt-4 border-t border-white/10 space-y-3">
          <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-2">
            <FileText size={14} className="text-[#8DB8CC]" />
            Auto-Saved Tool Session Drafts ({drafts.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {drafts.map((d) => (
              <div
                key={d.id}
                className="p-3.5 rounded-xl bg-[#080B10] border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{d.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {new Date(d.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                <button
                  onClick={() => onNavigate(d.toolId as any)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/12 text-xs text-slate-200 cursor-pointer"
                >
                  Resume
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectCanvasesWorkspace;
