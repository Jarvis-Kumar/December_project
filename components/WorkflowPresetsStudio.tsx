import React, { useState, useEffect, useMemo } from 'react';
import {
  Workflow,
  Play,
  Plus,
  ArrowRight,
  Trash2,
  Download,
  Upload,
  Sparkles,
  Copy,
  CheckCircle2,
  Clock,
  Sliders,
  Loader2,
  BookOpen,
  ExternalLink,
  Terminal,
} from 'lucide-react';
import {
  User,
  WorkflowPreset,
  WorkflowNode,
  WorkflowRun,
  OnNavigateType,
} from '../types';
import { useToast } from './ui/Toast';
import { authFetch } from '../utils/auth';

interface WorkflowPresetsStudioProps {
  user: User | null;
  onNavigate: OnNavigateType;
}

const NODE_CATALOG: Omit<WorkflowNode, 'id' | 'stepOrder'>[] = [
  {
    label: 'Virtual Apparel Try-On',
    toolId: 'virtual-try-on',
    modelId: 'fal-ai/flux/v1/apparel',
    tokenCost: 22,
    parameters: { preserveTexture: true, foldRealism: 'high' },
  },
  {
    label: 'Subject Segmentation Mask',
    toolId: 'ecommerce-white-bg',
    modelId: 'fal-ai/sam-3/image',
    tokenCost: 10,
    parameters: { edgeFeather: 0.2, outputFormat: 'PNG' },
  },
  {
    label: 'Product Studio Shadow Staging',
    toolId: 'product-shadow-staging',
    modelId: 'bria/fibo-2/edit',
    tokenCost: 16,
    parameters: { lightingAngle: '45deg', softness: 0.6 },
  },
  {
    label: 'Seamless Texture Synthesis',
    toolId: 'text-to-texture',
    modelId: 'black-forest-labs/flux/1.1-pro',
    tokenCost: 15,
    parameters: { tileable: true, resolution: '2048px' },
  },
  {
    label: 'Multilingual Ad Localization',
    toolId: 'visual-translator',
    modelId: 'recraft/v4-pro',
    tokenCost: 24,
    parameters: { fontMatch: true, backgroundInpaint: true },
  },
  {
    label: 'SVG Vector Kit Generation',
    toolId: 'vector-icon-kit',
    modelId: 'recraft/v3',
    tokenCost: 18,
    parameters: { style: 'Minimalist', exportFormat: 'SVG' },
  },
  {
    label: 'Audio-Driven Lip Sync',
    toolId: 'lip-sync-video',
    modelId: 'fal-ai/kling-video/o3/pro/video-to-video/edit',
    tokenCost: 35,
    parameters: { naturalBlinking: true, fps: 30 },
  },
  {
    label: 'Auto-Tagging & Alt-Text JSON',
    toolId: 'auto-tagging-metadata',
    modelId: 'moondream-next/detection',
    tokenCost: 8,
    parameters: { includeSeoKeywords: true, format: 'JSON+CSV' },
  },
];

const CATEGORIES: { id: 'all' | WorkflowPreset['category']; label: string }[] = [
  { id: 'all', label: 'All Pipelines' },
  { id: 'e-commerce', label: 'E-Commerce' },
  { id: 'cinematic-video', label: 'Cinematic Video' },
  { id: 'social-batch', label: 'Social Batch' },
  { id: 'portrait-retouch', label: 'Portrait Retouch' },
  { id: 'brand-vector', label: 'Brand & Vector' },
];

