import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Compass,
  Edit3,
  Eye,
  EyeOff,
  History,
  Loader2,
  MessageSquarePlus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import type { OnNavigateType, User } from '../types';
import {
  ASSISTANT_SYNC_EVENT,
  AssistantMode,
  AssistantThread,
  fetchSyncedThreads,
  getAssistantUserId,
  getFloatingAssistantVisibility,
  getStoredActiveThreadId,
  loadLocalThreads,
  persistThreadMeta,
  removeThreadById,
  sendAssistantMessage,
  setFloatingAssistantVisibility,
  setStoredActiveThreadId,
} from '../services/algoAssistantClient';
import { AlgoAssistantMessageContent } from './AlgoAssistantMessageContent';

interface AlgoAssistantWorkspaceProps {
  user: User | null;
  userTokens: number;
  onNavigate: OnNavigateType;
  isFloatingVisible?: boolean;
  onToggleFloatingVisible?: (visible: boolean) => void;
}

const QUICK_STARTERS: Array<{ label: string; prompt: string; mode: AssistantMode }> = [
  {
    label: 'Cinema Studio & Frame Sizes',
    prompt: 'Explain every tab and feature inside Cinema Movie Studio, custom frame sizes, and how to save credits using Auto Smart Router & 480p Draft.',
    mode: 'site-guide',
  },
  {
    label: 'Multi-Page Blueprint Guide',
    prompt: 'How do I upload multiple images to Blueprint CAD Studio to get multi-page blueprints and export a PDF book?',
    mode: 'site-guide',
  },
  {
    label: 'Cheapest Tool For My Task',
    prompt: 'Which AlgoEdit tools give the best output for the lowest credits for photo cleanup, product ads, and short videos?',
    mode: 'site-guide',
  },
  {
    label: 'Pricing & Credit Packs',
    prompt: 'Compare Starter 500, Creator 3,000, Studio 9,000, and Business entity deals.',
    mode: 'site-guide',
  },
  {
    label: 'Craft a Cinema Prompt',
    prompt: 'Write a detailed 4K commercial video prompt for a luxury watch showcase and tell me which studio tool to open.',
    mode: 'prompt-craft',
  },
  {
    label: 'General AI Help',
    prompt: 'Write a crisp executive launch email and social caption set for a new architectural studio.',
    mode: 'general',
  },
];

function formatRelativeTime(ts?: number): string {
  if (!ts) return 'Just now';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString();
}

