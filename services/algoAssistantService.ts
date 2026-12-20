import { GoogleGenAI } from '@google/genai';
import { config } from './config';
import { adminDb } from './firebaseAdmin';
import { canUseFirestoreAdmin, markFirestoreAdminError, syncFirestoreAsync, withFirestoreTimeout } from './firestoreHealth';
import {
  ALGOEDIT_TOOL_CATALOG,
  buildCompactPlatformKnowledgePrompt,
  findRelevantTools,
} from './algoAssistantKnowledge';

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

const THREADS_COLLECTION = 'assistant_threads';
const localThreadCache = new Map<string, AssistantThread[]>();

// Minimum-cost, high-output model routing using live Gemini 3.5 Flash Lite
const MODEL_FAST_CHEAP = 'gemini-3.5-flash-lite';
const MODEL_SMART_ESCALATION = 'gemini-3.5-flash-lite';
const MODEL_COMPAT_FALLBACK = 'gemini-3.5-flash-lite';

function shouldEscalateToSmartModel(message: string, mode: AssistantMode): boolean {
  const lower = (message || '').toLowerCase();
  if (message.length > 900) return true;
  if (mode === 'general' && /(write code|debug|algorithm|architecture|sql|react component|typescript|refactor|proof|derive|compare in detail)/i.test(lower)) {
    return true;
  }
  return false;
}

function buildThreadTitle(firstMessage: string): string {
  const cleaned = (firstMessage || 'New Assistant Chat')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'New Assistant Chat';
  return cleaned.length > 46 ? `${cleaned.slice(0, 46)}…` : cleaned;
}

