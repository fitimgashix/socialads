// Creative Director pipeline: A → B → C (client picks) → D → generate → E.

import { getIndustry, type IndustryProfile } from './data/industries.ts';
import { PLACEMENTS, type PlacementId } from './data/placements.ts';
import { DESIGN_STYLES } from './data/styles.ts';
import { runDeterministicChecks, type CheckResult, type RenderedVariant } from './checks.ts';
import { buildPrompt } from './prompt-builder.ts';
import type { ImageModelProvider, ProviderUsage, TextModelProvider } from './providers/types.ts';
import { approvalRoute, checkAssetSpec, checkConcepts, checkSimilarity, type ApprovalRoute, type RecentConcept, type Violation } from './rules.ts';
import { parseModelJson, validatePhase, type AssetSpec, type Channel, type Phase, type PhaseABrief, type PhaseBStrategy, type PhaseCConcepts, type PhaseDSpec, type PhaseECheck, type PhaseOutputs } from './schemas.ts';

export interface CreativeContext {
  workspaceId: string;
  businessName: string;
  industryId: number;
  municipality: string | null;
  brandBrain: { tone: string; colors: string[]; fonts: string[]; facts: string[]; forbiddenWords: string[]; language: 'sq' | 'en' | 'sr' };
  offer: { description: string; terms: string | null; approvedPrices: string[]; deadline: string | null } | null;
  catalog: { id: string; name: string; price: string | null }[];
  channels: Channel[];
  ownerAllowsAutopilot: boolean;
  maxCostEur: number;
  recentCompetitorConcepts: RecentConcept[];
}

export interface Renderer {
  /** Composes background + product photo + template text/price/logo layers. background=null → template only. */
  render(asset: AssetSpec, background: { mimeType: string; base64: string } | null, ctx: CreativeContext): Promise<{ variant: RenderedVariant; image: { mimeType: string; base64: string } }>;
}

export interface Deps { text: TextModelProvider; image: ImageModelProvider; renderer: Renderer; variantsPerAsset?: number; maxRegenerations?: number }

export class BudgetExceeded extends Error {}

/** Share of a claim's meaningful words (4+ letters) that appear in the facts. */
export function wordOverlap(claim: string, facts: string): number {
  const words = (t: string) => t.toLocaleLowerCase('sq').normalize('NFC').match(/[\p{L}\p{N}]{4,}/gu) ?? [];
  const w = words(claim);
  if (w.length === 0) return 1;
  const f = new Set(words(facts));
  return w.filter((x) => f.has(x)).length / w.length;
}

export class CostTracker {
  total = 0;
  log: { step: string; usage: ProviderUsage }[] = [];
  private limitEur: number;
  constructor(limitEur: number) { this.limitEur = limitEur; }
  ensure(step: string) {
    if (this.total >= this.limitEur) throw new BudgetExceeded(`Kufiri i kostos (${this.limitEur} €) u arrit para hapit ${step}.`);
  }
  add(step: string, usage: ProviderUsage) {
    this.total += usage.costEur;
    this.log.push({ step, usage });
  }
}

export interface PhaseRun<P extends Phase> { output: PhaseOutputs[P]; attempts: number; promptVersion: string; violations: Violation[]; reviewRequired: boolean }

/** Builds the context each phase sees: business facts + industry profile + allowed styles + placement specs. */
export function phaseContext(ctx: CreativeContext, industry: IndustryProfile, extra: Record<string, unknown> = {}) {
  return {
    business: { name: ctx.businessName, municipality: ctx.municipality },
    brand_brain: ctx.brandBrain,
    offer: ctx.offer,
    catalog: ctx.catalog,
    industry_profile: {
      name: industry.nameSq, risk: industry.risk, suggested_styles: industry.suggestedStyles, avoid_style: industry.avoidStyle,
      typical_objective: industry.typicalObjective, hooks: industry.hooks, proof: industry.proof, cta: industry.cta, caution: industry.caution,
    },
    allowed_styles: DESIGN_STYLES.filter((s) => s.id !== industry.avoidStyle).map((s) => ({ id: s.id, name: s.technicalName, visual: s.visual, caution: s.caution })),
    placements: ctx.channels.map((c) => PLACEMENTS[c]),
    ...extra,
  };
}

