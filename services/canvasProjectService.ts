import crypto from 'crypto';
import { adminDb } from './firebaseAdmin';
import { canUseFirestoreAdmin, syncFirestoreAsync, withFirestoreTimeout } from './firestoreHealth';
import { ProjectCanvas, CanvasLayer, CanvasRevision } from '../types';

// Resilient per-user memory fallback store + global index by canvasId
const memoryCanvasStore = new Map<string, ProjectCanvas[]>();
const memoryRevisionStore = new Map<string, CanvasRevision[]>();
const hydratedUsers = new Set<string>();
const hydratedRevisions = new Set<string>();

export const CANVAS_DIMENSION_PRESETS: Record<
  ProjectCanvas['aspectRatio'],
  { width: number; height: number; defaultDpi: number; label: string }
> = {
  '16:9': { width: 3840, height: 2160, defaultDpi: 72, label: '4K Widescreen Cinema' },
  '9:16': { width: 1080, height: 1920, defaultDpi: 72, label: 'Vertical Reel / Story' },
  '1:1': { width: 2048, height: 2048, defaultDpi: 150, label: 'Square Product Studio' },
  '4:5': { width: 1600, height: 2000, defaultDpi: 150, label: 'Editorial Portrait Feed' },
  '3:2': { width: 3000, height: 2000, defaultDpi: 300, label: 'Print & Campaign Poster' },
};

function createInitialLayers(canvasName: string, canvasType: ProjectCanvas['canvasType']): CanvasLayer[] {
  const baseLayer: CanvasLayer = {
    id: `lyr_${crypto.randomBytes(4).toString('hex')}`,
    name: `${canvasName} — Base Plane`,
    layerType: canvasType === 'storyboard' ? 'video' : 'image',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
    order: 0,
  };

  const guideLayer: CanvasLayer = {
    id: `lyr_${crypto.randomBytes(4).toString('hex')}`,
    name: canvasType === 'print-poster' ? 'Typography & Bleed Overlay' : 'Lighting & Color Grade',
    layerType: canvasType === 'print-poster' ? 'vector' : 'adjustment',
    visible: true,
    locked: false,
    opacity: 85,
    blendMode: canvasType === 'print-poster' ? 'normal' : 'overlay',
    order: 1,
  };

  return [baseLayer, guideLayer];
}

