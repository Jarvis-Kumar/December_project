import { authFetch } from '../utils/auth';
import { auth } from './firebase';

export type AssistantMode = 'auto' | 'site-guide' | 'prompt-craft' | 'general';

export interface AssistantRecommendedTool {
  id: string;
  name: string;
  creditCostLabel: string;
  reason: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  modelUsed?: string;
  recommendedTools?: AssistantRecommendedTool[];
  readyPrompt?: string;
  targetToolId?: string;
}

export interface AssistantThread {
  id: string;
  userId: string;
  title: string;
  mode: AssistantMode;
  lastPageContext?: string;
  messages: AssistantMessage[];
  createdAt: number;
  updatedAt: number;
}

const STORAGE_THREADS_KEY = 'algoedit_assistant_threads_v1';
const STORAGE_ACTIVE_ID_KEY = 'algoedit_assistant_active_thread_v1';
const STORAGE_GUEST_UID_KEY = 'algoedit_assistant_guest_uid_v1';
const STORAGE_FLOATING_VISIBLE_KEY = 'algoedit_floating_assistant_visible_v1';

export const ASSISTANT_SYNC_EVENT = 'algo-assistant-sync-event';

export function emitAssistantSync(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ASSISTANT_SYNC_EVENT));
  }
}

export function getAssistantUserId(signedInUid?: string): string {
  if (signedInUid) return signedInUid;
  if (typeof window === 'undefined') return 'guest-default';
  try {
    let guestId = localStorage.getItem(STORAGE_GUEST_UID_KEY);
    if (!guestId) {
      guestId = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(STORAGE_GUEST_UID_KEY, guestId);
    }
    return guestId;
  } catch {
    return 'guest-default';
  }
}

export function getFloatingAssistantVisibility(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(STORAGE_FLOATING_VISIBLE_KEY);
    if (raw === null) return true; // travels across pages by default until dismissed
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setFloatingAssistantVisibility(visible: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_FLOATING_VISIBLE_KEY, visible ? 'true' : 'false');
    emitAssistantSync();
  } catch {}
}

export function loadLocalThreads(): AssistantThread[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_THREADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      : [];
  } catch {
    return [];
  }
}

export function saveLocalThreads(threads: AssistantThread[]): void {
  if (typeof window === 'undefined') return;
  try {
    const sorted = [...threads].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 50);
    localStorage.setItem(STORAGE_THREADS_KEY, JSON.stringify(sorted));
  } catch {}
}

export function getStoredActiveThreadId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(STORAGE_ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function setStoredActiveThreadId(threadId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (threadId) {
      localStorage.setItem(STORAGE_ACTIVE_ID_KEY, threadId);
    } else {
      localStorage.removeItem(STORAGE_ACTIVE_ID_KEY);
    }
    emitAssistantSync();
  } catch {}
}

export async function fetchSyncedThreads(userId: string): Promise<AssistantThread[]> {
  const local = loadLocalThreads();
  if (!auth.currentUser || userId.startsWith('guest')) {
    return local;
  }
  try {
    const res = await authFetch(`/api/assistant/threads?userId=${encodeURIComponent(userId)}`);
    if (!res.ok) return local;
    const data = await res.json();
    const remote: AssistantThread[] = Array.isArray(data?.threads) ? data.threads : [];

    // Merge remote & local keeping newest updatedAt per thread ID
    const byId = new Map<string, AssistantThread>();
    for (const t of [...local, ...remote]) {
      if (!t?.id) continue;
      const existing = byId.get(t.id);
      if (!existing || (t.updatedAt || 0) >= (existing.updatedAt || 0)) {
        byId.set(t.id, t);
      }
    }
    const merged = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    saveLocalThreads(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function sendAssistantMessage(params: {
  userId: string;
  threadId?: string | null;
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  currentPage?: string;
  activeStudioPage?: string;
  mode: AssistantMode;
  userCredits?: number;
}): Promise<{
  thread: AssistantThread;
  reply: string;
  modelUsed: string;
  recommendedTools: AssistantRecommendedTool[];
  readyPrompt?: string;
  targetToolId?: string;
}> {
  const res = await authFetch('/api/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: params.userId,
      threadId: params.threadId || undefined,
      message: params.message,
      history: params.history,
      currentPage: params.currentPage,
      activeStudioPage: params.activeStudioPage,
      mode: params.mode,
      userCredits: params.userCredits,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data?.thread) {
    throw new Error(data?.error || 'Unable to reach Algo Assistant.');
  }

  const savedThread: AssistantThread = data.thread;
  const current = loadLocalThreads();
  const next = [savedThread, ...current.filter((t) => t.id !== savedThread.id)];
  saveLocalThreads(next);
  setStoredActiveThreadId(savedThread.id);
  emitAssistantSync();

  return {
    thread: savedThread,
    reply: data.reply,
    modelUsed: data.modelUsed,
    recommendedTools: data.recommendedTools || [],
    readyPrompt: data.readyPrompt,
    targetToolId: data.targetToolId,
  };
}

export async function persistThreadMeta(userId: string, thread: AssistantThread): Promise<AssistantThread> {
  const updated = { ...thread, updatedAt: Date.now() };
  const current = loadLocalThreads();
  saveLocalThreads([updated, ...current.filter((t) => t.id !== updated.id)]);
  emitAssistantSync();

  if (!auth.currentUser || userId.startsWith('guest')) {
    return updated;
  }

  try {
    await authFetch('/api/assistant/threads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, thread: updated }),
    });
  } catch {}
  return updated;
}

export async function removeThreadById(userId: string, threadId: string): Promise<AssistantThread[]> {
  const remaining = loadLocalThreads().filter((t) => t.id !== threadId);
  saveLocalThreads(remaining);
  if (getStoredActiveThreadId() === threadId) {
    setStoredActiveThreadId(remaining[0]?.id || null);
  }
  emitAssistantSync();

  if (!auth.currentUser || userId.startsWith('guest')) {
    return remaining;
  }

  try {
    await authFetch(`/api/assistant/threads/${encodeURIComponent(threadId)}?userId=${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
  } catch {}
  return remaining;
}
