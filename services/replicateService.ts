import { apiProviderRegistry } from './apiProviderRegistry';

export type ReplicateCapability = 'image' | 'upscale' | 'face_restore' | 'segmentation' | 'video' | 'audio';

export interface ReplicateModelSpec {
  id: string;
  alias: string;
  capability: ReplicateCapability;
  description: string;
  creditCost: number;
}

export const REPLICATE_MODELS: ReplicateModelSpec[] = [
  {
    id: 'black-forest-labs/flux-schnell',
    alias: 'flux-schnell',
    capability: 'image',
    description: 'Fast high-quality text-to-image generation via Flux Schnell.',
    creditCost: 1,
  },
  {
    id: 'black-forest-labs/flux-pro',
    alias: 'flux-pro',
    capability: 'image',
    description: 'Studio-grade image synthesis via Flux Pro.',
    creditCost: 2,
  },
  {
    id: 'black-forest-labs/flux-1.1-pro',
    alias: 'flux-1.1-pro',
    capability: 'image',
    description: 'Flagship photorealistic image generation via Flux 1.1 Pro.',
    creditCost: 2,
  },
  {
    id: 'nightmareai/real-esrgan',
    alias: 'realesrgan',
    capability: 'upscale',
    description: 'Neural 4x image upscaling and detail enhancement.',
    creditCost: 1,
  },
  {
    id: 'tencentarc/gfpgan',
    alias: 'gfpgan',
    capability: 'face_restore',
    description: 'Face restoration and portrait detail reconstruction.',
    creditCost: 1,
  },
  {
    id: 'meta/sam-2',
    alias: 'sam',
    capability: 'segmentation',
    description: 'Segment Anything 2 object isolation and masking.',
    creditCost: 1,
  },
  {
    id: 'minimax/video-01',
    alias: 'minimax-video',
    capability: 'video',
    description: 'Text-to-video and image-to-video generation.',
    creditCost: 5,
  },
  {
    id: 'jaaari/kokoro-82m',
    alias: 'kokoro-tts',
    capability: 'audio',
    description: 'Natural neural text-to-speech synthesis.',
    creditCost: 1,
  },
  {
    id: 'meta/musicgen',
    alias: 'musicgen',
    capability: 'audio',
    description: 'Prompt-driven music and audio generation.',
    creditCost: 2,
  },
];

const MODEL_ID_REGEX = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
const MODEL_META_TTL_MS = 10 * 60 * 1000;
const modelMetaCache = new Map<string, { isOfficial: boolean; latestVersionId: string | null; fetchedAt: number }>();

export interface ReplicatePredictionResult {
  id: string;
  model: string;
  status: string;
  output: unknown;
  outputUrl: string | null;
  outputUrls: string[];
  latencyMs: number;
}

function redactToken(text: string): string {
  return String(text || '').replace(/r8_[A-Za-z0-9_-]+/g, 'r8_[REDACTED]');
}

export function extractReplicateOutputUrls(output: unknown): string[] {
  if (!output) return [];
  if (typeof output === 'string') return [output];
  if (Array.isArray(output)) {
    return output
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && typeof (item as any).url === 'string') {
          return (item as any).url;
        }
        return null;
      })
      .filter((u): u is string => Boolean(u));
  }
  if (typeof output === 'object') {
    const obj = output as Record<string, unknown>;
    const urls: string[] = [];
    for (const key of ['url', 'combined_mask', 'image', 'video', 'audio', 'output']) {
      if (typeof obj[key] === 'string' && (obj[key] as string).startsWith('http')) {
        urls.push(obj[key] as string);
      }
    }
    if (Array.isArray(obj.individual_masks)) {
      for (const mask of obj.individual_masks) {
        if (typeof mask === 'string' && mask.startsWith('http') && !urls.includes(mask)) {
          urls.push(mask);
        }
      }
    }
    return urls;
  }
  return [];
}

export function normalizeImageInputUri(raw?: string, mimeType = 'image/png'): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  return `data:${mimeType || 'image/png'};base64,${trimmed}`;
}

export function resolveReplicateModel(modelIdOrAlias: string): { modelId: string; spec?: ReplicateModelSpec } {
  const clean = String(modelIdOrAlias || '').trim();
  const byAlias = REPLICATE_MODELS.find((m) => m.alias === clean || m.id === clean);
  if (byAlias) {
    return { modelId: byAlias.id, spec: byAlias };
  }
  if (!MODEL_ID_REGEX.test(clean)) {
    throw new Error(`Invalid Replicate model ID "${clean}". Expected format "owner/model".`);
  }
  return { modelId: clean };
}