async function runPhase<P extends Phase>(
  phase: P, context: unknown, request: string, deps: Deps, cost: CostTracker,
  businessRules: (out: PhaseOutputs[P]) => Violation[] = () => [],
  images?: { mimeType: string; base64: string }[],
): Promise<PhaseRun<P>> {
  let feedback: string[] | undefined;
  let lastViolations: Violation[] = [];
  let promptVersion = '';
  for (let attempt = 1; attempt <= 2; attempt++) {
    cost.ensure(`faza ${phase}`);
    const prompt = buildPrompt(phase, context, request, feedback);
    promptVersion = prompt.promptVersion;
    const { text, usage } = await deps.text.generateJson({ system: prompt.system, user: prompt.user, images, temperature: phase === 'E' ? 0.1 : 0.7 });
    cost.add(`faza ${phase} (prova ${attempt})`, usage);
    const parsed = parseModelJson(text);
    if (!parsed.ok) { feedback = parsed.errors; continue; }
    const valid = validatePhase(phase, parsed.value);
    if (!valid.ok) { feedback = valid.errors; continue; }
    lastViolations = businessRules(valid.value);
    if (lastViolations.length === 0 || attempt === 2) {
      const out = valid.value;
      const reviewRequired = lastViolations.length > 0 || ('review_required' in out && (out as { review_required: boolean }).review_required);
      return { output: out, attempts: attempt, promptVersion, violations: lastViolations, reviewRequired };
    }
    feedback = lastViolations.map((v) => `${v.path ? v.path + ': ' : ''}${v.message}`);
  }
  throw new PhaseFailed(phase, feedback ?? ['arsye e panjohur']);
}

export class PhaseFailed extends Error {
  phase: Phase;
  errors: string[];
  constructor(phase: Phase, errors: string[]) {
    super(`Faza ${phase} nuk ktheu dalje të vlefshme pas 2 provave: ${errors.slice(0, 3).join('; ')}`);
    this.phase = phase;
    this.errors = errors;
  }
}

export type PlanResult =
  | { status: 'needs_input'; brief: PhaseRun<'A'>; cost: CostTracker }
  | { status: 'awaiting_choice'; brief: PhaseRun<'A'>; strategy: PhaseRun<'B'>; concepts: PhaseRun<'C'>; cost: CostTracker };

/** Phases A–C. Stops for client input when the brief has blocking questions. */
export async function planConcepts(request: string, ctx: CreativeContext, deps: Deps): Promise<PlanResult> {
  const industry = getIndustry(ctx.industryId);
  if (!industry) throw new Error(`Industria ${ctx.industryId} nuk ekziston.`);
  const cost = new CostTracker(ctx.maxCostEur);
  const base = phaseContext(ctx, industry);

  const brief = await runPhase('A', base, request, deps, cost);
  if (brief.output.questions.length > 0) return { status: 'needs_input', brief, cost };

  const strategy = await runPhase('B', { ...base, brief: brief.output }, request, deps, cost, (s: PhaseBStrategy) => {
    const facts = [...ctx.brandBrain.facts, ctx.offer?.description ?? '', ctx.offer?.terms ?? '', ...ctx.catalog.map((c) => c.name)].join(' ');
    return s.proof.filter((pr) => wordOverlap(pr.text, facts) < 0.5).map((pr) => ({ code: 'proof_not_in_context', message: `Prova "${pr.text}" nuk mbështetet nga faktet në kontekst.` }));
  });

  const placements = brief.output.channels as PlacementId[];
  const concepts = await runPhase('C', { ...base, brief: brief.output, strategy: strategy.output }, request, deps, cost, (c: PhaseCConcepts) => [
    ...checkConcepts(c.concepts, ctx.industryId, placements),
    ...checkSimilarity(c.concepts, ctx.recentCompetitorConcepts),
  ]);
  return { status: 'awaiting_choice', brief, strategy, concepts, cost };
}

export interface VariantResult {
  assetIndex: number;
  placement: PlacementId;
  status: 'passed' | 'template_fallback' | 'human_review' | 'budget_stopped';
  source: 'ai_background' | 'template';
  attempts: number;
  variant?: RenderedVariant;
  image?: { mimeType: string; base64: string };
  checks: CheckResult[];
  modelCheck?: PhaseECheck;
}

export interface ProduceResult {
  spec: PhaseRun<'D'>;
  variants: VariantResult[];
  approval: ApprovalRoute;
  cost: CostTracker;
}

