// Provider interfaces. The pipeline depends only on these, so Gemini can be
// swapped or a second model added without touching the phases.

export interface JsonRequest {
  system: string;
  user: string;
  /** Optional images (e.g. a rendered variant for phase E vision checks). */
  images?: { mimeType: string; base64: string }[];
  temperature?: number;
}

export interface ProviderUsage { inputTokens: number; outputTokens: number; costEur: number }

export interface TextModelProvider {
  readonly name: string;
  generateJson(req: JsonRequest): Promise<{ text: string; usage: ProviderUsage }>;
}

export interface ImageModelProvider {
  readonly name: string;
  /** Background / scene only. Text, prices and logos are added by the template renderer. */
  generateBackground(req: { prompt: string; ratio: '1:1' | '4:5' | '9:16'; referenceImages?: { mimeType: string; base64: string }[] }): Promise<{ mimeType: string; base64: string; usage: ProviderUsage }>;
}
