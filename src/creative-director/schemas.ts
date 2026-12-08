// Phase output schemas with a small dependency-free validator.
// (Zod is the intended library; the build environment could not install packages.
//  The shapes below map 1:1 to Zod objects if the project adopts it.)

export type Objective = 'awareness' | 'traffic' | 'leads' | 'sales' | 'bookings' | 'loyalty';
export type Channel = 'meta_feed' | 'meta_story' | 'meta_reel' | 'tiktok';
export type HookType = 'problem' | 'result' | 'curiosity' | 'question' | 'demo' | 'comparison' | 'myth' | 'story' | 'testimonial' | 'offer';
export type TextRole = 'hook' | 'headline' | 'benefit' | 'price' | 'cta';
export type EAction = 'approve_queue' | 'regenerate' | 'template_fallback' | 'human_review';

export interface PhaseABrief {
  objective: Objective;
  audience: { who: string; need: string; objections: string[] };
  offer: { product_id: string | null; benefit: string; terms: string | null };
  channels: Channel[];
  cta: string;
  missing_fields: string[];
  questions: string[];
  /** Tap-to-answer choices per question (same index as `questions`); empty list = free text. */
  question_options: string[][];
  assumptions: string[];
  confidence: number;
  review_required: boolean;
}

export interface PhaseBStrategy {
  communication_problem: string;
  insight: string;
  key_message: string;
  proof: { text: string; source: 'brand_brain' | 'offer' | 'catalog' }[];
  tone: string;
  /** Feeling the asset should leave (one or two words). */
  emotion: string;
  /** What the image must show to make the message believable: a real detail from the business's photos or facts. */
  visual_proof: string;
  kpi: string;
  confidence: number;
  review_required: boolean;
}

export type LookMode = 'natural' | 'punchy' | 'hybrid';
export type LookEmphasis = 'color' | 'contrast' | 'light' | 'background';

export interface Concept {
  name: string;
  style_id: number;
  hook_type: HookType;
  rationale: string;
  hook: string;
  headline: string;
  cta: string;
  risk: string;
  /** Proposed look; the client can change it. Code validates it per industry. */
  look: LookMode;
  look_emphasis: LookEmphasis | null;
}
export interface PhaseCConcepts { concepts: Concept[]; confidence: number; review_required: boolean }

export interface TextBlock { role: TextRole; text: string; position: string }
export interface AssetSpec {
  placement: Channel;
  ratio: '1:1' | '4:5' | '9:16';
  composition: string;
  layers: { background_prompt: string; product_image_id: string | null; text_blocks: TextBlock[]; logo: boolean };
  primary_text: string;
  safe_zone_respected: boolean;
}
export interface PhaseDSpec { assets: AssetSpec[]; confidence: number; review_required: boolean }

export interface PhaseECheck {
  variant_id: string;
  checks: { name: string; pass: boolean; reason: string }[];
  policy_flags: string[];
  overall_pass: boolean;
  action: EAction;
  confidence: number;
}

export type PhotoVerdict = 'yes' | 'after_auto_fix' | 'reshoot_recommended';
export type AutoFix = 'exposure' | 'white_balance' | 'straighten' | 'crop' | 'background_cleanup' | 'background_replace';

/** Photo critique for the business owner ("Vlerëso fotografinë"). */
export interface PhaseFCritique {
  usable_as_is: PhotoVerdict;
  auto_fixable: AutoFix[];
  top_fixes: { issue: string; action: string }[];
  reshoot_tips: string[];
  strengths: string;
  integrity_notes: string[];
  confidence: number;
}

export type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] };

// ---- tiny validator --------------------------------------------------------
type Check = (v: unknown, path: string, errs: string[]) => void;

const str = (opts: { nullable?: boolean; min?: number } = {}): Check => (v, p, e) => {
  if (v === null && opts.nullable) return;
  if (typeof v !== 'string') return void e.push(`${p}: duhet string${opts.nullable ? ' ose null' : ''}`);
  if (opts.min !== undefined && v.trim().length < opts.min) e.push(`${p}: shumë i shkurtër`);
};
const bool: Check = (v, p, e) => { if (typeof v !== 'boolean') e.push(`${p}: duhet boolean`); };
const num = (min: number, max: number): Check => (v, p, e) => {
  if (typeof v !== 'number' || Number.isNaN(v) || v < min || v > max) e.push(`${p}: duhet numër ${min}–${max}`);
};
const oneOf = (values: readonly string[]): Check => (v, p, e) => {
  if (typeof v !== 'string' || !values.includes(v)) e.push(`${p}: vlerë e palejuar (${String(v)})`);
};
const arr = (item: Check, opts: { min?: number; max?: number } = {}): Check => (v, p, e) => {
  if (!Array.isArray(v)) return void e.push(`${p}: duhet listë`);
  if (opts.min !== undefined && v.length < opts.min) e.push(`${p}: të paktën ${opts.min} elemente`);
  if (opts.max !== undefined && v.length > opts.max) e.push(`${p}: maksimumi ${opts.max} elemente`);
  v.forEach((x, i) => item(x, `${p}[${i}]`, e));
};
const obj = (shape: Record<string, Check>): Check => (v, p, e) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return void e.push(`${p}: duhet objekt`);
  const o = v as Record<string, unknown>;
  for (const [k, check] of Object.entries(shape)) {
    if (!(k in o)) { e.push(`${p}.${k}: mungon`); continue; }
    check(o[k], `${p}.${k}`, e);
  }
};
const int = (min: number, max: number): Check => (v, p, e) => {
  if (!Number.isInteger(v) || (v as number) < min || (v as number) > max) e.push(`${p}: duhet numër i plotë ${min}–${max}`);
};