/** Phase D, generation and phase E for the concept the client picked. */
export async function produceCreatives(
  plan: Extract<PlanResult, { status: 'awaiting_choice' }>, conceptIndex: number, ctx: CreativeContext, deps: Deps,
): Promise<ProduceResult> {
  const industry = getIndustry(ctx.industryId)!;
  const concept = plan.concepts.output.concepts[conceptIndex];
  if (!concept) throw new Error(`Koncepti ${conceptIndex} nuk ekziston.`);
  const cost = plan.cost;
  const approvedPrices = [...(ctx.offer?.approvedPrices ?? []), ...ctx.catalog.map((c) => c.price).filter((p): p is string => !!p)];
  const facts = [...ctx.brandBrain.facts, ctx.offer?.description ?? '', ctx.offer?.terms ?? ''].join(' ');
  const base = phaseContext(ctx, industry, { brief: plan.brief.output, strategy: plan.strategy.output, chosen_concept: concept });

  const spec = await runPhase('D', base, 'Krijo specifikimin për konceptin e zgjedhur.', deps, cost, (d: PhaseDSpec) =>
    d.assets.flatMap((a, i) => checkAssetSpec(a, approvedPrices, facts, i)));

  const variants: VariantResult[] = [];
  const perAsset = deps.variantsPerAsset ?? 4;
  const maxRegen = deps.maxRegenerations ?? 2;

  for (const [assetIndex, asset] of spec.output.assets.entries()) {
    for (let n = 0; n < perAsset; n++) {
      try {
        variants.push(await produceOne(asset, assetIndex, base, ctx, deps, cost, approvedPrices, maxRegen));
      } catch (err) {
        if (err instanceof BudgetExceeded) {
          variants.push({ assetIndex, placement: asset.placement, status: 'budget_stopped', source: 'template', attempts: 0, checks: [{ name: 'budget', pass: false, reason: err.message }] });
          return { spec, variants, approval: 'human', cost };
        }
        throw err;
      }
    }
  }
  const anyReview = spec.reviewRequired || variants.some((v) => v.status === 'human_review');
  const route = approvalRoute(industry.risk, ctx.ownerAllowsAutopilot, 'new_creative');
  return { spec, variants, approval: anyReview ? 'human' : route, cost };
}

async function produceOne(
  asset: AssetSpec, assetIndex: number, base: Record<string, unknown>, ctx: CreativeContext, deps: Deps, cost: CostTracker,
  approvedPrices: string[], maxRegen: number,
): Promise<VariantResult> {
  let reasons: string[] = [];
  let last: { checks: CheckResult[]; modelCheck?: PhaseECheck } = { checks: [] };
  for (let attempt = 1; attempt <= 1 + maxRegen; attempt++) {
    cost.ensure('gjenerimi i sfondit');
    const prompt = reasons.length ? `${asset.layers.background_prompt}\n\nShmang: ${reasons.join('; ')}` : asset.layers.background_prompt;
    const bg = await deps.image.generateBackground({ prompt, ratio: asset.ratio });
    cost.add(`sfondi ${asset.placement} (prova ${attempt})`, bg.usage);
    const { variant, image } = await deps.renderer.render(asset, bg, ctx);
    const checks = runDeterministicChecks(variant, { approvedPrices, forbiddenWords: ctx.brandBrain.forbiddenWords });
    const failedCode = checks.filter((c) => !c.pass);
    let modelCheck: PhaseECheck | undefined;
    if (failedCode.length === 0) {
      const e = await runPhase('E', { ...base, variant_id: variant.id, asset, code_checks: checks }, 'Kontrollo variantin.', deps, cost, () => [], [image]);
      modelCheck = e.output;
    }
    last = { checks, modelCheck };
    if (failedCode.length === 0 && modelCheck?.overall_pass) {
      return { assetIndex, placement: asset.placement, status: 'passed', source: 'ai_background', attempts: attempt, variant, image, checks, modelCheck };
    }
    reasons = [...failedCode.map((c) => c.reason), ...(modelCheck?.checks.filter((c) => !c.pass).map((c) => c.reason) ?? [])];
  }
  // Fallback: template only (no AI background), deterministic checks only.
  const { variant, image } = await deps.renderer.render(asset, null, ctx);
  const checks = runDeterministicChecks(variant, { approvedPrices, forbiddenWords: ctx.brandBrain.forbiddenWords });
  const ok = checks.every((c) => c.pass);
  return { assetIndex, placement: asset.placement, status: ok ? 'template_fallback' : 'human_review', source: 'template', attempts: 1 + maxRegen, variant, image, checks: ok ? checks : [...last.checks, ...checks], modelCheck: last.modelCheck };
}