async function getModelMeta(modelId: string, token: string): Promise<{ isOfficial: boolean; latestVersionId: string | null }> {
  const cached = modelMetaCache.get(modelId);
  if (cached && Date.now() - cached.fetchedAt < MODEL_META_TTL_MS) {
    return { isOfficial: cached.isOfficial, latestVersionId: cached.latestVersionId };
  }

  const res = await fetch(`https://api.replicate.com/v1/models/${modelId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(redactToken(`Replicate model lookup failed (${res.status}) for ${modelId}: ${errText.slice(0, 200)}`));
  }
  const data = (await res.json()) as any;
  const meta = {
    isOfficial: Boolean(data?.is_official),
    latestVersionId: typeof data?.latest_version?.id === 'string' ? data.latest_version.id : null,
    fetchedAt: Date.now(),
  };
  modelMetaCache.set(modelId, meta);
  return { isOfficial: meta.isOfficial, latestVersionId: meta.latestVersionId };
}

async function parseReplicateError(res: Response): Promise<string> {
  const raw = await res.text().catch(() => '');
  let detail = raw;
  try {
    const json = JSON.parse(raw);
    detail = json?.detail || json?.title || json?.error || raw;
  } catch {
    // keep raw text
  }
  return redactToken(`Replicate HTTP ${res.status}: ${String(detail).slice(0, 300)}`);
}

export async function runReplicatePrediction(params: {
  model: string;
  input: Record<string, unknown>;
  waitSeconds?: number;
  pollTimeoutMs?: number;
  pollIntervalMs?: number;
}): Promise<ReplicatePredictionResult> {
  const token = apiProviderRegistry.getProviderFields('replicate').apiToken || apiProviderRegistry.requireProvider('replicate', 'apiToken');
  if (!token || !token.trim()) {
    throw new Error('REPLICATE_API_TOKEN is not configured.');
  }

  const { modelId } = resolveReplicateModel(params.model);
  const waitSec = Math.min(60, Math.max(5, Math.floor(params.waitSeconds ?? 60)));
  const pollTimeoutMs = Math.min(300_000, Math.max(10_000, params.pollTimeoutMs ?? 120_000));
  const pollIntervalMs = Math.min(10_000, Math.max(1_000, params.pollIntervalMs ?? 2_000));

  const start = Date.now();
  try {
    const meta = await getModelMeta(modelId, token);

    let createRes: Response;
    if (meta.isOfficial) {
      createRes = await fetch(`https://api.replicate.com/v1/models/${modelId}/predictions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Prefer: `wait=${waitSec}`,
        },
        body: JSON.stringify({ input: params.input || {} }),
      });
    } else {
      if (!meta.latestVersionId) {
        throw new Error(`Replicate model ${modelId} has no available version.`);
      }
      createRes = await fetch('https://api.replicate.com/v1/predictions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Prefer: `wait=${waitSec}`,
        },
        body: JSON.stringify({
          version: meta.latestVersionId,
          input: params.input || {},
        }),
      });
    }

    if (!createRes.ok) {
      throw new Error(await parseReplicateError(createRes));
    }

    let prediction = (await createRes.json()) as any;
    const deadline = start + pollTimeoutMs;

    while (
      prediction &&
      (prediction.status === 'starting' || prediction.status === 'processing') &&
      Date.now() < deadline
    ) {
      const pollUrl = prediction?.urls?.get;
      if (typeof pollUrl !== 'string' || !pollUrl.startsWith('https://api.replicate.com/')) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
      const pollRes = await fetch(pollUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!pollRes.ok) {
        throw new Error(await parseReplicateError(pollRes));
      }
      prediction = (await pollRes.json()) as any;
    }

    if (prediction?.status === 'failed' || prediction?.status === 'canceled') {
      throw new Error(redactToken(prediction?.error || `Replicate prediction ${prediction.status} for ${modelId}.`));
    }
    if (prediction?.status === 'starting' || prediction?.status === 'processing') {
      throw new Error(`Replicate prediction timed out for ${modelId} (status: ${prediction.status}).`);
    }

    const outputUrls = extractReplicateOutputUrls(prediction?.output);
    const latencyMs = Date.now() - start;
    apiProviderRegistry.recordSuccess('replicate', latencyMs);

    return {
      id: String(prediction?.id || ''),
      model: modelId,
      status: String(prediction?.status || 'succeeded'),
      output: prediction?.output,
      outputUrl: outputUrls[0] || null,
      outputUrls,
      latencyMs,
    };
  } catch (err: any) {
    apiProviderRegistry.recordFailure('replicate', err, Date.now() - start);
    throw err;
  }
}

export function getSafeReplicateStatus() {
  const status = apiProviderRegistry.getProviderStatus('replicate', false);
  return {
    provider: 'Replicate',
    configured: Boolean(status?.configured),
    enabled: Boolean(status?.enabled),
    credentialStatus: status?.credentialStatus || 'missing',
    integrationStatus: status?.integrationStatus || 'missing',
    models: REPLICATE_MODELS,
  };
}
