// MOCK PROVIDERS — for local tests only. They return scripted answers and never call a real API.

import type { CreativeContext, Renderer } from '../src/creative-director/pipeline.ts';
import type { ImageModelProvider, JsonRequest, TextModelProvider } from '../src/creative-director/providers/types.ts';
import type { AssetSpec, Concept, HookType } from '../src/creative-director/schemas.ts';
import type { RenderedVariant } from '../src/creative-director/checks.ts';
import type { GradeParams } from '../src/creative-director/data/looks.ts';

const usage = { inputTokens: 100, outputTokens: 50, costEur: 0.01 };

export function phaseOf(req: JsonRequest): 'A' | 'B' | 'C' | 'D' | 'E' | 'F' {
  const m = req.system.match(/FAZA ([A-F])/);
  if (!m) throw new Error('phase not found in system prompt');
  return m[1] as 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
}

export class ScriptedText implements TextModelProvider {
  readonly name = 'mock-text';
  calls: { phase: string; user: string }[] = [];
  private script: Record<string, (unknown | string)[]>;
  constructor(script: Record<string, (unknown | string)[]>) { this.script = script; }
  async generateJson(req: JsonRequest) {
    const phase = phaseOf(req);
    this.calls.push({ phase, user: req.user });
    const queue = this.script[phase];
    if (!queue || queue.length === 0) throw new Error(`no scripted answer for phase ${phase}`);
    const next = queue.length > 1 ? queue.shift() : queue[0];
    return { text: typeof next === 'string' ? next : JSON.stringify(next), usage };
  }
}

export class FakeImage implements ImageModelProvider {
  readonly name = 'mock-image';
  prompts: string[] = [];
  async generateBackground(req: { prompt: string }) {
    this.prompts.push(req.prompt);
    return { mimeType: 'image/png', base64: 'AAAA', usage: { inputTokens: 0, outputTokens: 0, costEur: 0.04 } };
  }
}

/** Renders text blocks into fixed boxes. `colors` lets a test force low contrast on AI renders. */
export class FakeRenderer implements Renderer {
  renders = 0;
  grades: (GradeParams | undefined)[] = [];
  private opts: { aiTextColor?: string };
  constructor(opts: { aiTextColor?: string } = {}) { this.opts = opts; }
  async render(asset: AssetSpec, background: unknown, _ctx: CreativeContext, options?: { grade: GradeParams }) {
    this.renders++;
    this.grades.push(options?.grade);
    const color = background ? this.opts.aiTextColor ?? '#FFFFFF' : '#FFFFFF';
    const blocks = asset.layers.text_blocks.map((b, i) => ({
      role: b.role, text: b.text, box: { x0: 0.1, y0: 0.3 + i * 0.08, x1: 0.9, y1: 0.36 + i * 0.08 }, color, background: '#1A1A1A', fontPx: 40,
    }));
    const variant: RenderedVariant = { id: `v${this.renders}`, placement: asset.placement, blocks };
    return { variant, image: { mimeType: 'image/png', base64: 'BBBB' } };
  }
}

export function ctx(over: Partial<CreativeContext> = {}): CreativeContext {
  return {
    workspaceId: 'ws_test', businessName: 'Pizzeria Furra (fiktive)', industryId: 1, municipality: 'Prishtinë',
    brandBrain: { tone: 'i ngrohtë, i afërt', colors: ['#C8432B', '#2A1911'], fonts: ['Inter'], facts: ['Pica në furrë me dru', 'Dërgesa falas brenda Prishtinës'], forbiddenWords: ['më e mira në botë'], language: 'sq' },
    offer: { description: 'Pica Margarita me dërgesa falas', terms: 'Vlen për porosi online', approvedPrices: ['6,50 €'], deadline: null },
    catalog: [{ id: 'p1', name: 'Pica Margarita', price: '6,50 €' }],
    channels: ['meta_feed'], ownerAllowsAutopilot: true, maxCostEur: 5, recentCompetitorConcepts: [],
    ...over,
  };
}

export const OK_A = {
  objective: 'sales', audience: { who: 'Banorë të Prishtinës 20–45 vjeç', need: 'Darkë e shpejtë', objections: ['Vonesa e dërgesës'] },
  offer: { product_id: 'p1', benefit: 'Pica e freskët me dërgesa falas', terms: 'Vlen për porosi online' },
  channels: ['meta_feed'], cta: 'Porosit tani', missing_fields: [], questions: [], question_options: [], assumptions: ['Audienca në Prishtinë'], confidence: 0.82, review_required: false,
};
export const OK_B = {
  communication_problem: 'Njerëzit nuk dinë që dërgesa është falas', insight: 'Mbrëmjet e javës duan zgjidhje pa mundim',
  key_message: 'Pica nga furra me dru, në derë pa pagesë dërgese', proof: [{ text: 'Dërgesa falas brenda Prishtinës', source: 'brand_brain' }],
  tone: 'i ngrohtë', emotion: 'kënaqësi', visual_proof: 'Pica Margarita e vërtetë, e nxjerrë sapo nga furra me dru', kpi: 'Porosi online', confidence: 0.8, review_required: false,
};
export const concept = (style_id: number, hook_type: HookType, hook = 'E nxehtë nga furra me dru'): Concept => ({
  name: `Koncepti ${style_id}`, style_id, hook_type, rationale: 'Lidhet me oreksin', hook, headline: 'Dërgesa falas', cta: 'Porosit tani', risk: 'Asnjë i madh',
  look: 'natural', look_emphasis: null,
});
export const OK_C = { concepts: [concept(5, 'demo'), concept(2, 'offer', 'Margarita me dërgesa falas'), concept(14, 'story', 'Darka e së premtes')], confidence: 0.8, review_required: false };
export const OK_D = {
  assets: [{
    placement: 'meta_feed', ratio: '4:5', composition: 'Pica në qendër, tekst sipër',
    layers: { background_prompt: 'Tavolinë druri në dritë të ngrohtë, furrë me dru në sfond', product_image_id: 'img_p1',
      text_blocks: [{ role: 'hook', text: 'E nxehtë nga furra', position: 'top' }, { role: 'price', text: '6,50 €', position: 'bottom-left' }, { role: 'cta', text: 'Porosit tani', position: 'bottom-right' }], logo: true },
    primary_text: 'Pica Margarita nga furra me dru, me dërgesa falas brenda Prishtinës.', safe_zone_respected: true,
  }],
  confidence: 0.8, review_required: false,
};
export const OK_E = { variant_id: 'v1', checks: [{ name: 'message_clear', pass: true, reason: 'Mesazhi kuptohet' }], policy_flags: [], overall_pass: true, action: 'approve_queue', confidence: 0.9 };

export const OK_F = {
  usable_as_is: 'yes', auto_fixable: [], top_fixes: [{ issue: 'Sfondi ka objekte të tepërta', action: 'Largo gotat nga tavolina para fotos' }],
  reshoot_tips: [], strengths: 'Pica duket e freskët dhe e mprehtë.', integrity_notes: ['Mos ndrysho përbërësit e picës'], confidence: 0.8,
};

export class FixedAnalyzer {
  private m: import('../src/creative-director/photo-critique.ts').PhotoMetrics;
  constructor(m: Partial<import('../src/creative-director/photo-critique.ts').PhotoMetrics> = {}) {
    this.m = { width: 1600, height: 1600, laplacianVariance: 300, meanLuma: 128, clippedShare: 0.01, ...m };
  }
  async analyze() { return this.m; }
}