export const WorkflowPresetsStudio: React.FC<WorkflowPresetsStudioProps> = ({
  user,
  onNavigate,
}) => {
  const { showToast } = useToast();
  const effectiveUserId = user?.uid || 'guest_workspace';

  const [workflows, setWorkflows] = useState<WorkflowPreset[]>([]);
  const [blueprints, setBlueprints] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState<'all' | WorkflowPreset['category']>('all');
  const [showBuilder, setShowBuilder] = useState(false);
  const [showBlueprints, setShowBlueprints] = useState(false);

  // Builder State
  const [builderName, setBuilderName] = useState('');
  const [builderDesc, setBuilderDesc] = useState('');
  const [builderCategory, setBuilderCategory] = useState<WorkflowPreset['category']>('social-batch');
  const [builderTrigger, setBuilderTrigger] = useState<WorkflowPreset['triggerMode']>('manual');
  const [builderNodes, setBuilderNodes] = useState<Omit<WorkflowNode, 'id' | 'stepOrder'>[]>([
    NODE_CATALOG[1],
    NODE_CATALOG[2],
  ]);

  // Live Pipeline Runner State
  const [runPrompt, setRunPrompt] = useState('');
  const [batchCount, setBatchCount] = useState(1);
  const [isRunning, setIsRunning] = useState(false);
  const [latestRun, setLatestRun] = useState<WorkflowRun | null>(null);

  const loadWorkflows = async () => {
    setLoading(true);
    try {
      const [wfRes, bpRes] = await Promise.all([
        authFetch(`/api/workflows?userId=${encodeURIComponent(effectiveUserId)}`),
        authFetch('/api/workflows/blueprints'),
      ]);
      if (wfRes.ok) {
        const data = await wfRes.json();
        const list: WorkflowPreset[] = data.workflows || [];
        setWorkflows(list);
        if (list.length > 0 && (!selectedId || !list.some((w) => w.id === selectedId))) {
          setSelectedId(list[0].id);
        } else if (list.length === 0) {
          setSelectedId(null);
        }
      }
      if (bpRes.ok) {
        const bpData = await bpRes.json();
        setBlueprints(bpData.blueprints || []);
      }
    } catch (err) {
      console.error('Failed to load workflows:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkflows();
  }, [effectiveUserId]);

  const selectedWorkflow = useMemo(
    () => workflows.find((w) => w.id === selectedId) || null,
    [workflows, selectedId]
  );

  useEffect(() => {
    if (!selectedWorkflow) {
      setRuns([]);
      setLatestRun(null);
      return;
    }
    authFetch(`/api/workflows/${encodeURIComponent(selectedWorkflow.id)}/runs`)
      .then((r) => (r.ok ? r.json() : { runs: [] }))
      .then((data) => setRuns(data.runs || []))
      .catch(() => setRuns([]));
  }, [selectedWorkflow?.id, selectedWorkflow?.runCount]);

  const filteredWorkflows = useMemo(() => {
    return workflows.filter(
      (w) => categoryFilter === 'all' || w.category === categoryFilter
    );
  }, [workflows, categoryFilter]);

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!builderName.trim() || builderNodes.length === 0) {
      showToast('Provide a pipeline name and at least one processing step.', 'error');
      return;
    }
    try {
      const res = await authFetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          name: builderName.trim(),
          description: builderDesc.trim() || `${builderNodes.length}-stage AI automation pipeline`,
          category: builderCategory,
          triggerMode: builderTrigger,
          nodes: builderNodes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save workflow');
      setWorkflows((prev) => [data.workflow, ...prev]);
      setSelectedId(data.workflow.id);
      setShowBuilder(false);
      setBuilderName('');
      setBuilderDesc('');
      showToast(`Pipeline "${data.workflow.name}" saved.`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Could not create workflow.', 'error');
    }
  };

  const handleCloneBlueprint = async (bp: any) => {
    try {
      const res = await authFetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: effectiveUserId,
          name: bp.name,
          description: bp.description,
          category: bp.category,
          triggerMode: bp.triggerMode,
          nodes: bp.nodes,
        }),
      });
      const data = await res.json();
      if (res.ok && data.workflow) {
        setWorkflows((prev) => [data.workflow, ...prev]);
        setSelectedId(data.workflow.id);
        setShowBlueprints(false);
        showToast(`Cloned "${bp.name}" into your pipelines.`, 'success');
      }
    } catch {
      showToast('Failed to clone blueprint.', 'error');
    }
  };

  const handleRunPipeline = async () => {
    if (!selectedWorkflow) return;
    setIsRunning(true);
    try {
      const res = await authFetch(`/api/workflows/${encodeURIComponent(selectedWorkflow.id)}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: runPrompt.trim(),
          batchCount,
        }),
      });
      const data = await res.json();
      if (res.ok && data.run) {
        setLatestRun(data.run);
        setRuns((prev) => [data.run, ...prev]);
        if (data.workflow) {
          setWorkflows((prev) => prev.map((w) => (w.id === data.workflow.id ? data.workflow : w)));
        }
        showToast(
          `Executed ${data.run.stepResults.length} steps in ${data.run.totalDurationMs} ms.`,
          'success'
        );
      }
    } catch {
      showToast('Pipeline execution failed.', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const handleDeleteWorkflow = async (id: string) => {
    try {
      const res = await authFetch(`/api/workflows/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        const remaining = workflows.filter((w) => w.id !== id);
        setWorkflows(remaining);
        if (selectedId === id) setSelectedId(remaining[0]?.id || null);
        showToast('Workflow preset removed.', 'success');
      }
    } catch {
      showToast('Delete failed.', 'error');
    }
  };

  const handleExportRecipe = (wf: WorkflowPreset) => {
    const payload = {
      name: wf.name,
      description: wf.description,
      category: wf.category,
      triggerMode: wf.triggerMode,
      nodes: wf.nodes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${wf.name.toLowerCase().replace(/\s+/g, '-')}.workflow.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported portable workflow JSON recipe.', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await authFetch('/api/workflows/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: effectiveUserId, recipe: parsed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import schema mismatch');
      setWorkflows((prev) => [data.workflow, ...prev]);
      setSelectedId(data.workflow.id);
      showToast(`Imported pipeline "${data.workflow.name}".`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Invalid workflow JSON file.', 'error');
    }
    e.target.value = '';
  };

  if (loading) {
    return (
      <div className="h-[55vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
        <p className="text-xs font-semibold text-slate-400">Loading automation pipelines...</p>
      </div>
    );
  }

  const builderTokenSum = builderNodes.reduce((s, n) => s + n.tokenCost, 0);

  return (
    <div className="space-y-6 py-2">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <span>Workspace</span>
            <span>/</span>
            <span className="text-emerald-400 font-semibold">Automation Recipes</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Workflow Presets</h1>
          <p className="text-xs text-slate-400 mt-1">
            Reusable multi-step AI processing chains with model bindings, batch triggers, and execution logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="px-3.5 py-2 rounded-xl bg-[#0B0F14] border border-white/10 hover:border-white/25 text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer">
            <Upload size={14} />
            Import Recipe
            <input type="file" accept=".json" className="hidden" onChange={handleImportFile} />
          </label>

          <button
            onClick={() => setShowBlueprints((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-[#0B0F14] border border-white/10 hover:border-emerald-400/50 text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer"
          >
            <BookOpen size={14} className="text-emerald-400" />
            Starter Blueprints ({blueprints.length})
          </button>

          <button
            onClick={() => setShowBuilder((v) => !v)}
            className="px-4 py-2 rounded-xl bg-emerald-500 text-[#04100A] text-xs font-bold hover:bg-emerald-400 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Plus size={15} />
            Build Pipeline
          </button>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#0B0F14] p-1 rounded-xl border border-white/10">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-400 tabular-nums">
          {filteredWorkflows.length} saved {filteredWorkflows.length === 1 ? 'pipeline' : 'pipelines'}
        </div>
      </div>

      {/* Starter Blueprints Drawer */}
      {showBlueprints && (
        <div className="p-5 rounded-2xl bg-[#09100E] border border-emerald-500/30 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">Starter Automation Blueprints</h3>
              <p className="text-xs text-slate-400">
                Clone any multi-model pipeline blueprint into your saved library to customize or batch-run it.
              </p>
            </div>
            <button
              onClick={() => setShowBlueprints(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {blueprints.map((bp, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-[#060A09] border border-white/10 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-emerald-400 mb-1.5 tabular-nums">
                    <span className="uppercase">{bp.category}</span>
                    <span>{bp.totalTokenCost} tokens/run</span>
                  </div>
                  <h4 className="text-sm font-bold text-white">{bp.name}</h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{bp.description}</p>
                  <div className="mt-3 space-y-1">
                    {bp.nodes.map((n: any, sIdx: number) => (
                      <div key={sIdx} className="text-[11px] text-slate-300 flex items-center gap-1.5">
                        <span className="font-mono text-emerald-400 tabular-nums">{sIdx + 1}.</span>
                        <span className="truncate">{n.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => handleCloneBlueprint(bp)}
                  className="w-full py-2 rounded-lg bg-white/10 hover:bg-emerald-500 hover:text-[#04100A] text-xs font-bold text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy size={13} />
                  Clone to My Workflows
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pipeline Node-Chain Builder Drawer */}
      {showBuilder && (
        <form
          onSubmit={handleCreateWorkflow}
          className="p-6 rounded-2xl bg-[#0B1014] border border-emerald-500/35 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Workflow size={16} className="text-emerald-400" />
              Assemble Multi-Step Processing Chain
            </h3>
            <button
              type="button"
              onClick={() => setShowBuilder(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Pipeline Name</label>
              <input
                type="text"
                value={builderName}
                onChange={(e) => setBuilderName(e.target.value)}
                placeholder="e.g. Footwear Auto-Shadow & 4K Export"
                className="w-full bg-[#06090C] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:border-emerald-400 outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Category</label>
              <select
                value={builderCategory}
                onChange={(e) => setBuilderCategory(e.target.value as WorkflowPreset['category'])}
                className="w-full bg-[#06090C] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-400 outline-none"
              >
                <option value="e-commerce">E-Commerce</option>
                <option value="cinematic-video">Cinematic Video</option>
                <option value="social-batch">Social Batch</option>
                <option value="portrait-retouch">Portrait Retouch</option>
                <option value="brand-vector">Brand & Vector</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Execution Trigger</label>
              <select
                value={builderTrigger}
                onChange={(e) => setBuilderTrigger(e.target.value as WorkflowPreset['triggerMode'])}
                className="w-full bg-[#06090C] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-400 outline-none"
              >
                <option value="manual">Manual Trigger</option>
                <option value="batch-folder">Batch Folder Processing</option>
                <option value="webhook-api">API Webhook Trigger</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Description</label>
            <input
              type="text"
              value={builderDesc}
              onChange={(e) => setBuilderDesc(e.target.value)}
              placeholder="Briefly describe input requirements and output format..."
              className="w-full bg-[#06090C] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:border-emerald-400 outline-none"
            />
          </div>

          {/* Interactive Step Chain + Node Picker */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Pipeline Steps ({builderNodes.length})
              </span>
              <span className="text-xs font-mono text-emerald-400 tabular-nums">
                Estimated Cost: {builderTokenSum} tokens / run
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-[#05080A] border border-white/10">
              {builderNodes.map((node, idx) => (
                <React.Fragment key={idx}>
                  <div className="px-3 py-2 rounded-xl bg-[#0E161B] border border-emerald-500/30 flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-300 text-[11px] font-mono font-bold flex items-center justify-center tabular-nums">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="text-xs font-semibold text-white">{node.label}</div>
                      <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                        {node.modelId} · {node.tokenCost}t
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setBuilderNodes((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  {idx < builderNodes.length - 1 && (
                    <ArrowRight size={15} className="text-emerald-500/70 shrink-0" />
                  )}
                </React.Fragment>
              ))}
            </div>

            <div>
              <span className="block text-[11px] text-slate-400 mb-2">Append Processing Node:</span>
              <div className="flex flex-wrap gap-2">
                {NODE_CATALOG.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setBuilderNodes((prev) => [...prev, item])}
                    className="px-2.5 py-1.5 rounded-lg bg-[#06090C] border border-white/10 hover:border-emerald-400/50 text-[11px] text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={12} className="text-emerald-400" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-white/10">
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-500 text-[#04100A] text-xs font-bold hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              Save Workflow Preset
            </button>
          </div>
        </form>
      )}

      {/* Main Content */}
      {filteredWorkflows.length === 0 ? (
        <div className="p-12 rounded-2xl border border-dashed border-white/15 bg-[#070B0E] flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 mb-4">
            <Workflow size={26} />
          </div>
          <h3 className="text-base font-bold text-white">No workflow pipelines saved</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md">
            Workflow Presets chain multiple AI models and parameters into one-click batch automation pipelines.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
            <button
              onClick={() => setShowBuilder(true)}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 text-[#04100A] text-xs font-bold hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              Build Custom Pipeline
            </button>
            <button
              onClick={() => setShowBlueprints(true)}
              className="px-5 py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold hover:bg-white/15 transition-colors cursor-pointer"
            >
              Browse Starter Blueprints
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Pipeline Selector Strip / Rows */}
          <div className="space-y-3">
            {filteredWorkflows.map((wf) => {
              const isSelected = wf.id === selectedId;
              return (
                <div
                  key={wf.id}
                  onClick={() => setSelectedId(wf.id)}
                  className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0B1214] border-emerald-400'
                      : 'bg-[#080B0E] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <h3 className="text-sm font-bold text-white">{wf.name}</h3>
                        <span className="text-[11px] font-mono text-emerald-400 uppercase">
                          {wf.category}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          Trigger: {wf.triggerMode}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{wf.description}</p>
                    </div>

                    <div className="flex items-center gap-5 shrink-0">
                      <div className="text-right tabular-nums">
                        <div className="text-xs font-mono font-bold text-white">
                          {wf.totalTokenCost} tokens / run
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {wf.runCount} total runs
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleExportRecipe(wf)}
                          title="Export .workflow.json"
                          className="p-2 rounded-lg bg-white/5 hover:bg-white/12 text-slate-300 hover:text-white cursor-pointer"
                        >
                          <Download size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteWorkflow(wf.id)}
                          title="Delete Pipeline"
                          className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/15 text-slate-300 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Connected Node DAG Visualizer */}
                  <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2">
                    {wf.nodes.map((node, idx) => (
                      <React.Fragment key={node.id}>
                        <div className="px-3 py-2 rounded-xl bg-[#050809] border border-white/10 flex items-center gap-2.5">
                          <span className="w-5 h-5 rounded-md bg-emerald-500/15 text-emerald-300 font-mono text-[11px] font-bold flex items-center justify-center tabular-nums">
                            {node.stepOrder}
                          </span>
                          <div>
                            <div className="text-xs font-semibold text-white">{node.label}</div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {node.modelId} · <span className="tabular-nums">{node.tokenCost}t</span>
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigate(node.toolId as any, {
                                templateConfig: node.parameters,
                              });
                            }}
                            title={`Open ${node.label} in studio`}
                            className="p-1 text-slate-400 hover:text-emerald-300 cursor-pointer"
                          >
                            <ExternalLink size={12} />
                          </button>
                        </div>
                        {idx < wf.nodes.length - 1 && (
                          <ArrowRight size={14} className="text-emerald-500/60 shrink-0" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Pipeline Runner & Execution History Console */}
          {selectedWorkflow && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 pt-2">
              {/* Execution Runner */}
              <div className="xl:col-span-6 p-5 rounded-2xl bg-[#080D10] border border-emerald-500/30 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sliders size={15} className="text-emerald-400" />
                    Pipeline Execution Runner
                  </h3>
                  <span className="text-xs font-mono text-emerald-400 tabular-nums">
                    Cost: {selectedWorkflow.totalTokenCost * batchCount} tokens
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Input Prompt / Asset Instruction
                    </label>
                    <input
                      type="text"
                      value={runPrompt}
                      onChange={(e) => setRunPrompt(e.target.value)}
                      placeholder="e.g. Minimalist leather sneaker product shot for EU campaign"
                      className="w-full bg-[#05080A] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:border-emerald-400 outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-400">Batch Size:</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={batchCount}
                        onChange={(e) => setBatchCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                        className="w-16 bg-[#05080A] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white tabular-nums outline-none"
                      />
                    </div>

                    <button
                      onClick={handleRunPipeline}
                      disabled={isRunning}
                      className="px-5 py-2 rounded-xl bg-emerald-500 text-[#04100A] text-xs font-bold hover:bg-emerald-400 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isRunning ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                      {isRunning ? 'Running Steps...' : 'Execute Pipeline'}
                    </button>
                  </div>
                </div>

                {/* Live Run Step Transcript */}
                {latestRun && (
                  <div className="p-3.5 rounded-xl bg-[#050809] border border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 size={14} />
                        Run Completed ({latestRun.id})
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {latestRun.totalDurationMs} ms · {latestRun.tokensUsed}t
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {latestRun.stepResults.map((st) => (
                        <div
                          key={st.nodeId}
                          className="text-[11px] text-slate-300 flex items-start justify-between gap-2 py-1 border-t border-white/5"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-emerald-400 mr-1.5 tabular-nums">
                              [{st.stepOrder}]
                            </span>
                            {st.outputSummary}
                          </div>
                          <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                            {st.durationMs}ms
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Auditable Run Logs Table */}
              <div className="xl:col-span-6 p-5 rounded-2xl bg-[#080B0E] border border-white/10 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Terminal size={15} className="text-slate-300" />
                  Pipeline Run History ({runs.length})
                </h3>

                {runs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    No executions recorded yet for "{selectedWorkflow.name}". Click Execute Pipeline to run all chained steps.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-[11px] text-slate-400">
                          <th className="py-2 pr-3 font-medium">Run ID</th>
                          <th className="py-2 pr-3 font-medium">Prompt / Input</th>
                          <th className="py-2 pr-3 font-medium text-right">Batch</th>
                          <th className="py-2 pr-3 font-medium text-right">Tokens</th>
                          <th className="py-2 font-medium text-right">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-xs">
                        {runs.map((r) => (
                          <tr key={r.id} className="hover:bg-white/[0.02]">
                            <td className="py-2.5 pr-3 font-mono text-emerald-400">{r.id.slice(0, 11)}</td>
                            <td className="py-2.5 pr-3 text-slate-200 truncate max-w-[160px]">
                              {r.inputPrompt || 'Default batch parameters'}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-300">
                              {r.batchCount}×
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-300">
                              {r.tokensUsed}
                            </td>
                            <td className="py-2.5 text-right font-mono tabular-nums text-slate-400">
                              {r.totalDurationMs} ms
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WorkflowPresetsStudio;
