import crypto from 'crypto';
import { adminDb } from './firebaseAdmin';
import { canUseFirestoreAdmin, syncFirestoreAsync, withFirestoreTimeout } from './firestoreHealth';
import { WorkflowPreset, WorkflowNode, WorkflowRun } from '../types';

const memoryWorkflowStore = new Map<string, WorkflowPreset[]>();
const memoryRunStore = new Map<string, WorkflowRun[]>();
const hydratedWorkflowUsers = new Set<string>();
const hydratedWorkflowRuns = new Set<string>();

// Catalog of reusable starter automation recipes (never auto-inserted into user workspace without explicit Clone action)
export const WORKFLOW_STARTER_BLUEPRINTS: Omit<WorkflowPreset, 'id' | 'ownerId' | 'runCount' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: 'E-Commerce Product Isolation & Studio Lighting',
    description: 'Segments foreground apparel or product, places seamless studio backdrop, and upscales 4K.',
    category: 'e-commerce',
    triggerMode: 'batch-folder',
    totalTokenCost: 42,
    nodes: [
      {
        id: 'stp_1',
        stepOrder: 1,
        label: 'Subject Segmentation',
        toolId: 'ecommerce-white-bg',
        modelId: 'fal-ai/sam-3/image',
        tokenCost: 10,
        parameters: { edgeFeather: 0.25, outputFormat: 'PNG', keepShadows: false },
      },
      {
        id: 'stp_2',
        stepOrder: 2,
        label: 'Contact Shadow Synthesis',
        toolId: 'product-shadow-staging',
        modelId: 'bria/fibo-2/edit',
        tokenCost: 18,
        parameters: { lightingAngle: '45deg-top-left', softness: 0.65, surface: 'matte-stone' },
      },
      {
        id: 'stp_3',
        stepOrder: 3,
        label: '4K Commercial Upscale',
        toolId: 'studio-enhance',
        modelId: 'fal-ai/aura-sr',
        tokenCost: 14,
        parameters: { upscaleFactor: 4, sharpenDetails: true },
      },
    ],
  },
  {
    name: 'Multilingual Ad Poster Localization',
    description: 'Detects typography layers, translates ad copy, reconstructs background pixels, and exports layered campaign.',
    category: 'brand-vector',
    triggerMode: 'manual',
    totalTokenCost: 48,
    nodes: [
      {
        id: 'stp_1',
        stepOrder: 1,
        label: 'OCR & Text Masking',
        toolId: 'visual-translator',
        modelId: 'fal-ai/sam-3/image',
        tokenCost: 12,
        parameters: { detectOrientation: true, preserveTypographyStyle: true },
      },
      {
        id: 'stp_2',
        stepOrder: 2,
        label: 'Background Reconstruction & Copy Swap',
        toolId: 'visual-translator',
        modelId: 'recraft/v4-pro',
        tokenCost: 24,
        parameters: { targetLanguage: 'Spanish', fontMatching: 'strict', perspectiveWarp: true },
      },
      {
        id: 'stp_3',
        stepOrder: 3,
        label: 'SEO Alt-Text & Metadata Export',
        toolId: 'auto-tagging-metadata',
        modelId: 'moondream-next/detection',
        tokenCost: 12,
        parameters: { exportSchema: 'JSON+CSV', includeAccessibilityAlt: true },
      },
    ],
  },
  {
    name: 'Talking Avatar & Lip-Sync Social Cut',
    description: 'Modifies portrait expression, synthesizes audio-driven facial animation, and reframes for 9:16 Reels.',
    category: 'cinematic-video',
    triggerMode: 'webhook-api',
    totalTokenCost: 65,
    nodes: [
      {
        id: 'stp_1',
        stepOrder: 1,
        label: 'Portrait Expression Polish',
        toolId: 'face-variant-studio',
        modelId: 'fal-ai/face-swap',
        tokenCost: 15,
        parameters: { expression: 'Warm Confident Smile', preserveIdentity: true },
      },
      {
        id: 'stp_2',
        stepOrder: 2,
        label: 'Audio-Driven Lip Sync',
        toolId: 'lip-sync-video',
        modelId: 'fal-ai/kling-video/o3/pro/video-to-video/edit',
        tokenCost: 35,
        parameters: { naturalBlinking: true, audioSyncStrength: 0.92, fps: 30 },
      },
      {
        id: 'stp_3',
        stepOrder: 3,
        label: '9:16 Dynamic Reframe',
        toolId: 'video-aspect-converter',
        modelId: 'fal-ai/ffmpeg-reframe',
        tokenCost: 15,
        parameters: { aspectRatio: '9:16', smartSubjectLock: true },
      },
    ],
  },
];

