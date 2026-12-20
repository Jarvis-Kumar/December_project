import React from 'react';
import { Compass, ArrowRight, Layers, ShieldCheck, Coins, Bot } from 'lucide-react';

interface BlueprintShowcaseBannerProps {
  onLaunchBlueprint: () => void;
  onOpenAssistant?: () => void;
  compact?: boolean;
}

export const BlueprintShowcaseBanner: React.FC<BlueprintShowcaseBannerProps> = ({
  onLaunchBlueprint,
  onOpenAssistant,
  compact = false,
}) => {
  return (
    <section
      className={
        compact
          ? 'rounded-3xl bg-[#071324] border border-[#38BDF8]/30 p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.65)] space-y-5'
          : 'py-16 px-6 bg-[#040B14] border-y border-[#173352]'
      }
    >
      <div className={compact ? 'space-y-5' : 'max-w-[1450px] mx-auto space-y-8'}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl text-left">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-[#5CC8FF]">
              <Compass size={14} />
              <span>Multi-Page CAD &amp; Architectural Blueprint Converter</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
              Blueprint Studio — Upload Any Images, Get Multi-Page Blueprints
            </h2>
            <p className="text-xs sm:text-sm text-[#94B3CE] leading-relaxed">
              Upload one floorplan or 20+ architectural, structural, interior, or hardware photos. Every uploaded image page is analyzed by AI Vision and drafted into an annotated CAD blueprint sheet with dimensions, callouts, title blocks, and multi-page PDF export.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-4 py-2.5 rounded-xl bg-[#0B1E36] border border-[#23486E] flex items-center gap-2 text-xs font-mono text-[#B7D7F2] tabular-nums">
              <Coins size={14} className="text-[#5CC8FF]" />
              <span>8 Credits / Page · Unlimited Pages</span>
            </div>
            <button
              onClick={onLaunchBlueprint}
              className="px-6 py-3 rounded-xl bg-[#38BDF8] hover:bg-[#5CC8FF] text-xs font-black uppercase tracking-wider text-[#04101E] flex items-center gap-2 transition-all cursor-pointer"
            >
              <span>Open Blueprint Studio</span>
              <ArrowRight size={15} />
            </button>
            {onOpenAssistant && (
              <button
                onClick={onOpenAssistant}
                className="px-4 py-3 rounded-xl bg-[#0B1E36] hover:bg-[#112A4A] border border-[#23486E] text-xs font-bold text-[#E6F4FF] flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap"
              >
                <Bot size={15} className="text-emerald-400" />
                <span>Algo Assistant</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
          {[
            {
              code: 'SHEET A-01',
              title: 'Multi-Page Batch Image Upload',
              desc: 'Drop 1, 5, 15, or 30+ images at once. Every image generates its own matching blueprint page in sequence.',
            },
            {
              code: 'CAD EDGE + AI',
              title: 'Sobel Linework & Vision Callouts',
              desc: 'Extracts crisp architectural contours directly from your image with AI structural callouts and dimensions.',
            },
            {
              code: 'PDF & PNG',
              title: 'Full Sheet Book & Single Export',
              desc: 'Download individual sheets in 4 CAD themes or export all blueprint pages as a formatted multi-page PDF book.',
            },
          ].map((item, i) => (
            <div
              key={i}
              onClick={onLaunchBlueprint}
              className="p-5 rounded-2xl bg-[#0A1A30] border border-[#1B3A5C] hover:border-[#5CC8FF]/60 transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-mono text-[#5CC8FF]">
                <span className="font-bold">{item.code}</span>
                <Layers size={14} />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white">{item.title}</h3>
              <p className="text-xs text-[#89A8C6] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-[#7C9FC2]">
          <ShieldCheck size={14} className="text-[#5CC8FF] shrink-0" />
          <span>Supports Floorplans, Elevations, MEP Schematics, Hardware CAD &amp; Site Layouts</span>
        </div>
      </div>
    </section>
  );
};
