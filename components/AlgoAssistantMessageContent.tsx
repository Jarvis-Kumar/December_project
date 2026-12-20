import React, { useState } from 'react';
import { ArrowRight, Check, Copy, Mail, Sparkles } from 'lucide-react';
import type { AssistantMessage } from '../services/algoAssistantClient';
import type { FeaturePageId, OnNavigateType } from '../types';

interface AlgoAssistantMessageContentProps {
  message: AssistantMessage;
  onNavigate: OnNavigateType;
  onAfterAction?: () => void;
}

function renderInlineSegments(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|algoeditofficial@gmail\.com)/g);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-white/10 border border-white/10 font-mono text-[11px] text-[#8DB8CC]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part === 'algoeditofficial@gmail.com') {
      return (
        <a
          key={idx}
          href="mailto:algoeditofficial@gmail.com"
          className="inline-flex items-center gap-1 text-[#8DB8CC] hover:text-white underline underline-offset-2 font-mono text-[11px]"
        >
          <Mail size={11} />
          <span>algoeditofficial@gmail.com</span>
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const AlgoAssistantMessageContent: React.FC<AlgoAssistantMessageContentProps> = ({
  message,
  onNavigate,
  onAfterAction,
}) => {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedCodeIdx, setCopiedCodeIdx] = useState<number | null>(null);

  const handleCopyPrompt = (promptText: string) => {
    try {
      navigator.clipboard?.writeText(promptText);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {}
  };

  const handleCopyCode = (code: string, idx: number) => {
    try {
      navigator.clipboard?.writeText(code);
      setCopiedCodeIdx(idx);
      setTimeout(() => setCopiedCodeIdx(null), 1800);
    } catch {}
  };

  // Split triple-backtick code fences cleanly
  const blocks = (message.content || '').split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-left">
      <div className="space-y-1.5 text-[13px] leading-relaxed text-slate-200">
        {blocks.map((block, bIdx) => {
          if (!block) return null;
          if (block.startsWith('```') && block.endsWith('```')) {
            const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
            const langMatch = block.slice(3).match(/^([a-zA-Z0-9_-]+)\n/);
            const lang = langMatch ? langMatch[1] : 'code';
            return (
              <div
                key={bIdx}
                className="my-2 rounded-xl overflow-hidden border border-[#26313A] bg-[#050709]"
              >
                <div className="flex items-center justify-between px-3 py-1.5 bg-[#0E141A] border-b border-[#26313A] text-[10px] font-mono text-slate-400 uppercase">
                  <span>{lang}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(inner.trim(), bIdx)}
                    className="flex items-center gap-1 text-[#8DB8CC] hover:text-white cursor-pointer"
                  >
                    {copiedCodeIdx === bIdx ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedCodeIdx === bIdx ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="p-3 overflow-x-auto text-[11.5px] font-mono text-slate-200 leading-relaxed">
                  <code>{inner.trim()}</code>
                </pre>
              </div>
            );
          }

          const lines = block.split('\n');
          return (
            <div key={bIdx} className="space-y-1">
              {lines.map((rawLine, lIdx) => {
                const line = rawLine.trimEnd();
                if (!line.trim()) return <div key={lIdx} className="h-1" />;

                if (line.startsWith('### ')) {
                  return (
                    <h4 key={lIdx} className="text-xs font-bold uppercase tracking-wider text-[#8DB8CC] pt-1.5">
                      {renderInlineSegments(line.slice(4))}
                    </h4>
                  );
                }
                if (line.startsWith('## ')) {
                  return (
                    <h3 key={lIdx} className="text-sm font-bold text-white pt-1.5">
                      {renderInlineSegments(line.slice(3))}
                    </h3>
                  );
                }
                if (/^[-*•]\s+/.test(line.trimStart())) {
                  const content = line.trimStart().replace(/^[-*•]\s+/, '');
                  return (
                    <div key={lIdx} className="flex items-start gap-2 pl-1">
                      <span className="text-[#8DB8CC] mt-1 text-[10px]">•</span>
                      <span className="flex-1">{renderInlineSegments(content)}</span>
                    </div>
                  );
                }
                const numMatch = line.trimStart().match(/^(\d+\.)\s+(.*)$/);
                if (numMatch) {
                  return (
                    <div key={lIdx} className="flex items-start gap-2 pl-1">
                      <span className="text-[#8DB8CC] font-mono text-[11px] font-bold mt-0.5 tabular-nums">
                        {numMatch[1]}
                      </span>
                      <span className="flex-1">{renderInlineSegments(numMatch[2])}</span>
                    </div>
                  );
                }

                return <p key={lIdx}>{renderInlineSegments(line)}</p>;
              })}
            </div>
          );
        })}
      </div>

      {/* Ready Prompt Handoff Box */}
      {message.readyPrompt && (
        <div className="mt-2.5 p-3 rounded-xl bg-[#050709] border border-[#26313A] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#8DB8CC] flex items-center gap-1.5">
              <Sparkles size={11} />
              Ready-to-Use Prompt
            </span>
            <button
              type="button"
              onClick={() => handleCopyPrompt(message.readyPrompt!)}
              className="flex items-center gap-1 text-[10px] font-mono text-slate-400 hover:text-white cursor-pointer"
            >
              {copiedPrompt ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
              <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <p className="text-xs text-slate-300 font-mono leading-relaxed bg-white/[0.02] p-2 rounded-lg border border-white/5">
            {message.readyPrompt}
          </p>
          {message.targetToolId && (
            <button
              type="button"
              onClick={() => {
                onNavigate(message.targetToolId as FeaturePageId, { prompt: message.readyPrompt });
                onAfterAction?.();
              }}
              className="w-full py-1.5 px-3 rounded-lg bg-[#8DB8CC] hover:bg-[#A6CCE0] text-[#050709] text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Open Studio with This Prompt</span>
              <ArrowRight size={12} />
            </button>
          )}
        </div>
      )}

      {/* Recommended Website Tools */}
      {message.recommendedTools && message.recommendedTools.length > 0 && (
        <div className="pt-1.5 space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
            Recommended AlgoEdit Tools
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {message.recommendedTools.map((tool) => (
              <div
                key={tool.id}
                className="p-2.5 rounded-xl bg-[#050709]/80 border border-[#26313A] hover:border-[#8DB8CC]/45 transition-colors flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-white truncate">{tool.name}</div>
                  <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                    {tool.creditCostLabel}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(tool.id as FeaturePageId);
                    onAfterAction?.();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-[#8DB8CC] hover:text-[#050709] text-white text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Open</span>
                  <ArrowRight size={11} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