function normalizeMessages(messages: any[]): AssistantMessage[] {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter((m) => m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant'))
    .slice(-80)
    .map((m, idx) => ({
      id: String(m.id || `msg_${Date.now()}_${idx}`),
      role: m.role,
      content: String(m.content),
      createdAt: Number(m.createdAt || Date.now()),
      ...(m.modelUsed ? { modelUsed: String(m.modelUsed) } : {}),
      ...(Array.isArray(m.recommendedTools) ? { recommendedTools: m.recommendedTools.slice(0, 3) } : {}),
      ...(m.readyPrompt ? { readyPrompt: String(m.readyPrompt) } : {}),
      ...(m.targetToolId ? { targetToolId: String(m.targetToolId) } : {}),
    }));
}

function buildDeterministicSiteResponse(params: {
  message: string;
  currentPage?: string;
  activeStudioPage?: string;
  mode: AssistantMode;
}): {
  reply: string;
  recommendedTools: AssistantRecommendedTool[];
  readyPrompt?: string;
  targetToolId?: string;
} {
  const contextId = params.activeStudioPage || params.currentPage || '';
  const matched = findRelevantTools(params.message, contextId);
  const top = matched[0] || ALGOEDIT_TOOL_CATALOG[0];

  const isPromptRequest =
    params.mode === 'prompt-craft' ||
    /(prompt|write a prompt|generate prompt|craft a|idea for|script for)/i.test(params.message);

  const readyPrompt = isPromptRequest
    ? `Cinematic high-detail visual: ${params.message.trim()}. Crisp lighting, coherent subject framing, photorealistic texture, balanced color grading.`
    : undefined;

  const lines: string[] = [
    `Here is the best match on **AlgoEdit** for your request:`,
    ``,
    `### ${top.name} (${top.creditCostLabel})`,
    `- **Where to find it:** ${top.locationInSite}`,
    `- **What it does:** ${top.summary}`,
    ``,
    `**Controls inside this feature:**`,
    ...top.controlsInside.map((c) => `- ${c}`),
    ``,
    `**How to save credits:** ${top.creditSavingTip}`,
  ];

  if (matched.length > 1) {
    lines.push('', '**Other helpful tools:**');
    for (const alt of matched.slice(1)) {
      lines.push(`- **${alt.name}** (${alt.creditCostLabel}): ${alt.summary}`);
    }
  }

  return {
    reply: lines.join('\n'),
    recommendedTools: matched.map((t) => ({
      id: String(t.id),
      name: t.name,
      creditCostLabel: t.creditCostLabel,
      reason: t.summary.slice(0, 120),
    })),
    ...(readyPrompt ? { readyPrompt, targetToolId: String(top.id) } : {}),
  };
}

export class AlgoAssistantService {
  static async listThreads(userId: string): Promise<AssistantThread[]> {
    const uid = String(userId || 'guest-default').trim();
    const cached = localThreadCache.get(uid);
    if (cached && cached.length > 0) return cached;

    if (!canUseFirestoreAdmin()) {
      return cached || [];
    }

    try {
      const snap = await withFirestoreTimeout(
        adminDb.collection(THREADS_COLLECTION).where('userId', '==', uid).get(),
        1800
      );
      const threads = snap.docs
        .map((d) => d.data() as AssistantThread)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      localThreadCache.set(uid, threads);
      return threads;
    } catch (err) {
      markFirestoreAdminError(err);
      return localThreadCache.get(uid) || [];
    }
  }

  static async saveThread(userId: string, threadInput: Partial<AssistantThread>): Promise<AssistantThread> {
    const uid = String(userId || 'guest-default').trim();
    const now = Date.now();
    const id = String(threadInput.id || `chat_${now}_${Math.random().toString(36).slice(2, 7)}`);
    const messages = normalizeMessages(threadInput.messages || []);
    const firstUserMsg = messages.find((m) => m.role === 'user')?.content || '';

    const existingList = await this.listThreads(uid);
    const existing = existingList.find((t) => t.id === id);

    const record: AssistantThread = {
      id,
      userId: uid,
      title: String(threadInput.title || existing?.title || buildThreadTitle(firstUserMsg)).slice(0, 80),
      mode: (threadInput.mode as AssistantMode) || existing?.mode || 'auto',
      lastPageContext: String(threadInput.lastPageContext || existing?.lastPageContext || 'home'),
      messages,
      createdAt: Number(threadInput.createdAt || existing?.createdAt || now),
      updatedAt: now,
    };

    const next = [record, ...existingList.filter((t) => t.id !== id)].slice(0, 50);
    localThreadCache.set(uid, next);
    syncFirestoreAsync(() => adminDb.collection(THREADS_COLLECTION).doc(id).set(record));
    return record;
  }

  static async deleteThread(userId: string, threadId: string): Promise<boolean> {
    const uid = String(userId || 'guest-default').trim();
    const existingList = localThreadCache.get(uid) || [];
    localThreadCache.set(
      uid,
      existingList.filter((t) => t.id !== threadId)
    );
    syncFirestoreAsync(() => adminDb.collection(THREADS_COLLECTION).doc(threadId).delete());
    return true;
  }

  static async chat(params: {
    userId: string;
    threadId?: string;
    message: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    currentPage?: string;
    activeStudioPage?: string;
    mode?: AssistantMode;
    userCredits?: number;
  }): Promise<{
    reply: string;
    modelUsed: string;
    recommendedTools: AssistantRecommendedTool[];
    readyPrompt?: string;
    targetToolId?: string;
    thread: AssistantThread;
  }> {
    const uid = String(params.userId || 'guest-default').trim();
    const mode: AssistantMode = params.mode || 'auto';
    const userMessageText = String(params.message || '').trim();
    const screenContext = params.activeStudioPage || params.currentPage || 'home';

    const platformKnowledge = buildCompactPlatformKnowledgePrompt(userMessageText, screenContext);
    const heuristicMatches = findRelevantTools(userMessageText, screenContext);

    const systemInstruction = `You are **Algo Assistant**, the built-in AI Expert Guide, Credit Optimizer, Prompt Architect, and General-Purpose Assistant for AlgoEdit AI Studio.

YOUR DUAL MISSION:
1. **AlgoEdit Website Mastery & Credit Optimization**:
   - You know EVERY feature, button, tab, control, credit cost, and workflow inside AlgoEdit.
   - When a user asks how something works, what tool to pick, or how to accomplish a creative/engineering task on this site, explain step-by-step including exact tab/control names inside the feature and how to avoid wasting credits (e.g., 480p Draft vs 4K Master, Auto Smart Router, choosing the cheapest exact tool instead of expensive multi-scene packs).
   - When the user is viewing a specific screen (Current screen ID: "${screenContext}"), proactively tailor your guidance to what's on their screen when relevant.
   - Users balance: ${typeof params.userCredits === 'number' ? `${params.userCredits} Credits` : 'Exploring'}.

2. **General Knowledge, Writing, Coding & Brainstorming**:
   - You are also a full general-purpose AI assistant (coding, math, copywriting, strategy, research, summarization, prompt crafting) so users never have to leave the site for external AI tools.
   - Be clear, concise, practical, and zero-fluff. Use clean bullet points and bold headings when helpful.

${platformKnowledge}

RESPONSE FORMAT:
Respond ONLY with valid JSON matching this schema (no markdown fences):
{
  "reply": "Your clear, helpful markdown-formatted response string",
  "recommendedToolIds": ["up to 2-3 exact AlgoEdit tool IDs from the directory ONLY if relevant to the user's request, else []"],
  "readyPrompt": "Optional ready-to-paste creative prompt tailored for an AlgoEdit studio tool if the user asked for a prompt or creative idea, else null",
  "targetToolId": "The single best AlgoEdit tool ID to launch readyPrompt in (e.g. cinema-director, image-generator, video-generator, blueprint-studio), else null"
}`;

    const recentHistory = (Array.isArray(params.history) ? params.history : [])
      .slice(-14)
      .map((m) => ({
        role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: String(m.content || '').slice(0, 3000) }],
      }));

    const primaryModel = shouldEscalateToSmartModel(userMessageText, mode)
      ? MODEL_SMART_ESCALATION
      : MODEL_FAST_CHEAP;

    let reply = '';
    let modelUsed = primaryModel;
    let recommendedTools: AssistantRecommendedTool[] = [];
    let readyPrompt: string | undefined;
    let targetToolId: string | undefined;

    if (config.gemini.apiKey) {
      const candidateModels =
        primaryModel === MODEL_FAST_CHEAP
          ? [MODEL_FAST_CHEAP, MODEL_COMPAT_FALLBACK]
          : [MODEL_SMART_ESCALATION, MODEL_FAST_CHEAP, MODEL_COMPAT_FALLBACK];

      const ai = new GoogleGenAI({
        apiKey: config.gemini.apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      for (const candidate of candidateModels) {
        try {
          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`Assistant timeout on ${candidate}`)), 14000)
          );
          const genPromise = ai.models.generateContent({
            model: candidate,
            contents: [
              ...recentHistory,
              {
                role: 'user',
                parts: [{ text: userMessageText }],
              },
            ],
            config: {
              systemInstruction,
              temperature: mode === 'general' ? 0.55 : 0.35,
              maxOutputTokens: 1200,
              responseMimeType: 'application/json',
            },
          });

          const response = await Promise.race([genPromise, timeoutPromise]);
          const raw = (response?.text || '').trim();
          const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
          const parsed = JSON.parse(cleaned);

          if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
            reply = parsed.reply.trim();
            modelUsed = candidate;

            const recIds: string[] = Array.isArray(parsed.recommendedToolIds)
              ? parsed.recommendedToolIds.map((x: any) => String(x))
              : [];

            recommendedTools = recIds
              .map((id) => ALGOEDIT_TOOL_CATALOG.find((t) => String(t.id) === id))
              .filter((t): t is NonNullable<typeof t> => Boolean(t))
              .slice(0, 3)
              .map((t) => ({
                id: String(t.id),
                name: t.name,
                creditCostLabel: t.creditCostLabel,
                reason: t.creditSavingTip,
              }));

            if (typeof parsed.readyPrompt === 'string' && parsed.readyPrompt.trim()) {
              readyPrompt = parsed.readyPrompt.trim();
            }
            if (typeof parsed.targetToolId === 'string' && parsed.targetToolId.trim()) {
              targetToolId = parsed.targetToolId.trim();
            }
            break;
          }
        } catch (err: any) {
          console.warn(`[AlgoAssistant] Model ${candidate} fallback:`, err?.message || err);
        }
      }
    }

    // Resilient OpenRouter low-cost fallback if Gemini key isn't active or timed out
    if (!reply && config.openrouter.apiKey) {
      try {
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.openrouter.apiKey}`,
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash-lite',
            messages: [
              { role: 'system', content: systemInstruction },
              ...(Array.isArray(params.history) ? params.history.slice(-10) : []).map((m) => ({
                role: m.role === 'assistant' ? 'assistant' : 'user',
                content: m.content,
              })),
              { role: 'user', content: userMessageText },
            ],
            temperature: 0.4,
            max_tokens: 1000,
          }),
        });
        if (res.ok) {
          const data: any = await res.json();
          const raw = (data?.choices?.[0]?.message?.content || '').trim();
          const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
          try {
            const parsed = JSON.parse(cleaned);
            if (parsed?.reply) {
              reply = String(parsed.reply).trim();
              modelUsed = 'flash-lite-router';
              if (Array.isArray(parsed.recommendedToolIds)) {
                recommendedTools = parsed.recommendedToolIds
                  .map((id: string) => ALGOEDIT_TOOL_CATALOG.find((t) => String(t.id) === id))
                  .filter(Boolean)
                  .slice(0, 3)
                  .map((t: any) => ({
                    id: String(t.id),
                    name: t.name,
                    creditCostLabel: t.creditCostLabel,
                    reason: t.creditSavingTip,
                  }));
              }
              if (parsed.readyPrompt) readyPrompt = String(parsed.readyPrompt);
              if (parsed.targetToolId) targetToolId = String(parsed.targetToolId);
            }
          } catch {
            if (raw) {
              reply = raw;
              modelUsed = 'flash-lite-router';
            }
          }
        }
      } catch (err: any) {
        console.warn('[AlgoAssistant] OpenRouter fallback failed:', err?.message || err);
      }
    }

    // Final deterministic fallback so chat never errors out
    if (!reply) {
      const det = buildDeterministicSiteResponse({
        message: userMessageText,
        currentPage: params.currentPage,
        activeStudioPage: params.activeStudioPage,
        mode,
      });
      reply = det.reply;
      recommendedTools = det.recommendedTools;
      readyPrompt = det.readyPrompt;
      targetToolId = det.targetToolId;
      modelUsed = 'algoedit-guide-engine';
    }

    // Attach heuristic tool match ONLY if question clearly relates to AlgoEdit site features and model omitted them
    const looksSiteRelated =
      mode === 'site-guide' ||
      /(algoedit|tool|feature|blueprint|cinema|movie|credit|token|price|pricing|video|image|edit|upload|studio|export|pdf|fal|frame|where|how do i use)/i.test(
        userMessageText
      );
    if (recommendedTools.length === 0 && looksSiteRelated) {
      recommendedTools = heuristicMatches.slice(0, 2).map((t) => ({
        id: String(t.id),
        name: t.name,
        creditCostLabel: t.creditCostLabel,
        reason: t.creditSavingTip,
      }));
    }

    // Persist thread automatically in conversation history
    const now = Date.now();
    const existingThreads = await this.listThreads(uid);
    const existingThread = params.threadId
      ? existingThreads.find((t) => t.id === params.threadId)
      : undefined;

    const priorMessages = existingThread?.messages?.length
      ? existingThread.messages
      : normalizeMessages(
          (params.history || []).map((m, idx) => ({
            id: `hist_${now}_${idx}`,
            role: m.role,
            content: m.content,
            createdAt: now - (params.history!.length - idx) * 1000,
          }))
        );

    const newUserMsg: AssistantMessage = {
      id: `u_${now}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      content: userMessageText,
      createdAt: now,
    };

    const newAssistantMsg: AssistantMessage = {
      id: `a_${now + 1}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'assistant',
      content: reply,
      createdAt: now + 1,
      modelUsed,
      ...(recommendedTools.length > 0 ? { recommendedTools } : {}),
      ...(readyPrompt ? { readyPrompt } : {}),
      ...(targetToolId ? { targetToolId } : {}),
    };

    const savedThread = await this.saveThread(uid, {
      id: existingThread?.id || params.threadId,
      title: existingThread?.title || buildThreadTitle(userMessageText),
      mode,
      lastPageContext: screenContext,
      messages: [...priorMessages, newUserMsg, newAssistantMsg],
      createdAt: existingThread?.createdAt || now,
    });

    return {
      reply,
      modelUsed,
      recommendedTools,
      readyPrompt,
      targetToolId,
      thread: savedThread,
    };
  }
}