export class CanvasProjectService {
  static async listCanvases(userId: string): Promise<ProjectCanvas[]> {
    if (!userId) return [];

    if (!hydratedUsers.has(userId) && adminDb && canUseFirestoreAdmin()) {
      try {
        const snap = await withFirestoreTimeout(
          adminDb.collection('canvases').where('ownerId', '==', userId).get()
        );
        hydratedUsers.add(userId);
        if (!snap.empty) {
          const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ProjectCanvas));
          items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          memoryCanvasStore.set(userId, items);
          return items;
        }
      } catch {
        // Graceful fallback to memory store
      }
    }

    return [...(memoryCanvasStore.get(userId) || [])].sort(
      (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
    );
  }

  static async getCanvasById(canvasId: string): Promise<ProjectCanvas | null> {
    for (const list of memoryCanvasStore.values()) {
      const found = list.find((c) => c.id === canvasId);
      if (found) return found;
    }

    if (adminDb && canUseFirestoreAdmin()) {
      try {
        const docSnap = await withFirestoreTimeout(adminDb.collection('canvases').doc(canvasId).get());
        if (docSnap.exists) {
          return { id: docSnap.id, ...docSnap.data() } as ProjectCanvas;
        }
      } catch {
        // Ignored
      }
    }
    return null;
  }

  static async createCanvas(
    userId: string,
    payload: {
      name: string;
      canvasType?: ProjectCanvas['canvasType'];
      aspectRatio?: ProjectCanvas['aspectRatio'];
      colorProfile?: ProjectCanvas['colorProfile'];
      targetTool?: ProjectCanvas['targetTool'];
      width?: number;
      height?: number;
      dpi?: number;
      artboardNotes?: string;
    }
  ): Promise<ProjectCanvas> {
    const aspectRatio = payload.aspectRatio || '16:9';
    const preset = CANVAS_DIMENSION_PRESETS[aspectRatio] || CANVAS_DIMENSION_PRESETS['16:9'];
    const canvasType = payload.canvasType || 'social-frame';
    const now = Date.now();
    const id = `cnv_${crypto.randomBytes(6).toString('hex')}`;
    const layers = createInitialLayers(payload.name, canvasType);

    const canvas: ProjectCanvas = {
      id,
      ownerId: userId,
      name: payload.name.trim() || 'Untitled Artboard',
      canvasType,
      width: payload.width || preset.width,
      height: payload.height || preset.height,
      aspectRatio,
      colorProfile: payload.colorProfile || 'Display-P3',
      dpi: payload.dpi || preset.defaultDpi,
      status: 'active',
      layers,
      targetTool: payload.targetTool || 'unified-canvas',
      revisionsCount: 1,
      latestRevisionTag: 'v1.0',
      artboardNotes: payload.artboardNotes || '',
      createdAt: now,
      updatedAt: now,
    };

    const existing = memoryCanvasStore.get(userId) || [];
    memoryCanvasStore.set(userId, [canvas, ...existing]);
    hydratedUsers.add(userId);

    // Seed initial revision snapshot v1.0
    const initialRev: CanvasRevision = {
      id: `rev_${crypto.randomBytes(5).toString('hex')}`,
      canvasId: id,
      tag: 'v1.0',
      summary: 'Initial spatial artboard & layer stack initialized',
      layersSnapshot: JSON.parse(JSON.stringify(layers)),
      width: canvas.width,
      height: canvas.height,
      createdAt: now,
    };
    memoryRevisionStore.set(id, [initialRev]);
    hydratedRevisions.add(id);

    if (adminDb) {
      syncFirestoreAsync(async () => {
        await adminDb.collection('canvases').doc(id).set(canvas);
        await adminDb
          .collection('canvases')
          .doc(id)
          .collection('revisions')
          .doc(initialRev.id)
          .set(initialRev);
      });
    }

    return canvas;
  }

  static async updateCanvas(
    canvasId: string,
    updates: Partial<Omit<ProjectCanvas, 'id' | 'ownerId' | 'createdAt'>>
  ): Promise<ProjectCanvas | null> {
    const existing = await this.getCanvasById(canvasId);
    if (!existing) return null;

    const updated: ProjectCanvas = {
      ...existing,
      ...updates,
      updatedAt: Date.now(),
    };

    const userList = memoryCanvasStore.get(existing.ownerId) || [];
    const idx = userList.findIndex((c) => c.id === canvasId);
    if (idx >= 0) {
      userList[idx] = updated;
      memoryCanvasStore.set(existing.ownerId, [...userList]);
    } else {
      memoryCanvasStore.set(existing.ownerId, [updated, ...userList]);
    }

    if (adminDb) {
      syncFirestoreAsync(() => adminDb.collection('canvases').doc(canvasId).set(updated, { merge: true }));
    }

    return updated;
  }

  static async mutateLayers(
    canvasId: string,
    action:
      | { type: 'add'; name: string; layerType: CanvasLayer['layerType']; assetUrl?: string }
      | { type: 'toggle-visibility'; layerId: string }
      | { type: 'toggle-lock'; layerId: string }
      | { type: 'set-opacity'; layerId: string; opacity: number }
      | { type: 'set-blend'; layerId: string; blendMode: CanvasLayer['blendMode'] }
      | { type: 'reorder'; layerId: string; direction: 'up' | 'down' }
      | { type: 'remove'; layerId: string }
  ): Promise<ProjectCanvas | null> {
    const canvas = await this.getCanvasById(canvasId);
    if (!canvas) return null;

    let layers = [...canvas.layers].sort((a, b) => a.order - b.order);

    switch (action.type) {
      case 'add': {
        const newLayer: CanvasLayer = {
          id: `lyr_${crypto.randomBytes(4).toString('hex')}`,
          name: action.name.trim() || `Layer ${layers.length + 1}`,
          layerType: action.layerType,
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'normal',
          order: layers.length,
          ...(action.assetUrl ? { assetUrl: action.assetUrl } : {}),
        };
        layers.push(newLayer);
        break;
      }
      case 'toggle-visibility': {
        layers = layers.map((l) => (l.id === action.layerId ? { ...l, visible: !l.visible } : l));
        break;
      }
      case 'toggle-lock': {
        layers = layers.map((l) => (l.id === action.layerId ? { ...l, locked: !l.locked } : l));
        break;
      }
      case 'set-opacity': {
        layers = layers.map((l) =>
          l.id === action.layerId ? { ...l, opacity: Math.max(0, Math.min(100, action.opacity)) } : l
        );
        break;
      }
      case 'set-blend': {
        layers = layers.map((l) => (l.id === action.layerId ? { ...l, blendMode: action.blendMode } : l));
        break;
      }
      case 'reorder': {
        const index = layers.findIndex((l) => l.id === action.layerId);
        if (index !== -1) {
          const targetIdx = action.direction === 'up' ? index - 1 : index + 1;
          if (targetIdx >= 0 && targetIdx < layers.length) {
            const temp = layers[index];
            layers[index] = layers[targetIdx];
            layers[targetIdx] = temp;
          }
        }
        break;
      }
      case 'remove': {
        layers = layers.filter((l) => l.id !== action.layerId);
        break;
      }
    }

    layers = layers.map((l, idx) => ({ ...l, order: idx }));
    return this.updateCanvas(canvasId, { layers });
  }

  static async listRevisions(canvasId: string): Promise<CanvasRevision[]> {
    if (!hydratedRevisions.has(canvasId) && adminDb && canUseFirestoreAdmin()) {
      try {
        const snap = await withFirestoreTimeout(
          adminDb.collection('canvases').doc(canvasId).collection('revisions').get()
        );
        hydratedRevisions.add(canvasId);
        if (!snap.empty) {
          const revs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as CanvasRevision));
          revs.sort((a, b) => b.createdAt - a.createdAt);
          memoryRevisionStore.set(canvasId, revs);
          return revs;
        }
      } catch {
        // Fallback to memory store
      }
    }

    return [...(memoryRevisionStore.get(canvasId) || [])].sort((a, b) => b.createdAt - a.createdAt);
  }

  static async commitRevision(canvasId: string, summary: string): Promise<CanvasRevision | null> {
    const canvas = await this.getCanvasById(canvasId);
    if (!canvas) return null;

    const existingRevs = await this.listRevisions(canvasId);
    const nextNum = existingRevs.length + 1;
    const tag = `v1.${nextNum - 1}`;
    const now = Date.now();

    const revision: CanvasRevision = {
      id: `rev_${crypto.randomBytes(5).toString('hex')}`,
      canvasId,
      tag,
      summary: summary.trim() || `Snapshot ${tag} (${canvas.layers.length} layers)`,
      layersSnapshot: JSON.parse(JSON.stringify(canvas.layers)),
      width: canvas.width,
      height: canvas.height,
      createdAt: now,
    };

    memoryRevisionStore.set(canvasId, [revision, ...existingRevs]);
    hydratedRevisions.add(canvasId);

    if (adminDb) {
      syncFirestoreAsync(() =>
        adminDb
          .collection('canvases')
          .doc(canvasId)
          .collection('revisions')
          .doc(revision.id)
          .set(revision)
      );
    }

    await this.updateCanvas(canvasId, {
      revisionsCount: nextNum,
      latestRevisionTag: tag,
    });

    return revision;
  }

  static async restoreRevision(canvasId: string, revisionId: string): Promise<ProjectCanvas | null> {
    const revisions = await this.listRevisions(canvasId);
    const target = revisions.find((r) => r.id === revisionId);
    if (!target) return null;

    return this.updateCanvas(canvasId, {
      layers: JSON.parse(JSON.stringify(target.layersSnapshot)),
      width: target.width,
      height: target.height,
      latestRevisionTag: target.tag,
    });
  }

  static async forkCanvas(canvasId: string, userId: string): Promise<ProjectCanvas | null> {
    const source = await this.getCanvasById(canvasId);
    if (!source) return null;

    const now = Date.now();
    const forkedId = `cnv_${crypto.randomBytes(6).toString('hex')}`;
    const forked: ProjectCanvas = {
      ...JSON.parse(JSON.stringify(source)),
      id: forkedId,
      ownerId: userId,
      name: `${source.name} (Branch)`,
      revisionsCount: 1,
      latestRevisionTag: 'v1.0',
      createdAt: now,
      updatedAt: now,
    };

    const existing = memoryCanvasStore.get(userId) || [];
    memoryCanvasStore.set(userId, [forked, ...existing]);

    if (adminDb) {
      syncFirestoreAsync(() => adminDb.collection('canvases').doc(forkedId).set(forked));
    }

    return forked;
  }

  static async deleteCanvas(canvasId: string): Promise<boolean> {
    const existing = await this.getCanvasById(canvasId);
    if (!existing) return false;

    const userList = memoryCanvasStore.get(existing.ownerId) || [];
    memoryCanvasStore.set(
      existing.ownerId,
      userList.filter((c) => c.id !== canvasId)
    );
    memoryRevisionStore.delete(canvasId);

    if (adminDb) {
      syncFirestoreAsync(() => adminDb.collection('canvases').doc(canvasId).delete());
    }

    return true;
  }
}
