// Gemini API adapter (REST, generateContent). Server-side only: the key comes
// from the environment and is never sent to the browser or put in a prompt.
//
// STATUS: written against Google's public REST shape; NOT yet called live from
// the build environment (no outbound network there). Test with a real key on
// the server before relying on it.

import type { ImageModelProvider, JsonRequest, ProviderUsage, TextModelProvider } from './types.ts';

export interface GeminiConfig {
  apiKey: string;
  textModel: string; // e.g. set in env: GEMINI_TEXT_MODEL
  imageModel: string; // e.g. set in env: GEMINI_IMAGE_MODEL ("gemini-3.1-flash-image" at time of writing)
  /** EUR per 1M tokens, from your billing plan; used for cost caps. */
  priceInPerM: number;
  priceOutPerM: number;
  pricePerImage: number;
  baseUrl?: string;
  timeoutMs?: number;
}

export function geminiConfigFromEnv(env: Record<string, string | undefined> = process.env): GeminiConfig {
  const need = (k: string) => {
    const v = env[k];
    if (!v) throw new Error(`Mungon variabla e mjedisit ${k}`);
    return v;
  };
  return {
    apiKey: need('GEMINI_API_KEY'),
    textModel: need('GEMINI_TEXT_MODEL'),
    imageModel: need('GEMINI_IMAGE_MODEL'),
    priceInPerM: Number(env.GEMINI_PRICE_IN_PER_M ?? 0),
    priceOutPerM: Number(env.GEMINI_PRICE_OUT_PER_M ?? 0),
    pricePerImage: Number(env.GEMINI_PRICE_PER_IMAGE ?? 0),
  };
}

type Part = { text?: string; inlineData?: { mimeType: string; data: string } };

async function call(cfg: GeminiConfig, model: string, body: unknown): Promise<any> {
  const url = `${cfg.baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta'}/models/${encodeURIComponent(model)}:generateContent`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), cfg.timeoutMs ?? 120_000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.apiKey },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 500)}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

function usageOf(json: any, cfg: GeminiConfig, images = 0): ProviderUsage {
  const inputTokens = json?.usageMetadata?.promptTokenCount ?? 0;
  const outputTokens = json?.usageMetadata?.candidatesTokenCount ?? 0;
  const costEur = (inputTokens * cfg.priceInPerM + outputTokens * cfg.priceOutPerM) / 1e6 + images * cfg.pricePerImage;
  return { inputTokens, outputTokens, costEur };
}

export class GeminiText implements TextModelProvider {
  readonly name = 'gemini';
  private cfg: GeminiConfig;
  constructor(cfg: GeminiConfig) { this.cfg = cfg; }
  async generateJson(req: JsonRequest) {
    const parts: Part[] = [{ text: req.user }, ...(req.images ?? []).map((i) => ({ inlineData: { mimeType: i.mimeType, data: i.base64 } }))];
    const json = await call(this.cfg, this.cfg.textModel, {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', temperature: req.temperature ?? 0.7 },
    });
    const text = (json?.candidates?.[0]?.content?.parts ?? []).map((p: Part) => p.text ?? '').join('');
    return { text, usage: usageOf(json, this.cfg) };
  }
}

export class GeminiImage implements ImageModelProvider {
  readonly name = 'gemini-image';
  private cfg: GeminiConfig;
  constructor(cfg: GeminiConfig) { this.cfg = cfg; }
  async generateBackground(req: { prompt: string; ratio: '1:1' | '4:5' | '9:16'; referenceImages?: { mimeType: string; base64: string }[] }) {
    const parts: Part[] = [
      { text: `${req.prompt}\n\nDo not render any text, letters, numbers, prices or logos.` },
      ...(req.referenceImages ?? []).map((i) => ({ inlineData: { mimeType: i.mimeType, data: i.base64 } })),
    ];
    const json = await call(this.cfg, this.cfg.imageModel, {
      contents: [{ role: 'user', parts }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: req.ratio } },
    });
    const img = (json?.candidates?.[0]?.content?.parts ?? []).find((p: Part) => p.inlineData)?.inlineData;
    if (!img) throw new Error('Gemini nuk ktheu imazh.');
    return { mimeType: img.mimeType, base64: img.data, usage: usageOf(json, this.cfg, 1) };
  }
}
