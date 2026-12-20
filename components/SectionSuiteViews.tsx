import React, { useState, useMemo } from 'react';
import { FeaturePageId, OnNavigateType } from '../types';
import { featuresData } from '../data/features';
import {
  ArrowRight,
  Check,
  Layers,
  GitBranch,
  Film,
  Sparkles,
  BookOpen,
  SlidersHorizontal,
  ShieldCheck,
  ShoppingBag,
  Cpu,
  ChevronRight,
  FileCode2,
  Play,
  Scissors,
  Aperture,
  Music,
  Grid3X3,
} from 'lucide-react';

export interface SuiteFeatureItem {
  id: FeaturePageId;
  mediaType: 'image' | 'video' | 'multimodal' | 'vector';
  model: string;
  highlights: string[];
}

export interface SuiteThemeTokens {
  accentText: string;
  accentBgSoft: string;
  accentBorder: string;
  accentSolidBg: string;
  accentSolidHover: string;
  accentSolidText: string;
  accentRing: string;
}

export const SUITE_THEMES: Record<string, SuiteThemeTokens> = {
  'section-intelligent-pipelines': {
    accentText: 'text-sky-300',
    accentBgSoft: 'bg-sky-500/10',
    accentBorder: 'border-sky-400/40',
    accentSolidBg: 'bg-sky-400',
    accentSolidHover: 'hover:bg-sky-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-sky-400/30',
  },
  'section-automation-ux': {
    accentText: 'text-emerald-300',
    accentBgSoft: 'bg-emerald-500/10',
    accentBorder: 'border-emerald-400/40',
    accentSolidBg: 'bg-emerald-400',
    accentSolidHover: 'hover:bg-emerald-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-emerald-400/30',
  },
  'section-neural-vision': {
    accentText: 'text-violet-300',
    accentBgSoft: 'bg-violet-500/10',
    accentBorder: 'border-violet-400/40',
    accentSolidBg: 'bg-violet-400',
    accentSolidHover: 'hover:bg-violet-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-violet-400/30',
  },
  'section-everyday-essentials': {
    accentText: 'text-cyan-300',
    accentBgSoft: 'bg-cyan-500/10',
    accentBorder: 'border-cyan-400/40',
    accentSolidBg: 'bg-cyan-400',
    accentSolidHover: 'hover:bg-cyan-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-cyan-400/30',
  },
  'section-ecommerce-motion': {
    accentText: 'text-fuchsia-300',
    accentBgSoft: 'bg-fuchsia-500/10',
    accentBorder: 'border-fuchsia-400/40',
    accentSolidBg: 'bg-fuchsia-400',
    accentSolidHover: 'hover:bg-fuchsia-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-fuchsia-400/30',
  },
  'section-creator-suite': {
    accentText: 'text-rose-300',
    accentBgSoft: 'bg-rose-500/10',
    accentBorder: 'border-rose-400/40',
    accentSolidBg: 'bg-rose-400',
    accentSolidHover: 'hover:bg-rose-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-rose-400/30',
  },
  'section-education-suite': {
    accentText: 'text-amber-300',
    accentBgSoft: 'bg-amber-500/10',
    accentBorder: 'border-amber-400/40',
    accentSolidBg: 'bg-amber-400',
    accentSolidHover: 'hover:bg-amber-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-amber-400/30',
  },
  'section-model-hub': {
    accentText: 'text-sky-300',
    accentBgSoft: 'bg-sky-500/10',
    accentBorder: 'border-sky-400/40',
    accentSolidBg: 'bg-sky-400',
    accentSolidHover: 'hover:bg-sky-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-sky-400/30',
  },
  'section-ai-animator': {
    accentText: 'text-cyan-300',
    accentBgSoft: 'bg-cyan-500/10',
    accentBorder: 'border-cyan-400/40',
    accentSolidBg: 'bg-cyan-400',
    accentSolidHover: 'hover:bg-cyan-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-cyan-400/30',
  },
  'section-timeline-editor': {
    accentText: 'text-rose-300',
    accentBgSoft: 'bg-rose-500/10',
    accentBorder: 'border-rose-400/40',
    accentSolidBg: 'bg-rose-400',
    accentSolidHover: 'hover:bg-rose-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-rose-400/30',
  },
  'section-color-finishing': {
    accentText: 'text-amber-300',
    accentBgSoft: 'bg-amber-500/10',
    accentBorder: 'border-amber-400/40',
    accentSolidBg: 'bg-amber-400',
    accentSolidHover: 'hover:bg-amber-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-amber-400/30',
  },
  'section-ai-audio-studio': {
    accentText: 'text-emerald-300',
    accentBgSoft: 'bg-emerald-500/10',
    accentBorder: 'border-emerald-400/40',
    accentSolidBg: 'bg-emerald-400',
    accentSolidHover: 'hover:bg-emerald-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-emerald-400/30',
  },
  'section-brand-batch': {
    accentText: 'text-violet-300',
    accentBgSoft: 'bg-violet-500/10',
    accentBorder: 'border-violet-400/40',
    accentSolidBg: 'bg-violet-400',
    accentSolidHover: 'hover:bg-violet-300',
    accentSolidText: 'text-[#050709]',
    accentRing: 'ring-violet-400/30',
  },
};

const MEDIA_LABEL: Record<SuiteFeatureItem['mediaType'], string> = {
  image: 'Image Engine',
  video: 'Video Synthesis',
  vector: 'Vector SVG',
  multimodal: 'Multi-Modal',
};

const formatCredits = (cost: number | undefined): string => {
  if (!cost || cost <= 0) return 'Free';
  return `${cost} Credits`;
};

const getFeatureIcon = (id: FeaturePageId, size = 18) => {
  const f = featuresData[id];
  if (f?.icon) {
    return React.cloneElement(f.icon as React.ReactElement<any>, { size });
  }
  return <Sparkles size={size} />;
};

interface SharedInspectorProps {
  item: SuiteFeatureItem | undefined;
  theme: SuiteThemeTokens;
  onNavigate: OnNavigateType;
  contextLabel?: string;
}