const OBJECTIVES = ['awareness', 'traffic', 'leads', 'sales', 'bookings', 'loyalty'] as const;
const CHANNELS = ['meta_feed', 'meta_story', 'meta_reel', 'tiktok'] as const;
const HOOKS = ['problem', 'result', 'curiosity', 'question', 'demo', 'comparison', 'myth', 'story', 'testimonial', 'offer'] as const;
const ROLES = ['hook', 'headline', 'benefit', 'price', 'cta'] as const;
const ACTIONS = ['approve_queue', 'regenerate', 'template_fallback', 'human_review'] as const;
const LOOKS = ['natural', 'punchy', 'hybrid'] as const;
const EMPHASES = ['color', 'contrast', 'light', 'background'] as const;
export const AUTO_FIXES = ['exposure', 'white_balance', 'straighten', 'crop', 'background_cleanup', 'background_replace'] as const;
const nullable = (c: Check): Check => (v, p, e) => { if (v !== null) c(v, p, e); };
const maxLen = (n: number): Check => (v, p, e) => {
  if (typeof v !== 'string') return void e.push(`${p}: duhet string`);
  if (v.trim().length === 0) e.push(`${p}: shumë i shkurtër`);
  if ([...v].length > n) e.push(`${p}: maksimumi ${n} karaktere`);
};
const meta = { confidence: num(0, 1), review_required: bool };

export const SCHEMAS = {
  A: obj({
    objective: oneOf(OBJECTIVES),
    audience: obj({ who: str({ min: 1 }), need: str({ min: 1 }), objections: arr(str()) }),
    offer: obj({ product_id: str({ nullable: true }), benefit: str({ min: 1 }), terms: str({ nullable: true }) }),
    channels: arr(oneOf(CHANNELS), { min: 1 }),
    cta: str({ min: 1 }),
    missing_fields: arr(str()),
    questions: arr(str(), { max: 3 }),
    question_options: arr(arr(maxLen(40), { max: 4 }), { max: 3 }),
    assumptions: arr(str()),
    ...meta,
  }),
  B: obj({
    communication_problem: str({ min: 1 }), insight: str({ min: 1 }), key_message: str({ min: 1 }),
    proof: arr(obj({ text: str({ min: 1 }), source: oneOf(['brand_brain', 'offer', 'catalog']) })),
    tone: str({ min: 1 }), emotion: str({ min: 1 }), visual_proof: str({ min: 1 }), kpi: str({ min: 1 }), ...meta,
  }),
  C: obj({
    concepts: arr(obj({
      name: str({ min: 1 }), style_id: int(1, 14), hook_type: oneOf(HOOKS), rationale: str({ min: 1 }),
      hook: str({ min: 1 }), headline: str({ min: 1 }), cta: str({ min: 1 }), risk: str(),
      look: oneOf(LOOKS), look_emphasis: nullable(oneOf(EMPHASES)),
    }), { min: 1, max: 3 }),
    ...meta,
  }),
  D: obj({
    assets: arr(obj({
      placement: oneOf(CHANNELS), ratio: oneOf(['1:1', '4:5', '9:16']), composition: str({ min: 1 }),
      layers: obj({
        background_prompt: str({ min: 1 }), product_image_id: str({ nullable: true }),
        text_blocks: arr(obj({ role: oneOf(ROLES), text: str({ min: 1 }), position: str({ min: 1 }) }), { min: 1 }),
        logo: bool,
      }),
      primary_text: str(), safe_zone_respected: bool,
    }), { min: 1 }),
    ...meta,
  }),
  E: obj({
    variant_id: str({ min: 1 }),
    checks: arr(obj({ name: str({ min: 1 }), pass: bool, reason: str() }), { min: 1 }),
    policy_flags: arr(str()), overall_pass: bool, action: oneOf(ACTIONS), confidence: num(0, 1),
  }),
  F: obj({
    usable_as_is: oneOf(['yes', 'after_auto_fix', 'reshoot_recommended']),
    auto_fixable: arr(oneOf(AUTO_FIXES)),
    top_fixes: arr(obj({ issue: maxLen(160), action: maxLen(160) }), { max: 3 }),
    reshoot_tips: arr(maxLen(160), { max: 3 }),
    strengths: maxLen(200),
    integrity_notes: arr(maxLen(160), { max: 3 }),
    confidence: num(0, 1),
  }),
} as const;

export type Phase = keyof typeof SCHEMAS;
export interface PhaseOutputs { A: PhaseABrief; B: PhaseBStrategy; C: PhaseCConcepts; D: PhaseDSpec; E: PhaseECheck; F: PhaseFCritique }

export function validatePhase<P extends Phase>(phase: P, value: unknown): Result<PhaseOutputs[P]> {
  const errors: string[] = [];
  SCHEMAS[phase](value, phase, errors);
  return errors.length ? { ok: false, errors } : { ok: true, value: value as PhaseOutputs[P] };
}

/** Parses model text that should be bare JSON; tolerates a ```json fence. */
export function parseModelJson(text: string): Result<unknown> {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch (err) {
    return { ok: false, errors: [`JSON i pavlefshëm: ${(err as Error).message}`] };
  }
}
