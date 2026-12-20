import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  History,
  Loader2,
  Maximize2,
  MessageSquarePlus,
  Minus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { FeaturePageId, OnNavigateType, Page, User } from '../types';
import {
  ASSISTANT_SYNC_EVENT,
  AssistantMode,
  AssistantThread,
  fetchSyncedThreads,
  getAssistantUserId,
  getStoredActiveThreadId,
  loadLocalThreads,
  removeThreadById,
  sendAssistantMessage,
  setStoredActiveThreadId,
} from '../services/algoAssistantClient';
import { ALGOEDIT_TOOL_CATALOG } from '../services/algoAssistantKnowledge';
import { AlgoAssistantMessageContent } from './AlgoAssistantMessageContent';

interface FloatingAlgoAssistantProps {
  visible: boolean;
  onDismissFloating: () => void;
  currentPage: Page | FeaturePageId;
  activeStudioPage?: FeaturePageId;
  user: User | null;
  userTokens: number;
  onNavigate: OnNavigateType;
}

export const FloatingAlgoAssistant: React.FC<FloatingAlgoAssistantProps> = ({
  visible,
  onDismissFloating,
  currentPage,
  activeStudioPage,
  user,
  userTokens,
  onNavigate,
}) => {
  const userId = useMemo(() => getAssistantUserId(user?.uid), [user?.uid]);
  const [isOpen, setIsOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [threads, setThreads] = useState<AssistantThread[]>(() => loadLocalThreads());
  const [activeThreadId, setActiveThreadId] = useState<string | null>(() => getStoredActiveThreadId());
  const [mode, setMode] = useState<AssistantMode>('auto');
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const screenId = currentPage === 'studio' ? activeStudioPage || 'studio' : currentPage;
  const currentToolMeta = useMemo(
    () => ALGOEDIT_TOOL_CATALOG.find((t) => String(t.id) === String(screenId)),
    [screenId]
  );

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

    const onSync = () => {
      setThreads(loadLocalThreads());
      setActiveThreadId(getStoredActiveThreadId());
    };
    window.addEventListener(ASSISTANT_SYNC_EVENT, onSync);
    return () => {
      mounted = false;
      window.removeEventListener(ASSISTANT_SYNC_EVENT, onSync);
    };
  }, [userId]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  useEffect(() => {
    if (isOpen && !showHistory) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, showHistory, activeThread?.messages?.length, isSending]);

  if (!visible) return null;

  const handleNewChat = () => {
    setActiveThreadId(null);
    setStoredActiveThreadId(null);
    setShowHistory(false);
    setErrorMsg(null);
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || isSending) return;

    setErrorMsg(null);
    if (!overrideText) setInput('');
    setShowHistory(false);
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
        currentPage: String(currentPage),
        activeStudioPage: activeStudioPage ? String(activeStudioPage) : undefined,
        mode,
        userCredits: user ? user.tokens : userTokens,
      });
      setThreads(loadLocalThreads());
      setActiveThreadId(res.thread.id);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to reply right now.');
    } finally {
      setIsSending(false);
    }
  };

  const handleDeleteThread = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const remaining = await removeThreadById(userId, id);
    setThreads(remaining);
    if (activeThreadId === id) {
      setActiveThreadId(remaining[0]?.id || null);
    }
  };

  return (
    <>
      {/* Persistent Bottom-Right Launcher Below the Pink Shield Button */}
      {!isOpen && (
        <div className="fixed bottom-6 right-6 z-[95] flex items-center gap-1.5">
          <div className="flex items-center rounded-full bg-[#0B1218] border border-[#8DB8CC]/45 shadow-[0_12px_35px_rgba(0,0,0,0.75)] overflow-hidden">
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              className="flex items-center gap-2 pl-3.5 pr-3 py-2.5 text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
              title="Open Algo Assistant — Website Guide, Credit Coach & General AI"
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#8DB8CC] to-[#E8F0F4] text-[#050709] flex items-center justify-center shrink-0">
                <Bot size={14} />
              </div>
              <span className="text-xs font-bold tracking-tight">Algo Assistant</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismissFloating();
              }}
              aria-label="Remove Algo Assistant button"
              title="Hide Algo Assistant (re-enable anytime under Blueprint -> Algo Assistant)"
              className="px-2.5 py-2.5 border-l border-[#26313A] text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Expanded Floating Drawer */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-[115] w-[370px] sm:w-[410px] max-w-[calc(100vw-1.5rem)] h-[540px] max-h-[calc(100vh-6rem)] rounded-2xl bg-[#0A0E12] border border-[#26313A] shadow-[0_24px_70px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-3.5 py-3 bg-[#070B0F] border-b border-[#26313A] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#8DB8CC] to-[#E8F0F4] text-[#050709] flex items-center justify-center shrink-0">
                <Bot size={15} />
              </div>
              <div className="min-w-0 text-left">
                <div className="text-xs font-bold text-white truncate">Algo Assistant</div>
                <div className="text-[10px] font-mono text-[#8DB8CC] truncate">
                  {currentToolMeta ? `On: ${currentToolMeta.name}` : `Page: ${screenId}`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 cursor-pointer transition-colors ${
                  showHistory
                    ? 'bg-[#8DB8CC] text-[#050709] border-transparent'
                    : 'bg-[#10161B] text-slate-300 border-[#26313A] hover:text-white'
                }`}
                title="Saved Chat History (Continue anytime)"
              >
                <History size={13} />
                <span className="text-[10px] font-mono tabular-nums">{threads.length}</span>
              </button>
              <button
                type="button"
                onClick={handleNewChat}
                className="p-1.5 rounded-lg bg-[#10161B] hover:bg-white/10 border border-[#26313A] text-slate-300 hover:text-white cursor-pointer"
                title="New Chat"
              >
                <MessageSquarePlus size={13} />
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('algo-assistant');
                  setIsOpen(false);
                }}
                className="p-1.5 rounded-lg bg-[#10161B] hover:bg-white/10 border border-[#26313A] text-slate-300 hover:text-white cursor-pointer"
                title="Open Full Algo Assistant Workspace"
              >
                <Maximize2 size={13} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onDismissFloating();
                }}
                className="p-1.5 rounded-lg bg-[#10161B] hover:bg-red-500/15 border border-[#26313A] text-slate-400 hover:text-red-400 cursor-pointer"
                title="Remove floating assistant"
              >
                <X size={13} />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg bg-[#10161B] hover:bg-white/10 border border-[#26313A] text-slate-400 hover:text-white cursor-pointer"
                title="Minimize"
              >
                <Minus size={13} />
              </button>
            </div>
          </div>

          {/* Body: Either Saved History Picker or Active Chat */}
          {showHistory ? (
            <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
              <div className="flex items-center justify-between pb-1">
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="text-xs text-[#8DB8CC] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                  <span>Back to Chat</span>
                </button>
                <span className="text-[10px] font-mono uppercase text-slate-500">
                  Resume Any Conversation
                </span>
              </div>

              {threads.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No saved conversations yet. Start chatting below and your history will stay saved across every page.
                </div>
              ) : (
                threads.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => {
                      setActiveThreadId(t.id);
                      setStoredActiveThreadId(t.id);
                      setMode(t.mode || 'auto');
                      setShowHistory(false);
                    }}
                    className={`p-3 rounded-xl border cursor-pointer transition-colors flex items-center justify-between gap-2 text-left ${
                      t.id === activeThreadId
                        ? 'bg-[#101A22] border-[#8DB8CC]/60 text-white'
                        : 'bg-[#050709] border-[#26313A] hover:border-white/25 text-slate-300'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">{t.title}</div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5 tabular-nums">
                        {t.messages.length} msgs · {t.lastPageContext || 'home'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteThread(t.id, e)}
                      className="p-1.5 rounded-lg hover:bg-red-500/15 text-slate-500 hover:text-red-400 cursor-pointer shrink-0"
                      title="Delete chat"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 custom-scrollbar">
              {/* Contextual Quick Help */}
              {(!activeThread || activeThread.messages.length === 0) && (
                <div className="space-y-2.5 text-left">
                  <div className="p-3 rounded-xl bg-[#0D1319] border border-[#26313A] space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8DB8CC]">
                      <Sparkles size={12} />
                      <span>Zero-Waste Assistant Ready</span>
                    </div>
                    <p className="text-[11.5px] text-slate-300 leading-relaxed">
                      Ask me how any feature works, which option uses fewer credits, or ask any general coding, writing, or ideation question. Chats save automatically.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleSend(
                          currentToolMeta
                            ? `Explain every feature and button inside ${currentToolMeta.name} and how I can avoid wasting credits.`
                            : `Explain what I can do on this page (${screenId}) and how to use credits wisely.`
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#10161B] hover:bg-[#17212A] border border-[#26313A] text-[11px] text-slate-200 cursor-pointer text-left"
                    >
                      Explain this page
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSend('Which tool should I pick for my goal so I do not waste credits?')
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#10161B] hover:bg-[#17212A] border border-[#26313A] text-[11px] text-slate-200 cursor-pointer text-left"
                    >
                      Help choose best tool
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSend('How do Blueprint CAD Studio and Cinema Studio Auto Smart Router work?')
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#10161B] hover:bg-[#17212A] border border-[#26313A] text-[11px] text-slate-200 cursor-pointer text-left"
                    >
                      Blueprint &amp; Cinema guide
                    </button>
                  </div>
                </div>
              )}

              {activeThread?.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl px-3 py-2.5 ${
                      msg.role === 'user'
                        ? 'bg-[#172634] border border-[#8DB8CC]/30 text-white'
                        : 'bg-[#0D1319] border border-[#26313A] text-slate-200'
                    }`}
                  >
                    {msg.role === 'assistant' ? (
                      <AlgoAssistantMessageContent
                        message={msg}
                        onNavigate={onNavigate}
                      />
                    ) : (
                      <p className="text-xs whitespace-pre-wrap leading-relaxed text-left">
                        {msg.content}
                      </p>
                    )}
                  </div>
                </div>
              ))}

              {isSending && (
                <div className="flex items-center gap-2 text-[11px] text-slate-400 px-1">
                  <Loader2 size={13} className="animate-spin text-[#8DB8CC]" />
                  <span>Thinking…</span>
                </div>
              )}

              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-red-950/40 border border-red-500/40 text-[11px] text-red-300">
                  {errorMsg}
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}

          {/* Footer Composer */}
          {!showHistory && (
            <div className="p-2.5 border-t border-[#26313A] bg-[#070B0F] space-y-1.5">
              <div className="flex items-center justify-between px-1 text-[10px] font-mono text-slate-500">
                <span>Model: Flash-Lite · Free Chat</span>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as AssistantMode)}
                  className="bg-[#10161B] border border-[#26313A] rounded px-1.5 py-0.5 text-[10px] text-slate-300 focus:outline-none"
                >
                  <option value="auto">Auto Guide + AI</option>
                  <option value="site-guide">Website Expert</option>
                  <option value="prompt-craft">Prompt Builder</option>
                  <option value="general">General AI</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5 bg-[#050709] border border-[#26313A] focus-within:border-[#8DB8CC]/60 rounded-xl p-1.5">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Ask about any feature or anything else…"
                  className="flex-1 bg-transparent px-2 py-1 text-xs text-white placeholder-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={!input.trim() || isSending}
                  className="p-2 rounded-lg bg-[#8DB8CC] hover:bg-[#A6CCE0] disabled:opacity-40 text-[#050709] cursor-pointer transition-colors shrink-0"
                >
                  <Send size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