export const AlgoAssistantWorkspace: React.FC<AlgoAssistantWorkspaceProps> = ({
  user,
  userTokens,
  onNavigate,
  isFloatingVisible: propFloatingVisible,
  onToggleFloatingVisible,
}) => {
  const userId = useMemo(() => getAssistantUserId(user?.uid), [user?.uid]);

  const [threads, setThreads] = useState<AssistantThread[]>(() => loadLocalThreads());
  const [activeThreadId, setActiveThreadId] = useState<string | null>(() => getStoredActiveThreadId());
  const [mode, setMode] = useState<AssistantMode>('auto');
  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [localFloating, setLocalFloating] = useState<boolean>(() => getFloatingAssistantVisibility());

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const floatingActive = propFloatingVisible !== undefined ? propFloatingVisible : localFloating;

  const setFloatingActive = (next: boolean) => {
    setLocalFloating(next);
    setFloatingAssistantVisibility(next);
    onToggleFloatingVisible?.(next);
  };

  useEffect(() => {
    let mounted = true;
    fetchSyncedThreads(userId).then((loaded) => {
      if (!mounted) return;
      setThreads(loaded);
      if (!getStoredActiveThreadId() && loaded.length > 0) {
        setActiveThreadId(loaded[0].id);
        setStoredActiveThreadId(loaded[0].id);
      }
    });

    const handleSync = () => {
      setThreads(loadLocalThreads());
      setActiveThreadId(getStoredActiveThreadId());
      setLocalFloating(getFloatingAssistantVisibility());
    };
    window.addEventListener(ASSISTANT_SYNC_EVENT, handleSync);
    return () => {
      mounted = false;
      window.removeEventListener(ASSISTANT_SYNC_EVENT, handleSync);
    };
  }, [userId]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages?.length, isSending]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [threads, searchQuery]);

  const handleNewChat = () => {
    setActiveThreadId(null);
    setStoredActiveThreadId(null);
    setErrorMsg(null);
  };

  const handleSelectThread = (thread: AssistantThread) => {
    setActiveThreadId(thread.id);
    setStoredActiveThreadId(thread.id);
    setMode(thread.mode || 'auto');
    setErrorMsg(null);
  };

  const handleSend = async (overrideText?: string, overrideMode?: AssistantMode) => {
    const text = (overrideText ?? input).trim();
    if (!text || isSending) return;

    const chosenMode = overrideMode || mode;
    setErrorMsg(null);
    if (!overrideText) setInput('');
    setIsSending(true);

    try {
      const priorHistory = (activeThread?.messages || []).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await sendAssistantMessage({
        userId,
        threadId: activeThread?.id || null,
        message: text,
        history: priorHistory,
        currentPage: 'studio',
        activeStudioPage: 'algo-assistant',
        mode: chosenMode,
        userCredits: user ? user.tokens : userTokens,
      });
      setThreads(loadLocalThreads());
      setActiveThreadId(res.thread.id);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to send message right now.');
    } finally {
      setIsSending(false);
    }
  };

  const handleStartRename = (thread: AssistantThread, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingId(thread.id);
    setRenameText(thread.title);
  };

  const handleSaveRename = async (thread: AssistantThread) => {
    const clean = renameText.trim();
    if (clean) {
      await persistThreadMeta(userId, { ...thread, title: clean });
      setThreads(loadLocalThreads());
    }
    setRenamingId(null);
  };

  const handleDeleteThread = async (threadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const remaining = await removeThreadById(userId, threadId);
    setThreads(remaining);
    if (activeThreadId === threadId) {
      setActiveThreadId(remaining[0]?.id || null);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto space-y-4">
      {/* Top Bar with Travel-With-User Companion Control */}
      <div className="rounded-2xl bg-[#0A0E12] border border-[#26313A] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 text-left">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono uppercase tracking-wider text-[#8DB8CC]">
            <Bot size={14} />
            <span>Algo Assistant</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-400">Website Guide, Credit Optimizer &amp; General AI</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Platform Expert &amp; Persistent AI Companion
          </h1>
          <p className="text-xs text-slate-400 max-w-2xl">
            Ask how any AlgoEdit feature works, find the lowest-credit path for your goal, craft studio prompts, or solve general writing, coding, and workflow tasks. <span className="text-slate-300 font-medium">0 Credits charged per chat.</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setFloatingActive(!floatingActive)}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              floatingActive
                ? 'bg-[#101A22] border-[#8DB8CC]/60 text-[#8DB8CC] hover:bg-[#14222D]'
                : 'bg-[#8DB8CC] hover:bg-[#A6CCE0] border-transparent text-[#050709]'
            }`}
          >
            {floatingActive ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>
              {floatingActive
                ? 'Traveling Across Site · Click to Dismiss Button'
                : 'Add Assistant Button to Travel Across Site'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('blueprint-studio')}
            className="px-3.5 py-2.5 rounded-xl bg-[#10161B] hover:bg-[#172028] border border-[#26313A] text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Compass size={14} className="text-sky-400" />
            <span>Blueprint Studio</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[620px]">
        {/* Left History Rail */}
        <aside className="lg:col-span-3 rounded-2xl bg-[#0A0E12] border border-[#26313A] p-3.5 flex flex-col gap-3 max-h-[680px]">
          <button
            type="button"
            onClick={handleNewChat}
            className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-[#050709] text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquarePlus size={15} />
            <span>New Conversation</span>
          </button>

          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved history..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#050709] border border-[#26313A] focus:border-[#8DB8CC] focus:outline-none text-xs text-white placeholder-slate-500"
            />
          </div>

          <div className="flex items-center justify-between px-1 text-[10px] font-mono uppercase tracking-wider text-slate-500">
            <span className="flex items-center gap-1.5">
              <History size={11} />
              Saved History
            </span>
            <span className="tabular-nums">{filteredThreads.length}</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5 custom-scrollbar">
            {filteredThreads.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#050709]/60 border border-white/5 text-center space-y-1">
                <p className="text-xs text-slate-400 font-medium">No saved chats yet</p>
                <p className="text-[11px] text-slate-500">
                  Every chat you start is saved automatically so you can continue anytime.
                </p>
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const isActive = thread.id === activeThreadId;
                const isRenaming = renamingId === thread.id;
                return (
                  <div
                    key={thread.id}
                    onClick={() => handleSelectThread(thread)}
                    className={`group p-2.5 rounded-xl border transition-colors cursor-pointer text-left ${
                      isActive
                        ? 'bg-[#101A22] border-[#8DB8CC]/60 text-white'
                        : 'bg-[#050709]/70 border-transparent hover:border-[#26313A] hover:bg-[#10161B] text-slate-300'
                    }`}
                  >
                    {isRenaming ? (
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRename(thread);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          autoFocus
                          className="flex-1 min-w-0 px-2 py-1 rounded bg-[#0A0E12] border border-[#8DB8CC] text-xs text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRename(thread)}
                          className="p-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
                        >
                          <Check size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          className="p-1 text-slate-400 hover:text-white cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-1.5">
                          <span className="text-xs font-medium leading-snug line-clamp-2 flex-1">
                            {thread.title}
                          </span>
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={(e) => handleStartRename(thread, e)}
                              className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                              title="Rename chat"
                            >
                              <Edit3 size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteThread(thread.id, e)}
                              className="p-1 rounded hover:bg-red-500/15 text-slate-400 hover:text-red-400 cursor-pointer"
                              title="Delete chat"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono text-slate-500 tabular-nums">
                          <span>{thread.messages.length} msgs</span>
                          <span>·</span>
                          <span>{formatRelativeTime(thread.updatedAt)}</span>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Conversation Canvas */}
        <section className="lg:col-span-9 rounded-2xl bg-[#0A0E12] border border-[#26313A] flex flex-col h-[680px] overflow-hidden">
          {/* Mode Bar */}
          <div className="px-4 py-3 border-b border-[#26313A] bg-[#070B0F] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'auto', label: 'Auto Smart' },
                  { id: 'site-guide', label: 'Website & Credit Guide' },
                  { id: 'prompt-craft', label: 'Prompt Architect' },
                  { id: 'general', label: 'General AI' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    mode === m.id
                      ? 'bg-[#8DB8CC] text-[#050709]'
                      : 'bg-[#10161B] text-slate-400 hover:text-white border border-[#26313A]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              Low-Cost Engine · Balance: <span className="text-white font-semibold">{user ? user.tokens.toLocaleString() : userTokens} Credits</span>
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar">
            {!activeThread || activeThread.messages.length === 0 ? (
              <div className="h-full flex flex-col justify-center max-w-3xl mx-auto space-y-6 py-6">
                <div className="space-y-2 text-center">
                  <div className="w-11 h-11 rounded-2xl bg-[#101A22] border border-[#26313A] flex items-center justify-center mx-auto text-[#8DB8CC]">
                    <Sparkles size={20} />
                  </div>
                  <h2 className="text-lg font-bold text-white">
                    What would you like to build or learn today?
                  </h2>
                  <p className="text-xs text-slate-400 max-w-lg mx-auto">
                    I know every button, studio tab, model router rule, and credit cost across AlgoEdit—and I can also answer general questions, write code, or draft copy cleanly.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  {QUICK_STARTERS.map((starter, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSend(starter.prompt, starter.mode)}
                      className="p-3.5 rounded-xl bg-[#050709] hover:bg-[#10161B] border border-[#26313A] hover:border-[#8DB8CC]/50 transition-colors cursor-pointer space-y-1 text-left"
                    >
                      <div className="text-xs font-semibold text-white">{starter.label}</div>
                      <div className="text-[11px] text-slate-400 line-clamp-2">{starter.prompt}</div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeThread.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-[#172634] border border-[#8DB8CC]/30 text-white'
                        : 'bg-[#0D1319] border border-[#26313A] text-slate-200'
                    }`}
                  >
                    {msg.role === 'assistant' ? (
                      <>
                        <div className="flex items-center justify-between gap-3 mb-1.5 text-[10px] font-mono text-slate-500">
                          <span className="text-[#8DB8CC] font-semibold">Algo Assistant</span>
                          <span>{msg.modelUsed || 'flash-lite'} · 0 credits</span>
                        </div>
                        <AlgoAssistantMessageContent message={msg} onNavigate={onNavigate} />
                      </>
                    ) : (
                      <p className="text-[13px] whitespace-pre-wrap leading-relaxed text-left">
                        {msg.content}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}

            {isSending && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-3 bg-[#0D1319] border border-[#26313A] flex items-center gap-2 text-xs text-slate-400">
                  <Loader2 size={14} className="animate-spin text-[#8DB8CC]" />
                  <span>Thinking with minimum-cost engine…</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/40 text-xs text-red-300">
                {errorMsg}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Composer */}
          <div className="p-3.5 border-t border-[#26313A] bg-[#070B0F]">
            <div className="flex items-end gap-2.5 bg-[#050709] border border-[#26313A] focus-within:border-[#8DB8CC]/60 rounded-xl p-2">
              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask anything about AlgoEdit features, credit-saving steps, prompt ideas, or general questions…"
                className="flex-1 bg-transparent resize-none px-2 py-1 text-xs sm:text-[13px] text-white placeholder-slate-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!input.trim() || isSending}
                className="px-4 py-2.5 rounded-lg bg-[#8DB8CC] hover:bg-[#A6CCE0] disabled:opacity-40 text-[#050709] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send size={13} />
                <span>Send</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
