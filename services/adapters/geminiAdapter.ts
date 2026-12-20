import { BaseProviderAdapter, AIRequest, AIResponse } from './baseAdapter';
import { GoogleGenAI } from '@google/genai';
import * as fal from '@fal-ai/serverless-client';
import { apiProviderRegistry, ProviderUnavailableError } from '../apiProviderRegistry';

export class GeminiAdapter extends BaseProviderAdapter {
  private aiClient: GoogleGenAI | null = null;
  private cachedKey = '';

  private getClient(apiKey: string): GoogleGenAI {
    if (!this.aiClient || this.cachedKey !== apiKey) {
      this.cachedKey = apiKey;
      this.aiClient = new GoogleGenAI({ apiKey });
    }
    return this.aiClient;
  }

  async execute(request: AIRequest): Promise<AIResponse> {
    if (!apiProviderRegistry.isProviderEnabled('gemini')) {
      throw new ProviderUnavailableError(
        'gemini',
        'PROVIDER_DISABLED',
        'Google Gemini integration is currently disabled by administrator policy.'
      );
    }

    const apiKey = apiProviderRegistry.getCredential('gemini', 'apiKey');
    const openRouterKey = apiProviderRegistry.getCredential('openrouter', 'apiKey');
    const falKey = apiProviderRegistry.getCredential('fal', 'apiKey');

    const model = 'gemini-3.5-flash-lite';
    let lastErrorMessage = '';

    if (apiKey) {
      const start = Date.now();
      try {
        const ai = this.getClient(apiKey);
        let contents: any = request.prompt;

        if (request.base64ImageData) {
          const mimeType = request.mimeType || 'image/jpeg';
          contents = [
            { text: request.prompt },
            {
              inlineData: {
                data: request.base64ImageData,
                mimeType: mimeType
              }
            }
          ];
        }

        const systemInstruction = request.input?.systemInstruction;
        const response = await ai.models.generateContent({
          model: model,
          contents: contents,
          config: systemInstruction ? { systemInstruction } : undefined
        });

        const textOutput = response.text || '';
        if (textOutput) {
          apiProviderRegistry.recordSuccess('gemini', Date.now() - start);
          return {
            text: textOutput,
            usage: {
              prompt_tokens: response.usageMetadata?.promptTokenCount || 0,
              completion_tokens: response.usageMetadata?.candidatesTokenCount || 0
            }
          };
        }
      } catch (err: any) {
        apiProviderRegistry.recordFailure('gemini', err, Date.now() - start);
        lastErrorMessage = err?.message || 'Gemini direct error';
        console.warn('[GeminiAdapter] Direct Gemini call failed, trying configured fallback providers:', lastErrorMessage);
      }
    }

    if (openRouterKey) {
      const start = Date.now();
      try {
        const orResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${openRouterKey}`,
            'HTTP-Referer': process.env.APP_URL || 'https://algoedit.ai',
            'X-Title': 'AlgoEdit Media Studio',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash',
            messages: [
              ...(request.input?.systemInstruction ? [{ role: 'system', content: request.input.systemInstruction }] : []),
              request.base64ImageData
                ? {
                    role: 'user',
                    content: [
                      { type: 'text', text: request.prompt },
                      { type: 'image_url', image_url: { url: `data:${request.mimeType || 'image/jpeg'};base64,${request.base64ImageData}` } },
                    ],
                  }
                : { role: 'user', content: request.prompt },
            ],
          }),
        });
        if (orResponse.ok) {
          const payload = await orResponse.json() as any;
          const textOutput = String(payload?.choices?.[0]?.message?.content || '');
          if (textOutput) {
            apiProviderRegistry.recordSuccess('openrouter', Date.now() - start);
            return {
              text: textOutput,
              usage: {
                prompt_tokens: payload?.usage?.prompt_tokens || Math.ceil(request.prompt.length / 4),
                completion_tokens: payload?.usage?.completion_tokens || Math.ceil(textOutput.length / 4),
              },
            };
          }
        } else {
          lastErrorMessage = `OpenRouter HTTP ${orResponse.status}`;
          apiProviderRegistry.recordFailure('openrouter', lastErrorMessage, Date.now() - start);
        }
      } catch (orErr: any) {
        apiProviderRegistry.recordFailure('openrouter', orErr, Date.now() - start);
        lastErrorMessage = orErr?.message || 'OpenRouter request failed';
      }
    }

    if (falKey) {
      const start = Date.now();
      try {
        fal.config({ credentials: falKey });
        const result = await fal.subscribe('fal-ai/any-llm', {
          input: {
            model: 'google/gemini-2.5-flash',
            prompt: request.prompt,
            ...(request.input?.systemInstruction ? { system_prompt: request.input.systemInstruction } : {}),
          },
        }) as any;

        const textOutput = result?.output || result?.text || '';
        if (textOutput) {
          apiProviderRegistry.recordSuccess('fal', Date.now() - start);
          return {
            text: String(textOutput),
            usage: {
              prompt_tokens: Math.ceil(request.prompt.length / 4),
              completion_tokens: Math.ceil(String(textOutput).length / 4),
            },
          };
        }
      } catch (falErr: any) {
        apiProviderRegistry.recordFailure('fal', falErr, Date.now() - start);
        lastErrorMessage = falErr?.message || 'Fal LLM error';
        console.error('[GeminiAdapter via Fal.ai] API call error:', lastErrorMessage);
      }
    }

    throw new ProviderUnavailableError(
      'gemini',
      'PROVIDER_UNAVAILABLE',
      `Gemini inference unavailable: ${lastErrorMessage || 'no enabled credentials configured for Gemini, OpenRouter, or Fal.ai.'}`
    );
  }
}
