import { falService } from './falService';
import { authFetch } from '../utils/auth';

export interface NeuralLayer {
  id: string;
  name: string;
  type: 'object' | 'human' | 'background' | 'text' | 'face';
  confidence: number;
  boundingBox: { x: number; y: number; width: number; height: number };
  depth: 'foreground' | 'midground' | 'background';
  dominantColor: string;
  suggestedAction?: string;
}

export interface NeuralTimelineEvent {
  timeCode: string;
  sceneName: string;
  lightingStyle: string;
  dominantColor: string;
  motionScore: number;
  detectedObjects: string[];
}

export interface NeuralStyleFingerprint {
  cinematicVibe: string;
  colorPalette: string[];
  lightingMood: string;
  exposurePreset: string;
  grainIntensity: number;
  chromaticAberration: number;
  vignetteAmount: number;
  recommendedFontPairings: string[];
}

export interface NeuralMetadata {
  fileName: string;
  mediaType: 'image' | 'video';
  fileSize: string;
  resolution: string;
  duration?: string;
  sceneDescription: string;
  ocrText: string[];
  layers: NeuralLayer[];
  styleFingerprint: NeuralStyleFingerprint;
  timelineAnalysis?: NeuralTimelineEvent[];
  reconstructedPrompt: string;
}

export class NeuralEditingService {
  /**
   * Executes live AI vision analysis via backend `/api/ai/neural-analyze`.
   */
  static async analyzeMedia(
    fileUrl: string,
    fileType: 'image' | 'video',
    fileName: string,
    onProgress: (stage: string, percent: number, log: string) => void,
    clientMeta?: { fileSize?: string; resolution?: string; duration?: string }
  ): Promise<NeuralMetadata> {
    onProgress('Initializing Neural Vision Pipeline', 15, `Dispatching ${fileName} to backend vision & segmentation API...`);

    const resp = await authFetch('/api/ai/neural-analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileUrl,
        fileType,
        fileName,
        fileSize: clientMeta?.fileSize,
        resolution: clientMeta?.resolution,
        duration: clientMeta?.duration,
      }),
    });

    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error(errData?.error || errData?.message || `Neural analysis failed (${resp.status})`);
    }

    onProgress('Extracting Spatial Layers & Colorimetry', 75, 'Parsing detected bounding regions, typography, and style fingerprint...');
    const metadata = await resp.json() as NeuralMetadata;
    onProgress('Neural Structure Finalization', 100, 'Live AI vision analysis complete.');
    return metadata;
  }

  /**
   * Style reconstruction generation call via Fal.ai Flux Pro (throws explicitly on error).
   */
  static async reconstructStyle(
    prompt: string,
    aspect_ratio: '1:1' | '16:9' | '9:16' = '16:9'
  ): Promise<string> {
    const outputUrl = await falService.generateImage(prompt, 'fal-ai/flux/pro', {
      aspect_ratio,
    });
    if (!outputUrl) {
      throw new Error('Style reconstruction did not return an image URL.');
    }
    return outputUrl;
  }
}