export const SuiteToolInspector: React.FC<SharedInspectorProps> = ({
  item,
  theme,
  onNavigate,
  contextLabel = 'Selected Tool Specification',
}) => {
  if (!item) return null;
  const feature = featuresData[item.id];
  if (!feature) return null;

  return (
    <aside className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-5 sm:p-6 flex flex-col justify-between gap-6">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-white/5 pb-3.5">
          <span className={`text-[11px] font-mono uppercase tracking-[0.16em] ${theme.accentText}`}>
            {contextLabel}
          </span>
          <span className="text-xs font-mono font-semibold text-slate-200 tabular-nums">
            {formatCredits(feature.tokenCost)}
          </span>
        </div>

        <div className="flex items-start gap-3.5">
          <div className={`w-11 h-11 rounded-xl bg-[#10161B] border border-[#26313A] flex items-center justify-center shrink-0 ${theme.accentText}`}>
            {getFeatureIcon(item.id, 20)}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-slate-400">
              {MEDIA_LABEL[item.mediaType]}
            </div>
            <h3 className="text-base sm:text-lg font-bold tracking-tight mt-0.5">
              {feature.name}
            </h3>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          {feature.description}
        </p>

        <div className="rounded-xl bg-[#050709] border border-[#26313A]/80 p-3.5 space-y-1">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
            Underlying Engine Stack
          </div>
          <div className="text-xs font-mono text-slate-200 break-words">
            {item.model}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
            Core Capabilities
          </div>
          <ul className="space-y-2">
            {item.highlights.map((highlight, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-300">
                <Check size={14} className={`mt-0.5 shrink-0 ${theme.accentText}`} />
                <span>{highlight}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="pt-4 border-t border-white/5 flex items-center justify-between gap-3">
        <span className="text-[11px] text-slate-400">
          Ready inside Studio Workspace
        </span>
        <button
          onClick={() => onNavigate(item.id)}
          className={`px-4 py-2 rounded-xl font-bold text-xs tracking-wide transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${theme.accentSolidBg} ${theme.accentSolidHover} ${theme.accentSolidText}`}
        >
          <span>Open Tool</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </aside>
  );
};

interface SuiteLayoutProps {
  features: SuiteFeatureItem[];
  selectedId: FeaturePageId;
  onSelect: (id: FeaturePageId) => void;
  onNavigate: OnNavigateType;
  theme: SuiteThemeTokens;
}

/* -------------------------------------------------------------------------- */
/* 1. INTELLIGENT AI PIPELINES: Interactive Stage Topology + Inspector        */
/* -------------------------------------------------------------------------- */
const PIPELINE_IO_META: Record<string, { stage: string; input: string; output: string }> = {
  'sketch-to-video': {
    stage: 'Stage 01 · Concept to Motion',
    input: 'Line Sketch + Brand Asset',
    output: '4K Commercial MP4',
  },
  'multi-layer-inpaint': {
    stage: 'Stage 02 · Object & Layer Split',
    input: 'Flat Raster Composition',
    output: 'Isolated Editable Layers',
  },
  'vector-brand-kit': {
    stage: 'Stage 03 · Identity Vectorization',
    input: 'Brand Brief & Color Lock',
    output: 'Lossless SVG & EPS Pack',
  },
  'pipeline-engine': {
    stage: 'Stage 04 · Full DAG Orchestration',
    input: 'Multi-Node Chained Graph',
    output: 'Sequential Batch Render',
  },
};

export const IntelligentPipelinesView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const selectedItem = features.find((f) => f.id === selectedId) || features[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <GitBranch size={14} className={theme.accentText} />
            <span>Interactive Pipeline Architecture — Select a stage to inspect handoff</span>
          </div>
          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
            {features.length} Stages
          </span>
        </div>

        <div className="relative space-y-3">
          {features.map((item, idx) => {
            const feature = featuresData[item.id];
            if (!feature) return null;
            const isSelected = selectedItem?.id === item.id;
            const io = PIPELINE_IO_META[item.id] || {
              stage: `Stage 0${idx + 1}`,
              input: MEDIA_LABEL[item.mediaType],
              output: 'Processed Asset',
            };

            return (
              <div key={item.id} className="relative">
                {idx < features.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute left-7 top-full h-3 w-px bg-[#26313A] z-0"
                  />
                )}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelect(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(item.id);
                    }
                  }}
                  className={`rounded-2xl border p-4 sm:p-5 transition-colors cursor-pointer ${
                    isSelected
                      ? `bg-[#0E151C] ${theme.accentBorder}`
                      : 'bg-[#0A0E12] border-[#26313A] hover:border-slate-500/60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                          : 'bg-[#10161B] border-[#26313A] text-slate-300'
                      }`}>
                        {getFeatureIcon(item.id, 18)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400">
                          <span className={isSelected ? theme.accentText : 'text-slate-400'}>
                            {io.stage}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span>{MEDIA_LABEL[item.mediaType]}</span>
                        </div>
                        <h3 className="text-sm sm:text-base font-bold mt-0.5 truncate">
                          {feature.name}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-xs font-mono text-slate-300 tabular-nums">
                        {formatCredits(feature.tokenCost)}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate(item.id);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Open</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Input -> Model -> Output Handoff Strip */}
                  <div className="mt-3.5 pt-3 border-t border-white/5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono">
                    <div className="text-slate-400 truncate">
                      <span className="text-slate-500">IN: </span>
                      <span className="text-slate-300">{io.input}</span>
                    </div>
                    <div className="text-slate-400 truncate">
                      <span className="text-slate-500">ENGINE: </span>
                      <span className="text-slate-200">{item.model}</span>
                    </div>
                    <div className="text-slate-400 truncate sm:text-right">
                      <span className="text-slate-500">OUT: </span>
                      <span className={theme.accentText}>{io.output}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-5 lg:sticky lg:top-6">
        <SuiteToolInspector
          item={selectedItem}
          theme={theme}
          onNavigate={onNavigate}
          contextLabel="Active Pipeline Stage"
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. AUTOMATION & UX: Split Agency Systems Workbench Table                   */
/* -------------------------------------------------------------------------- */
const AUTOMATION_ROLE_MAP: Record<string, string> = {
  'brand-safe-guardrail': 'QA & Defect Guardrail',
  'product-customizer': 'Multi-Angle Studio',
  'video-soundscaping': 'Foley & Audio Scoring',
  'prompt-builder': 'Prompt Parameterizer',
  'progressive-rendering': 'Fast Draft -> 4K',
  'unified-canvas': 'Layer Workspace',
  'enterprise-credit-pool': 'Team Ledger & Seats',
};

export const AutomationWorkbenchView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const selectedItem = features.find((f) => f.id === selectedId) || features[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 rounded-2xl bg-[#0A0E12] border border-[#26313A] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#26313A] bg-[#0D1217] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <ShieldCheck size={14} className={theme.accentText} />
            <span>Automation & Agency Systems Console</span>
          </div>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
            {features.length} Modules
          </span>
        </div>

        <div className="hidden sm:grid grid-cols-12 px-4 py-2.5 text-[10px] font-mono uppercase tracking-wider text-slate-500 border-b border-white/5">
          <div className="col-span-5">System</div>
          <div className="col-span-3">Automation Role</div>
          <div className="col-span-2 text-right">Cost</div>
          <div className="col-span-2 text-right">Action</div>
        </div>

        <div className="divide-y divide-white/5">
          {features.map((item) => {
            const feature = featuresData[item.id];
            if (!feature) return null;
            const isSelected = selectedItem?.id === item.id;

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`px-4 py-3.5 grid grid-cols-1 sm:grid-cols-12 items-center gap-3 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#101820]' : 'hover:bg-white/[0.02]'
                }`}
              >
                <div className="sm:col-span-5 flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                    isSelected
                      ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                      : 'bg-[#10161B] border-[#26313A] text-slate-300'
                  }`}>
                    {getFeatureIcon(item.id, 16)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {feature.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      {item.model}
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-3 text-xs text-slate-300">
                  {AUTOMATION_ROLE_MAP[item.id] || MEDIA_LABEL[item.mediaType]}
                </div>

                <div className="sm:col-span-2 sm:text-right text-xs font-mono text-slate-200 tabular-nums">
                  {formatCredits(feature.tokenCost)}
                </div>

                <div className="sm:col-span-2 flex sm:justify-end">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(item.id);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    <span>Open</span>
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-5 lg:sticky lg:top-6">
        <SuiteToolInspector
          item={selectedItem}
          theme={theme}
          onNavigate={onNavigate}
          contextLabel="Automation System Inspector"
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. NEURAL VISION & TEMPORAL VIDEO: Dual-Axis Spatial vs Temporal Split     */
/* -------------------------------------------------------------------------- */
export const NeuralVisionSplitView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const spatialTools = features.filter(
    (f) => f.mediaType === 'image' || f.mediaType === 'vector'
  );
  const temporalTools = features.filter(
    (f) => f.mediaType === 'video' || f.mediaType === 'multimodal'
  );
  const selectedItem = features.find((f) => f.id === selectedId) || features[0];

  const renderAxisList = (
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    list: SuiteFeatureItem[],
    emptyHint: string
  ) => (
    <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#26313A] bg-[#0D1217] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className={theme.accentText}>{icon}</span>
          <div>
            <h3 className="text-sm font-bold tracking-tight">{title}</h3>
            <p className="text-[11px] text-slate-400">{subtitle}</p>
          </div>
        </div>
        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
          {list.length} Tools
        </span>
      </div>

      {list.length === 0 ? (
        <div className="p-6 text-xs text-slate-500 text-center">{emptyHint}</div>
      ) : (
        <div className="divide-y divide-white/5">
          {list.map((item, index) => {
            const feature = featuresData[item.id];
            if (!feature) return null;
            const isSelected = selectedItem?.id === item.id;

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`p-4 sm:p-5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#111722]' : 'hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                        : 'bg-[#10161B] border-[#26313A] text-slate-300'
                    }`}>
                      {getFeatureIcon(item.id, 17)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-slate-400">
                        0{index + 1} · {MEDIA_LABEL[item.mediaType]}
                      </div>
                      <h4 className="text-sm font-bold text-white mt-0.5">
                        {feature.name}
                      </h4>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-2">
                    <div className="text-xs font-mono text-slate-200 tabular-nums">
                      {formatCredits(feature.tokenCost)}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(item.id);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Tool
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-slate-400">
                  {item.highlights.map((h, i) => (
                    <span key={i} className="flex items-center gap-1.5">
                      <span className={`w-1 h-1 rounded-full ${theme.accentSolidBg}`} />
                      {h}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {renderAxisList(
          'Spatial Depth & Vector Expansion',
          'Depth decomposition, contact shadows & lossless SVG outpainting',
          <Layers size={16} />,
          spatialTools,
          'No spatial or vector tools match current filter.'
        )}
        {renderAxisList(
          'Temporal Frame & Identity Continuity',
          'Cross-frame motion tracking, wardrobe swap & character locking',
          <Film size={16} />,
          temporalTools,
          'No temporal video tools match current filter.'
        )}
      </div>

      {selectedItem && (
        <SuiteToolInspector
          item={selectedItem}
          theme={theme}
          onNavigate={onNavigate}
          contextLabel="Neural Vision Engine Details"
        />
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. EVERYDAY ESSENTIALS: Task-Oriented Quick-Fix Utility Desk               */
/* -------------------------------------------------------------------------- */
type QuickFixTask = 'all' | 'cleanup' | 'portrait' | 'commerce' | 'video';

const TASK_FILTER_GROUPS: { id: QuickFixTask; label: string; ids: FeaturePageId[] }[] = [
  { id: 'all', label: 'All Utilities', ids: [] },
  {
    id: 'cleanup',
    label: 'Exposure & Cleanup',
    ids: ['studio-enhance', 'smart-crop-framing', 'watermark-eraser'],
  },
  {
    id: 'portrait',
    label: 'Headshots & Anime',
    ids: ['pro-headshot', 'anime-cartoon-pop'],
  },
  {
    id: 'commerce',
    label: 'Product White BG',
    ids: ['ecommerce-white-bg'],
  },
  {
    id: 'video',
    label: 'Video Fixes & Reframe',
    ids: ['video-stabilization', 'video-aspect-converter', 'cinematic-slow-mo'],
  },
];

export const EverydayEssentialsDeskView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const [taskFilter, setTaskFilter] = useState<QuickFixTask>('all');

  const taskFiltered = useMemo(() => {
    if (taskFilter === 'all') return features;
    const group = TASK_FILTER_GROUPS.find((g) => g.id === taskFilter);
    if (!group) return features;
    return features.filter((f) => group.ids.includes(f.id));
  }, [features, taskFilter]);

  const photoFixes = taskFiltered.filter((f) => f.mediaType !== 'video');
  const videoFixes = taskFiltered.filter((f) => f.mediaType === 'video');
  const selectedItem =
    taskFiltered.find((f) => f.id === selectedId) || taskFiltered[0] || features[0];

  const renderUtilityRows = (heading: string, items: SuiteFeatureItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#26313A] bg-[#0D1217] flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-wider text-slate-300">
            {heading}
          </span>
          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
            {items.length} Utilities
          </span>
        </div>
        <div className="divide-y divide-white/5">
          {items.map((item) => {
            const feature = featuresData[item.id];
            if (!feature) return null;
            const isSelected = selectedItem?.id === item.id;

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#0F171E]' : 'hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                    isSelected
                      ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                      : 'bg-[#10161B] border-[#26313A] text-slate-300'
                  }`}>
                    {getFeatureIcon(item.id, 16)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {feature.name}
                    </div>
                    <div className="text-xs text-slate-400 truncate mt-0.5">
                      {item.highlights[0]} · {item.highlights[1]}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-xs font-mono text-slate-300 tabular-nums">
                    {formatCredits(feature.tokenCost)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(item.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                      isSelected
                        ? `${theme.accentSolidBg} ${theme.accentSolidHover} ${theme.accentSolidText}`
                        : 'bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-white'
                    }`}
                  >
                    <span>Fix Now</span>
                    <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Quick Task Intent Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/5 pb-4">
        <span className="text-xs font-mono text-slate-400 mr-2 flex items-center gap-1.5">
          <SlidersHorizontal size={13} className={theme.accentText} />
          Quick Task:
        </span>
        {TASK_FILTER_GROUPS.map((group) => (
          <button
            key={group.id}
            onClick={() => setTaskFilter(group.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              taskFilter === group.id
                ? `${theme.accentBgSoft} ${theme.accentText} border ${theme.accentBorder}`
                : 'bg-[#0A0E12] text-slate-400 border border-[#26313A] hover:text-white'
            }`}
          >
            {group.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {renderUtilityRows('Photo, Portrait & Product Fixes', photoFixes)}
          {renderUtilityRows('Video Stabilization, Reframe & Slow-Mo', videoFixes)}
          {taskFiltered.length === 0 && (
            <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-8 text-center space-y-3">
              <p className="text-sm text-slate-300">
                No utilities match both the task preset and media/search filter.
              </p>
              <button
                onClick={() => setTaskFilter('all')}
                className="px-4 py-2 rounded-lg bg-[#121920] border border-[#26313A] text-xs font-semibold text-white cursor-pointer"
              >
                Show All Task Utilities
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <SuiteToolInspector
            item={selectedItem}
            theme={theme}
            onNavigate={onNavigate}
            contextLabel="Utility Ready to Run"
          />
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. E-COMMERCE & MOTION: Commercial Track Catalog & Deliverable Spec Matrix */
/* -------------------------------------------------------------------------- */
type CommerceTrack = 'all' | 'apparel' | 'localization' | 'motion';

const COMMERCE_TRACKS: { id: CommerceTrack; label: string; ids: FeaturePageId[] }[] = [
  { id: 'all', label: 'All Commercial Tools', ids: [] },
  {
    id: 'apparel',
    label: 'Apparel, Textures & Portraits',
    ids: ['virtual-try-on', 'text-to-texture', 'face-variant-studio'],
  },
  {
    id: 'localization',
    label: 'Translation, SVG & SEO',
    ids: ['visual-translator', 'vector-icon-kit', 'auto-tagging-metadata'],
  },
  {
    id: 'motion',
    label: 'Lip-Sync, Loops & Fly-Through',
    ids: ['lip-sync-video', 'cinemagraph-studio', 'camera-fly-through'],
  },
];

const COMMERCE_DELIVERABLE: Record<string, string> = {
  'virtual-try-on': 'Model Try-On PNG',
  'text-to-texture': '1K–4K Tileable Map',
  'face-variant-studio': 'Consistent Variant Portrait',
  'visual-translator': 'Localized Banner Layers',
  'vector-icon-kit': 'SVG + ZIP Icon Pack',
  'lip-sync-video': 'Audio-Synced MP4',
  'cinemagraph-studio': 'Seamless MP4 / GIF Loop',
  'camera-fly-through': '3D Camera Fly-Through MP4',
  'auto-tagging-metadata': 'WCAG Alt-Text + CSV/JSON',
};

export const EcommerceMotionCatalogView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const [track, setTrack] = useState<CommerceTrack>('all');

  const trackFeatures = useMemo(() => {
    if (track === 'all') return features;
    const found = COMMERCE_TRACKS.find((t) => t.id === track);
    if (!found) return features;
    return features.filter((f) => found.ids.includes(f.id));
  }, [features, track]);

  const selectedItem =
    trackFeatures.find((f) => f.id === selectedId) || trackFeatures[0] || features[0];

  return (
    <div className="space-y-5">
      {/* Commercial Track Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/5 pb-4">
        <span className="text-xs font-mono text-slate-400 mr-2 flex items-center gap-1.5">
          <ShoppingBag size={13} className={theme.accentText} />
          Catalog Track:
        </span>
        {COMMERCE_TRACKS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTrack(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              track === t.id
                ? `${theme.accentBgSoft} ${theme.accentText} border ${theme.accentBorder}`
                : 'bg-[#0A0E12] text-slate-400 border border-[#26313A] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {trackFeatures.map((item) => {
            const feature = featuresData[item.id];
            if (!feature) return null;
            const isSelected = selectedItem?.id === item.id;
            const deliverable = COMMERCE_DELIVERABLE[item.id] || MEDIA_LABEL[item.mediaType];

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer ${
                  isSelected
                    ? `bg-[#120D18] ${theme.accentBorder}`
                    : 'bg-[#0A0E12] border-[#26313A] hover:border-slate-500/60'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                        : 'bg-[#10161B] border-[#26313A] text-slate-300'
                    }`}>
                      {getFeatureIcon(item.id, 16)}
                    </div>
                    <span className="text-xs font-mono text-slate-200 tabular-nums">
                      {formatCredits(feature.tokenCost)}
                    </span>
                  </div>

                  <div>
                    <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
                      <FileCode2 size={11} className={theme.accentText} />
                      <span>{deliverable}</span>
                    </div>
                    <h3 className="text-sm font-bold text-white mt-1">
                      {feature.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-slate-500 truncate">
                    {MEDIA_LABEL[item.mediaType]}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(item.id);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    <span>Open</span>
                    <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            );
          })}

          {trackFeatures.length === 0 && (
            <div className="sm:col-span-2 rounded-2xl bg-[#0A0E12] border border-[#26313A] p-8 text-center space-y-3">
              <p className="text-sm text-slate-300">
                No commercial tools match this track and media/search filter.
              </p>
              <button
                onClick={() => setTrack('all')}
                className="px-4 py-2 rounded-lg bg-[#121920] border border-[#26313A] text-xs font-semibold text-white cursor-pointer"
              >
                Show All Commercial Tracks
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <SuiteToolInspector
            item={selectedItem}
            theme={theme}
            onNavigate={onNavigate}
            contextLabel="Commercial Deliverable Spec"
          />
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. AI CREATOR SUITE: Flagship Engines Banner + 3-Discipline Directory      */
/* -------------------------------------------------------------------------- */
const CREATOR_CORE_IDS: FeaturePageId[] = [
  'advanced-ai-suite',
  'ai-image-generator',
  'ai-video-generator',
];
const CREATOR_EDIT_IDS: FeaturePageId[] = [
  'ai-editing-suite',
  'neural-editing',
  'interactive-editing',
];
const CREATOR_DESIGN_IDS: FeaturePageId[] = [
  'poster-automation',
  'ai-design-studio',
  'ai-thumbnail-maker',
  'ai-template-hub',
  'adaptive-design',
];

export const CreatorSuiteDirectoryView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const coreItems = features.filter((f) => CREATOR_CORE_IDS.includes(f.id));
  const editItems = features.filter((f) => CREATOR_EDIT_IDS.includes(f.id));
  const designItems = features.filter((f) => CREATOR_DESIGN_IDS.includes(f.id));
  const selectedItem = features.find((f) => f.id === selectedId) || features[0];

  const renderCompactDirectoryGroup = (title: string, items: SuiteFeatureItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#26313A] bg-[#0D1217] flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-wider text-slate-300">
            {title}
          </span>
          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
            {items.length} Engines
          </span>
        </div>
        <div className="divide-y divide-white/5">
          {items.map((item) => {
            const feature = featuresData[item.id];
            if (!feature) return null;
            const isSelected = selectedItem?.id === item.id;

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#170F16]' : 'hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                    isSelected
                      ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                      : 'bg-[#10161B] border-[#26313A] text-slate-300'
                  }`}>
                    {getFeatureIcon(item.id, 15)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {feature.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">
                      {item.model}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono text-slate-300 tabular-nums">
                    {formatCredits(feature.tokenCost)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(item.id);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Flagship Synthesis Spotlight Strip */}
      {coreItems.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400 px-1">
            <Cpu size={14} className={theme.accentText} />
            <span>Flagship Generative Workstations</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {coreItems.map((item) => {
              const feature = featuresData[item.id];
              if (!feature) return null;
              const isSelected = selectedItem?.id === item.id;

              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelect(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(item.id);
                    }
                  }}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer ${
                    isSelected
                      ? `bg-[#160F16] ${theme.accentBorder}`
                      : 'bg-[#0A0E12] border-[#26313A] hover:border-slate-500/60'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
                        isSelected
                          ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                          : 'bg-[#10161B] border-[#26313A] text-slate-300'
                      }`}>
                        {getFeatureIcon(item.id, 18)}
                      </div>
                      <span className="text-xs font-mono text-slate-200 tabular-nums">
                        {formatCredits(feature.tokenCost)}
                      </span>
                    </div>
                    <div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {item.model}
                      </div>
                      <h3 className="text-base font-bold text-white mt-0.5">
                        {feature.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-slate-400">
                      {MEDIA_LABEL[item.mediaType]}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(item.id);
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${theme.accentSolidBg} ${theme.accentSolidHover} ${theme.accentSolidText}`}
                    >
                      <span>Open Studio</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Discipline Directory + Live Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {renderCompactDirectoryGroup('Neural & Interactive Editing', editItems)}
          {renderCompactDirectoryGroup('Posters, Thumbnails & Adaptive Design', designItems)}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <SuiteToolInspector
            item={selectedItem}
            theme={theme}
            onNavigate={onNavigate}
            contextLabel="Creator Engine Inspector"
          />
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. AI EDUCATION SUITE: 5-Stage Academic Study & Assessment Pathway         */
/* -------------------------------------------------------------------------- */
const EDUCATION_PATHWAY_META: Record<
  string,
  { step: string; mode: string; outcome: string }
> = {
  'ai-tutor': {
    step: '01',
    mode: 'Concept Breakdown',
    outcome: 'Interactive Socratic walkthrough tailored to your level',
  },
  'homework-helper': {
    step: '02',
    mode: 'Guided Solver',
    outcome: 'Step-by-step math, science, and code derivations',
  },
  'diagram-creator': {
    step: '03',
    mode: 'Visual Schematic',
    outcome: 'High-contrast biological, flow, and system diagrams',
  },
  'quiz-generator': {
    step: '04',
    mode: 'Mastery Check',
    outcome: 'Practice tests with complete answer explanations',
  },
  'visual-learning': {
    step: '05',
    mode: 'Motion Explainer',
    outcome: 'Animated scientific analogies & micro-lessons',
  },
};

export const EducationPathwayView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const selectedItem = features.find((f) => f.id === selectedId) || features[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 rounded-2xl bg-[#0A0E12] border border-[#26313A] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#26313A] bg-[#0D1217] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <BookOpen size={14} className={theme.accentText} />
            <span>Guided Study & Assessment Sequence</span>
          </div>
          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
            {features.length} Modules
          </span>
        </div>

        <div className="divide-y divide-white/5">
          {features.map((item, idx) => {
            const feature = featuresData[item.id];
            if (!feature) return null;
            const isSelected = selectedItem?.id === item.id;
            const meta = EDUCATION_PATHWAY_META[item.id] || {
              step: `0${idx + 1}`,
              mode: MEDIA_LABEL[item.mediaType],
              outcome: feature.description,
            };

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`p-4 sm:p-5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#17130A]' : 'hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex flex-col items-center justify-center shrink-0 font-mono text-xs font-bold tabular-nums ${
                        isSelected
                          ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                          : 'bg-[#10161B] border-[#26313A] text-slate-300'
                      }`}
                    >
                      {meta.step}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400">
                        <span className={isSelected ? theme.accentText : 'text-slate-300'}>
                          {meta.mode}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span>{MEDIA_LABEL[item.mediaType]}</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
                        {feature.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        {meta.outcome}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-xs font-mono text-slate-300 tabular-nums">
                      {formatCredits(feature.tokenCost)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(item.id);
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                        isSelected
                          ? `${theme.accentSolidBg} ${theme.accentSolidHover} ${theme.accentSolidText}`
                          : 'bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-white'
                      }`}
                    >
                      <span>Start Module</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-5 lg:sticky lg:top-6">
        <SuiteToolInspector
          item={selectedItem}
          theme={theme}
          onNavigate={onNavigate}
          contextLabel="Academic Module Details"
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. AI MODEL HUB: 41 Existing Specialized Models Segmented by Discipline    */
/* -------------------------------------------------------------------------- */
type ModelHubSegment = 'all' | 'core' | 'repair' | 'worlds' | 'video' | 'audio' | 'product';

const MODEL_HUB_SEGMENTS: { id: ModelHubSegment; label: string; ids: FeaturePageId[] }[] = [
  { id: 'all', label: 'All Models', ids: [] },
  {
    id: 'core',
    label: 'Core & LoRA',
    ids: ['all-ai-models', 'effects-studio', 'lora-studio', 'face-swap', 'prompt-builder'],
  },
  {
    id: 'repair',
    label: 'Photo Repair & Cutout',
    ids: [
      'background-remover',
      'green-screen',
      'image-upscaler',
      'photo-restoration',
      'photo-colorizer',
      'magic-eraser',
      'image-expand',
      'object-replace',
      'canvas-expand',
    ],
  },
  {
    id: 'worlds',
    label: 'Art, 3D & Worlds',
    ids: [
      'sketch-to-image',
      'character-creator',
      'anime-creator',
      'pixel-studio',
      'interior-designer',
      'light-studio',
      'world-builder',
      'scene-creator',
      'landscape-studio',
      'background-creator',
      'depth-creator',
      '3d-creator',
    ],
  },
  {
    id: 'video',
    label: 'Video & Motion',
    ids: [
      'cinematic-fx',
      'motion-fx',
      'video-enhancer',
      'video-upscaler',
      'lip-sync-studio',
      'animation-studio',
      'smart-reframe',
    ],
  },
  {
    id: 'audio',
    label: 'Audio & Voice',
    ids: ['voice-clone', 'voice-generator', 'speech-transcriber'],
  },
  {
    id: 'product',
    label: 'Product & Social',
    ids: ['product-studio', 'logo-creator', 'thumbnail-creator', 'poster-creator', 'social-studio'],
  },
];

export const ModelHubDirectoryView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const [segment, setSegment] = useState<ModelHubSegment>('all');

  const segmentFeatures = useMemo(() => {
    if (segment === 'all') return features;
    const found = MODEL_HUB_SEGMENTS.find((s) => s.id === segment);
    if (!found) return features;
    return features.filter((f) => found.ids.includes(f.id));
  }, [features, segment]);

  const selectedItem =
    segmentFeatures.find((f) => f.id === selectedId) || segmentFeatures[0] || features[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/5 pb-4">
        <span className="text-xs font-mono text-slate-400 mr-2 flex items-center gap-1.5">
          <Cpu size={13} className={theme.accentText} />
          Model Discipline:
        </span>
        {MODEL_HUB_SEGMENTS.map((seg) => (
          <button
            key={seg.id}
            onClick={() => setSegment(seg.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              segment === seg.id
                ? `${theme.accentBgSoft} ${theme.accentText} border ${theme.accentBorder}`
                : 'bg-[#0A0E12] text-slate-400 border border-[#26313A] hover:text-white'
            }`}
          >
            {seg.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {segmentFeatures.map((item) => {
            const feature = featuresData[item.id];
            if (!feature) return null;
            const isSelected = selectedItem?.id === item.id;

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                  isSelected
                    ? `bg-[#0C141D] ${theme.accentBorder}`
                    : 'bg-[#0A0E12] border-[#26313A] hover:border-slate-500/60'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                          : 'bg-[#10161B] border-[#26313A] text-slate-300'
                      }`}
                    >
                      {getFeatureIcon(item.id, 16)}
                    </div>
                    <span className="text-xs font-mono text-slate-300 tabular-nums">
                      {formatCredits(feature.tokenCost)}
                    </span>
                  </div>

                  <div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">
                      {item.model}
                    </div>
                    <h3 className="text-sm font-bold text-white mt-0.5 truncate">
                      {feature.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-white/5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-slate-500">
                    {MEDIA_LABEL[item.mediaType]}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(item.id);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    <span>Open</span>
                    <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            );
          })}

          {segmentFeatures.length === 0 && (
            <div className="sm:col-span-2 rounded-2xl bg-[#0A0E12] border border-[#26313A] p-8 text-center space-y-3">
              <p className="text-sm text-slate-300">
                No models match both this discipline tab and your active filter.
              </p>
              <button
                onClick={() => setSegment('all')}
                className="px-4 py-2 rounded-lg bg-[#121920] border border-[#26313A] text-xs font-semibold text-white cursor-pointer"
              >
                Show All Models
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <SuiteToolInspector
            item={selectedItem}
            theme={theme}
            onNavigate={onNavigate}
            contextLabel="Model Node Specification"
          />
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. AI ANIMATOR: Motion Disciplines + Deliverable Frame Specs               */
/* -------------------------------------------------------------------------- */
const ANIMATOR_SPEC_META: Record<string, { discipline: string; output: string }> = {
  'anim-keyframe-tween': { discipline: 'Keyframe Tweening', output: '24–60 FPS Sequence' },
  'anim-puppet-rig': { discipline: '2D Skeletal Rigging', output: 'Looping Character Cycle' },
  'anim-sprite-forge': { discipline: 'Game Sprite Sheets', output: '4x2 / 8x1 PNG Atlas' },
  'anim-parallax-depth': { discipline: '2.5D Depth Camera', output: 'Dolly / Orbit Loop' },
  'anim-kinetic-type': { discipline: 'Kinetic Typography', output: 'Animated Title Overlay' },
  'anim-onion-skin': { discipline: 'Cel Frame Timeline', output: 'Hand-Drawn Frame Strip' },
};

export const AnimatorSuiteView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const selectedItem = features.find((f) => f.id === selectedId) || features[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {features.map((item, idx) => {
          const feature = featuresData[item.id];
          if (!feature) return null;
          const isSelected = selectedItem?.id === item.id;
          const meta = ANIMATOR_SPEC_META[item.id] || {
            discipline: 'Motion Synthesis',
            output: 'Animated Loop',
          };

          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item.id);
                }
              }}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer ${
                isSelected
                  ? `bg-[#0B151A] ${theme.accentBorder}`
                  : 'bg-[#0A0E12] border-[#26313A] hover:border-slate-500/60'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                        : 'bg-[#10161B] border-[#26313A] text-slate-300'
                    }`}
                  >
                    {getFeatureIcon(item.id, 18)}
                  </div>
                  <span className="text-xs font-mono text-slate-300 tabular-nums">
                    {formatCredits(feature.tokenCost)}
                  </span>
                </div>

                <div>
                  <div className="text-[11px] font-mono text-slate-400">
                    0{idx + 1} · {meta.discipline}
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
                    {feature.name}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5 truncate">
                  <Play size={11} className={theme.accentText} />
                  <span>{meta.output}</span>
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate(item.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                    isSelected
                      ? `${theme.accentSolidBg} ${theme.accentSolidHover} ${theme.accentSolidText}`
                      : 'bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-white'
                  }`}
                >
                  <span>Animate</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="lg:col-span-5 lg:sticky lg:top-6">
        <SuiteToolInspector
          item={selectedItem}
          theme={theme}
          onNavigate={onNavigate}
          contextLabel="Animator Engine Details"
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 10. TIMELINE & CUT EDITOR: Post-Production Assembly Desk                   */
/* -------------------------------------------------------------------------- */
const TIMELINE_STAGE_META: Record<string, { track: string; output: string }> = {
  'edit-timeline-composer': { track: 'Track Assembly', output: 'Non-Linear Sequence' },
  'edit-transcript-cut': { track: 'Text-Driven Cut', output: 'Silence & Filler Trim' },
  'edit-kinetic-captions': { track: 'Subtitle Engine', output: 'Styled Captions + SRT' },
  'edit-scene-detector': { track: 'Cut Detection', output: 'J/L-Cut Transitions' },
  'edit-broll-matcher': { track: 'Cutaway Layer', output: 'Timed B-Roll Overlays' },
  'edit-master-exporter': { track: 'Delivery Queue', output: '16:9 · 9:16 · 1:1 Masters' },
};

export const TimelineEditorSuiteView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const selectedItem = features.find((f) => f.id === selectedId) || features[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 rounded-2xl bg-[#0A0E12] border border-[#26313A] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#26313A] bg-[#0D1217] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <Scissors size={14} className={theme.accentText} />
            <span>Post-Production Editing Pipeline</span>
          </div>
          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
            {features.length} Modules
          </span>
        </div>

        <div className="divide-y divide-white/5">
          {features.map((item, idx) => {
            const feature = featuresData[item.id];
            if (!feature) return null;
            const isSelected = selectedItem?.id === item.id;
            const meta = TIMELINE_STAGE_META[item.id] || {
              track: 'Timeline Tool',
              output: MEDIA_LABEL[item.mediaType],
            };

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`p-4 sm:p-5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#190E13]' : 'hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 font-mono text-xs font-bold tabular-nums ${
                        isSelected
                          ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                          : 'bg-[#10161B] border-[#26313A] text-slate-300'
                      }`}
                    >
                      0{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400">
                        <span className={isSelected ? theme.accentText : 'text-slate-300'}>
                          {meta.track}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span>{meta.output}</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
                        {feature.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        {feature.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-xs font-mono text-slate-300 tabular-nums">
                      {formatCredits(feature.tokenCost)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(item.id);
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                        isSelected
                          ? `${theme.accentSolidBg} ${theme.accentSolidHover} ${theme.accentSolidText}`
                          : 'bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-white'
                      }`}
                    >
                      <span>Open Editor</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-5 lg:sticky lg:top-6">
        <SuiteToolInspector
          item={selectedItem}
          theme={theme}
          onNavigate={onNavigate}
          contextLabel="Editor Module Specification"
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 11. COLOR & FINISHING LAB: Grading, Scopes & Film Optics                   */
/* -------------------------------------------------------------------------- */
const COLOR_FINISHING_META: Record<string, { space: string; exportFmt: string }> = {
  'color-lut-grader': { space: 'Rec.709 / LogC', exportFmt: 'Graded PNG + .cube LUT' },
  'color-shot-match': { space: 'Reference Chroma', exportFmt: 'Shot-Matched Frame' },
  'color-skin-retouch': { space: 'Skin Vectorscope', exportFmt: 'Retouched Portrait' },
  'color-hdr-scopes': { space: 'RGB Parade & Luma', exportFmt: 'Tone-Mapped Render' },
  'color-film-texture': { space: '35mm / 16mm Optical', exportFmt: 'Halation & Grain Pass' },
};

export const ColorFinishingSuiteView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const selectedItem = features.find((f) => f.id === selectedId) || features[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-3">
        {features.map((item, idx) => {
          const feature = featuresData[item.id];
          if (!feature) return null;
          const isSelected = selectedItem?.id === item.id;
          const meta = COLOR_FINISHING_META[item.id] || {
            space: 'Display-P3',
            exportFmt: 'Finished Frame',
          };

          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item.id);
                }
              }}
              className={`rounded-2xl border p-4 sm:p-5 transition-colors cursor-pointer ${
                isSelected
                  ? `bg-[#161209] ${theme.accentBorder}`
                  : 'bg-[#0A0E12] border-[#26313A] hover:border-slate-500/60'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                        : 'bg-[#10161B] border-[#26313A] text-slate-300'
                    }`}
                  >
                    {getFeatureIcon(item.id, 18)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-slate-400">
                      0{idx + 1} · {meta.space} · {meta.exportFmt}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
                      {feature.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                      {feature.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-xs font-mono text-slate-300 tabular-nums">
                    {formatCredits(feature.tokenCost)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(item.id);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                      isSelected
                        ? `${theme.accentSolidBg} ${theme.accentSolidHover} ${theme.accentSolidText}`
                        : 'bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-white'
                    }`}
                  >
                    <span>Open Lab</span>
                    <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="lg:col-span-5 lg:sticky lg:top-6">
        <SuiteToolInspector
          item={selectedItem}
          theme={theme}
          onNavigate={onNavigate}
          contextLabel="Color Grading Engine"
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 12. AUDIO & MUSIC STUDIO: Stems, Music Generation & Broadcast Mastering    */
/* -------------------------------------------------------------------------- */
const AUDIO_STUDIO_META: Record<string, { channel: string; spec: string }> = {
  'audio-stem-splitter': { channel: '4-Stem Isolation', spec: 'Vocals · Drums · Bass · Synth' },
  'audio-music-forge': { channel: 'Score Composer', spec: 'BPM · Key · Loopable WAV' },
  'audio-voice-master': { channel: 'Voice Cleanup', spec: 'De-Reverb · -14 LUFS' },
  'audio-beat-sync': { channel: 'Transient Detector', spec: 'BPM Beat Cut Markers' },
  'audio-dubbing-sync': { channel: 'Global Dubbing', spec: 'Synced Script & Timing' },
};

export const AudioMusicSuiteView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const selectedItem = features.find((f) => f.id === selectedId) || features[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 rounded-2xl bg-[#0A0E12] border border-[#26313A] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#26313A] bg-[#0D1217] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <Music size={14} className={theme.accentText} />
            <span>Audio Engineering & Sound Channels</span>
          </div>
          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
            {features.length} Studios
          </span>
        </div>

        <div className="divide-y divide-white/5">
          {features.map((item) => {
            const feature = featuresData[item.id];
            if (!feature) return null;
            const isSelected = selectedItem?.id === item.id;
            const meta = AUDIO_STUDIO_META[item.id] || {
              channel: 'Audio Node',
              spec: '48kHz Stereo',
            };

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`p-4 sm:p-5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#0A1713]' : 'hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                          : 'bg-[#10161B] border-[#26313A] text-slate-300'
                      }`}
                    >
                      {getFeatureIcon(item.id, 18)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-slate-400">
                        <span className={isSelected ? theme.accentText : 'text-slate-300'}>
                          {meta.channel}
                        </span>
                        <span className="text-slate-600 mx-1.5">·</span>
                        <span>{meta.spec}</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
                        {feature.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        {feature.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-xs font-mono text-slate-300 tabular-nums">
                      {formatCredits(feature.tokenCost)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(item.id);
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                        isSelected
                          ? `${theme.accentSolidBg} ${theme.accentSolidHover} ${theme.accentSolidText}`
                          : 'bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-white'
                      }`}
                    >
                      <span>Open Studio</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-5 lg:sticky lg:top-6">
        <SuiteToolInspector
          item={selectedItem}
          theme={theme}
          onNavigate={onNavigate}
          contextLabel="Audio Engine Details"
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 13. BRAND & BATCH ENGINE: Bulk Creatives, Mockups, Guardrails & Compare    */
/* -------------------------------------------------------------------------- */
const BRAND_BATCH_META: Record<string, { deliverable: string }> = {
  'batch-csv-generator': { deliverable: 'Bulk Rendered Ad Pack' },
  'batch-3d-mockup': { deliverable: 'Perspective Product Mockup' },
  'batch-brand-vault': { deliverable: 'WCAG & Brand Token Sheet' },
  'batch-reverse-prompt': { deliverable: 'Optics & Prompt Blueprint' },
  'batch-compare-slider': { deliverable: 'Interactive Split Inspection' },
};

export const BrandBatchSuiteView: React.FC<SuiteLayoutProps> = ({
  features,
  selectedId,
  onSelect,
  onNavigate,
  theme,
}) => {
  const selectedItem = features.find((f) => f.id === selectedId) || features[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {features.map((item, idx) => {
          const feature = featuresData[item.id];
          if (!feature) return null;
          const isSelected = selectedItem?.id === item.id;
          const meta = BRAND_BATCH_META[item.id] || { deliverable: 'Production Asset' };

          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item.id);
                }
              }}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer ${
                isSelected
                  ? `bg-[#130E1D] ${theme.accentBorder}`
                  : 'bg-[#0A0E12] border-[#26313A] hover:border-slate-500/60'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? `${theme.accentBgSoft} ${theme.accentBorder} ${theme.accentText}`
                        : 'bg-[#10161B] border-[#26313A] text-slate-300'
                    }`}
                  >
                    {getFeatureIcon(item.id, 18)}
                  </div>
                  <span className="text-xs font-mono text-slate-300 tabular-nums">
                    {formatCredits(feature.tokenCost)}
                  </span>
                </div>

                <div>
                  <div className="text-[11px] font-mono text-slate-400">
                    0{idx + 1} · {meta.deliverable}
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
                    {feature.name}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-slate-500">
                  {MEDIA_LABEL[item.mediaType]}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate(item.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                    isSelected
                      ? `${theme.accentSolidBg} ${theme.accentSolidHover} ${theme.accentSolidText}`
                      : 'bg-[#121920] hover:bg-[#1B2530] border border-[#26313A] text-white'
                  }`}
                >
                  <span>Open Tool</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="lg:col-span-5 lg:sticky lg:top-6">
        <SuiteToolInspector
          item={selectedItem}
          theme={theme}
          onNavigate={onNavigate}
          contextLabel="Batch & Brand Tool Details"
        />
      </div>
    </div>
  );
};
