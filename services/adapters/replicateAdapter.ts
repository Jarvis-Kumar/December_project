import { BaseProviderAdapter, AIRequest, AIResponse } from './baseAdapter';
import * as fal from '@fal-ai/serverless-client';
import { apiProviderRegistry } from '../apiProviderRegistry';
import { normalizeImageInputUri, runReplicatePrediction } from '../replicateService';

export class ReplicateAdapter extends BaseProviderAdapter {
  constructor(config: any) {
    super(config);
  }

  async execute(request: AIRequest): Promise<AIResponse> {
    // Throws ProviderUnavailableError (503) immediately if 'replicate' is disabled, removed, or missing credentials
    const resolvedKey = apiProviderRegistry.requireProvider('replicate', 'apiToken');
    const nativeFields = apiProviderRegistry.getProviderFields('replicate');
    const replicateToken = nativeFields.apiToken || '';
    const falKey = apiProviderRegistry.getCredential('fal', 'apiKey') || resolvedKey;
    const imageUri = normalizeImageInputUri(
      request.base64ImageData || request.input?.image || request.input?.imageUrl,
      request.mimeType
    );

    if (replicateToken) {
      const modelMap: Record<string, string> = {
        flux: 'black-forest-labs/flux-schnell',
        realesrgan: 'nightmareai/real-esrgan',
        gfpgan: 'tencentarc/gfpgan',
        sam: 'meta/sam-2',
      };
      const replicateModel = modelMap[this.config.id] || 'black-forest-labs/flux-schnell';
      let inputPayload: Record<string, unknown>;

      if (this.config.id === 'flux') {
        inputPayload = {
          prompt: request.prompt,
          ...(request.aspectRatio ? { aspect_ratio: request.aspectRatio } : { aspect_ratio: '1:1' }),
        };
      } else if (this.config.id === 'realesrgan') {
        inputPayload = {
          image: imageUri,
          scale: Number(request.input?.scale || 4),
          face_enhance: Boolean(request.input?.faceEnhance),
        };
      } else if (this.config.id === 'gfpgan') {
        inputPayload = {
          img: imageUri,
          scale: Number(request.input?.scale || 2),
          version: 'v1.4',
        };
      } else if (this.config.id === 'sam') {
        inputPayload = {
          image: imageUri,
        };
      } else {
        inputPayload = {
          prompt: request.prompt,
          ...(imageUri ? { image: imageUri } : {}),
        };
      }

      try {
        const prediction = await runReplicatePrediction({
          model: replicateModel,
          input: inputPayload,
          waitSeconds: 60,
          pollTimeoutMs: 120_000,
        });

        const rawOutput = prediction.outputUrl || (typeof prediction.output === 'string' ? prediction.output : null);
        if (!rawOutput) {
          throw new Error(`Replicate returned no output URL for model ${this.config.id}`);
        }

        return {
          text: String(rawOutput),
          usage: { prompt_tokens: 0, completion_tokens: 0 },
        };
      } catch (replicateErr: any) {
        if (!falKey) {
          throw replicateErr;
        }
        console.warn(`[ReplicateAdapter] Native Replicate call failed (${replicateErr?.message}), trying Fal.ai fallback`);
      }
    }

    if (!falKey) {
      throw new Error('REPLICATE_API_TOKEN or FAL_KEY is not configured.');
    }

    fal.config({ credentials: falKey });

    let modelId = 'fal-ai/flux/pro';
    let input: any = { prompt: request.prompt };

    switch (this.config.id) {
      case 'flux':
        modelId = 'fal-ai/flux/pro';
        input = {
          prompt: request.prompt,
          image_size: 'square_hd',
        };
        break;
      case 'realesrgan':
        modelId = 'fal-ai/real-esrgan';
        input = {
          image_url: imageUri,
          scale: 4,
        };
        break;
      case 'gfpgan':
        modelId = 'fal-ai/gfpgan';
        input = {
          image_url: imageUri,
          upscale: 2,
        };
        break;
      case 'sam':
        modelId = 'fal-ai/lama';
        input = {
          image_url: imageUri,
          prompt: request.prompt || 'isolated subject',
        };
        break;
      default:
        console.warn(`[ReplicateAdapter via Fal.ai] Unknown model ID ${this.config.id}, defaulting to fal-ai/flux/pro`);
    }

    const falStart = Date.now();
    try {
      const result = (await fal.subscribe(modelId, { input })) as any;
      const outputUrl = result.images?.[0]?.url || result.image?.url || result.output_url || result.url;
      if (!outputUrl) {
        throw new Error(`Execution failed: No output URL returned for model key ${this.config.id}`);
      }
      apiProviderRegistry.recordSuccess('fal', Date.now() - falStart);
      if (!replicateToken) {
        apiProviderRegistry.recordSuccess('replicate', Date.now() - falStart);
      }
      return {
        text: outputUrl,
        usage: { prompt_tokens: 0, completion_tokens: 0 },
      };
    } catch (err: any) {
      apiProviderRegistry.recordFailure('fal', err, Date.now() - falStart);
      throw err;
    }
  }
}