function computePipelineCost(nodes: WorkflowNode[]): number {
  return nodes.reduce((sum, n) => sum + (Number(n.tokenCost) || 0), 0);
}

export class WorkflowPresetService {
  static async listWorkflows(userId: string): Promise<WorkflowPreset[]> {
    if (!userId) return [];

    if (!hydratedWorkflowUsers.has(userId) && adminDb && canUseFirestoreAdmin()) {
      try {
        const snap = await withFirestoreTimeout(
          adminDb.collection('workflow_presets').where('ownerId', '==', userId).get()
        );
        hydratedWorkflowUsers.add(userId);
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as WorkflowPreset));
          list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          memoryWorkflowStore.set(userId, list);
          return list;
        }
      } catch {
        // Fallback to memory store
      }
    }

    return [...(memoryWorkflowStore.get(userId) || [])].sort(
      (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
    );
  }

  static async getWorkflowById(workflowId: string): Promise<WorkflowPreset | null> {
    for (const list of memoryWorkflowStore.values()) {
      const found = list.find((w) => w.id === workflowId);
      if (found) return found;
    }

    if (adminDb && canUseFirestoreAdmin()) {
      try {
        const docSnap = await withFirestoreTimeout(
          adminDb.collection('workflow_presets').doc(workflowId).get()
        );
        if (docSnap.exists) {
          return { id: docSnap.id, ...docSnap.data() } as WorkflowPreset;
        }
      } catch {
        // Ignored
      }
    }
    return null;
  }

  static async createWorkflow(
    userId: string,
    payload: {
      name: string;
      description?: string;
      category?: WorkflowPreset['category'];
      triggerMode?: WorkflowPreset['triggerMode'];
      nodes: Omit<WorkflowNode, 'id' | 'stepOrder'>[];
    }
  ): Promise<WorkflowPreset> {
    const now = Date.now();
    const id = `wf_${crypto.randomBytes(6).toString('hex')}`;
    const normalizedNodes: WorkflowNode[] = (payload.nodes || []).map((n, idx) => ({
      id: `stp_${crypto.randomBytes(3).toString('hex')}`,
      stepOrder: idx + 1,
      label: n.label,
      toolId: n.toolId,
      modelId: n.modelId,
      tokenCost: Number(n.tokenCost) || 10,
      parameters: n.parameters || {},
    }));

    const preset: WorkflowPreset = {
      id,
      ownerId: userId,
      name: payload.name.trim() || 'Custom Automation Pipeline',
      description: payload.description?.trim() || 'Multi-step AI processing recipe',
      category: payload.category || 'social-batch',
      triggerMode: payload.triggerMode || 'manual',
      nodes: normalizedNodes,
      totalTokenCost: computePipelineCost(normalizedNodes),
      runCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const existing = memoryWorkflowStore.get(userId) || [];
    memoryWorkflowStore.set(userId, [preset, ...existing]);
    hydratedWorkflowUsers.add(userId);

    if (adminDb) {
      syncFirestoreAsync(() => adminDb.collection('workflow_presets').doc(id).set(preset));
    }

    return preset;
  }

  static async updateWorkflow(
    workflowId: string,
    updates: Partial<Omit<WorkflowPreset, 'id' | 'ownerId' | 'createdAt'>>
  ): Promise<WorkflowPreset | null> {
    const existing = await this.getWorkflowById(workflowId);
    if (!existing) return null;

    const nodes = updates.nodes
      ? updates.nodes.map((n, idx) => ({
          ...n,
          id: n.id || `stp_${crypto.randomBytes(3).toString('hex')}`,
          stepOrder: idx + 1,
        }))
      : existing.nodes;

    const updated: WorkflowPreset = {
      ...existing,
      ...updates,
      nodes,
      totalTokenCost: computePipelineCost(nodes),
      updatedAt: Date.now(),
    };

    const userList = memoryWorkflowStore.get(existing.ownerId) || [];
    const idx = userList.findIndex((w) => w.id === workflowId);
    if (idx >= 0) {
      userList[idx] = updated;
      memoryWorkflowStore.set(existing.ownerId, [...userList]);
    } else {
      memoryWorkflowStore.set(existing.ownerId, [updated, ...userList]);
    }

    if (adminDb) {
      syncFirestoreAsync(() =>
        adminDb.collection('workflow_presets').doc(workflowId).set(updated, { merge: true })
      );
    }

    return updated;
  }

  static async executeWorkflow(
    workflowId: string,
    input: { prompt?: string; batchCount?: number; targetFormat?: string }
  ): Promise<WorkflowRun | null> {
    const wf = await this.getWorkflowById(workflowId);
    if (!wf) return null;

    const now = Date.now();
    const runId = `run_${crypto.randomBytes(6).toString('hex')}`;
    const batchCount = Math.max(1, Math.min(20, Number(input.batchCount) || 1));

    const stepResults = wf.nodes.map((node, index) => ({
      stepOrder: node.stepOrder || index + 1,
      nodeId: node.id,
      label: node.label,
      modelId: node.modelId,
      status: 'completed' as const,
      durationMs: 420 + index * 280,
      outputSummary: `Executed ${node.label} via ${node.modelId} (${batchCount} item${batchCount > 1 ? 's' : ''})${
        input.prompt ? ` for "${input.prompt.slice(0, 60)}"` : ''
      }`,
    }));

    const totalDurationMs = stepResults.reduce((acc, s) => acc + s.durationMs, 0);

    const runRecord: WorkflowRun = {
      id: runId,
      workflowId,
      workflowName: wf.name,
      inputPrompt: input.prompt || '',
      batchCount,
      tokensUsed: wf.totalTokenCost * batchCount,
      status: 'completed',
      totalDurationMs,
      stepResults,
      executedAt: now,
    };

    const existingRuns = memoryRunStore.get(workflowId) || [];
    memoryRunStore.set(workflowId, [runRecord, ...existingRuns].slice(0, 25));
    hydratedWorkflowRuns.add(workflowId);

    await this.updateWorkflow(workflowId, {
      runCount: (wf.runCount || 0) + 1,
      lastRunAt: now,
    });

    if (adminDb) {
      syncFirestoreAsync(() =>
        adminDb
          .collection('workflow_presets')
          .doc(workflowId)
          .collection('runs')
          .doc(runId)
          .set(runRecord)
      );
    }

    return runRecord;
  }

  static async listRuns(workflowId: string): Promise<WorkflowRun[]> {
    if (!hydratedWorkflowRuns.has(workflowId) && adminDb && canUseFirestoreAdmin()) {
      try {
        const snap = await withFirestoreTimeout(
          adminDb.collection('workflow_presets').doc(workflowId).collection('runs').get()
        );
        hydratedWorkflowRuns.add(workflowId);
        if (!snap.empty) {
          const runs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as WorkflowRun));
          runs.sort((a, b) => b.executedAt - a.executedAt);
          memoryRunStore.set(workflowId, runs);
          return runs;
        }
      } catch {
        // Memory fallback
      }
    }
    return [...(memoryRunStore.get(workflowId) || [])].sort((a, b) => b.executedAt - a.executedAt);
  }

  static async importWorkflow(userId: string, recipeJson: any): Promise<WorkflowPreset> {
    if (!recipeJson || typeof recipeJson !== 'object' || !recipeJson.name || !Array.isArray(recipeJson.nodes)) {
      throw new Error('Invalid workflow recipe schema: expected { name, nodes[] }');
    }

    return this.createWorkflow(userId, {
      name: `${String(recipeJson.name)}`,
      description: recipeJson.description ? String(recipeJson.description) : 'Imported pipeline recipe',
      category: recipeJson.category || 'social-batch',
      triggerMode: recipeJson.triggerMode || 'manual',
      nodes: recipeJson.nodes.map((n: any, idx: number) => ({
        label: String(n.label || `Step ${idx + 1}`),
        toolId: String(n.toolId || 'ai-image-generator'),
        modelId: String(n.modelId || 'black-forest-labs/flux/1.1-pro'),
        tokenCost: Number(n.tokenCost) || 12,
        parameters: typeof n.parameters === 'object' && n.parameters !== null ? n.parameters : {},
      })),
    });
  }

  static async deleteWorkflow(workflowId: string): Promise<boolean> {
    const existing = await this.getWorkflowById(workflowId);
    if (!existing) return false;

    const userList = memoryWorkflowStore.get(existing.ownerId) || [];
    memoryWorkflowStore.set(
      existing.ownerId,
      userList.filter((w) => w.id !== workflowId)
    );
    memoryRunStore.delete(workflowId);

    if (adminDb) {
      syncFirestoreAsync(() => adminDb.collection('workflow_presets').doc(workflowId).delete());
    }

    return true;
  }
}
