import { falService } from './falService';
import { AspectRatio } from '../types';

export interface PosterLayer {
  id: string;
  type: 'image' | 'text' | 'logo' | 'background';
  content: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  zIndex: number;
  style?: any;
}

export interface PosterLayout {
  width: number;
  height: number;
  aspectRatio: AspectRatio;
  layers: PosterLayer[];
}

export class PosterAutomationService {
  /**
   * Orchestrates Fal.ai background removal + Flux Pro background generation for a poster layout.
   */
  static async generatePoster(
    prompt: string,
    assets: { url: string; type: 'product' | 'logo' | 'human' | 'reference' }[],
    aspectRatio: AspectRatio = '16:9'
  ): Promise<PosterLayout> {
    const processedAssets = await Promise.all(
      assets.map(async (asset) => {
        if ((asset.type === 'product' || asset.type === 'human') && asset.url && asset.url.startsWith('http')) {
          try {
            const bgRemoved = await falService.generate('fal-ai/birefnet/v2', { image_url: asset.url });
            const extractedUrl = bgRemoved?.image?.url || bgRemoved?.images?.[0]?.url;
            if (extractedUrl) {
              return { ...asset, processedUrl: extractedUrl };
            }
          } catch {
            // Retain original asset URL if background removal fails on unsupported format
          }
        }
        return { ...asset, processedUrl: asset.url };
      })
    );

    const bgPrompt = `High quality background for ${prompt}, professional studio lighting, 4k, cinematic.`;
    const backgroundUrl = await falService.generateImage(bgPrompt, 'fal-ai/flux/pro', { aspect_ratio: aspectRatio });

    const layers: PosterLayer[] = [
      {
        id: 'bg-1',
        type: 'background',
        content: backgroundUrl,
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        rotation: 0,
        opacity: 1,
        zIndex: 0,
      },
    ];

    processedAssets.forEach((asset, index) => {
      if (asset.type === 'product' || asset.type === 'human') {
        layers.push({
          id: `asset-${index}`,
          type: 'image',
          content: asset.processedUrl,
          x: 25 + index * 10,
          y: 25,
          width: 50,
          height: 50,
          rotation: 0,
          opacity: 1,
          zIndex: 10 + index,
        });
      } else if (asset.type === 'logo') {
        layers.push({
          id: `logo-${index}`,
          type: 'logo',
          content: asset.processedUrl,
          x: 5,
          y: 5,
          width: 15,
          height: 15,
          rotation: 0,
          opacity: 1,
          zIndex: 50,
        });
      }
    });

    const headlineText = (prompt || 'CAMPAIGN EDITION').trim().slice(0, 32).toUpperCase();
    layers.push({
      id: 'text-title',
      type: 'text',
      content: headlineText,
      x: 50,
      y: 80,
      width: 80,
      height: 10,
      rotation: 0,
      opacity: 1,
      zIndex: 100,
      style: {
        fontSize: 48,
        fontWeight: '900',
        fill: '#ffffff',
        fontFamily: 'Inter',
        textAlign: 'center',
      },
    });

    return {
      width: 1920,
      height: 1080,
      aspectRatio,
      layers,
    };
  }

  static async refineLayout(
    currentLayout: PosterLayout,
    refinementPrompt: string
  ): Promise<PosterLayout> {
    const lower = refinementPrompt.toLowerCase();
    const updatedLayers = currentLayout.layers.map((l) => {
      if (l.type === 'image') {
        if (lower.includes('left')) return { ...l, x: Math.max(0, l.x - 10) };
        if (lower.includes('right')) return { ...l, x: Math.min(80, l.x + 10) };
        if (lower.includes('up')) return { ...l, y: Math.max(0, l.y - 10) };
        if (lower.includes('down')) return { ...l, y: Math.min(80, l.y + 10) };
      }
      return l;
    });
    return { ...currentLayout, layers: updatedLayers };
  }
}
