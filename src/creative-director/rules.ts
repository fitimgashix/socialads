// Business rules enforced in code (never only in the prompt).

import { getIndustry, type IndustryProfile, type RiskLevel } from './data/industries.ts';
import { PLACEMENTS, type PlacementId } from './data/placements.ts';
import { getStyle } from './data/styles.ts';
import { lookAllowed } from './data/looks.ts';
import type { AssetSpec, Concept } from './schemas.ts';

export interface Violation { code: string; message: string; path?: string }

const norm = (s: string) => s.normalize('NFC').toLocaleLowerCase('sq').replace(/\s+/g, ' ').trim();

/** With 3 concepts: at least 2 different styles and 2 different hook types. */
export function checkConceptDiversity(concepts: Concept[]): Violation[] {
  if (concepts.length < 3) return [];
  const out: Violation[] = [];
  if (new Set(concepts.map((c) => c.style_id)).size < 2) out.push({ code: 'diversity_style', message: 'Tri konceptet duhet të kenë të paktën 2 stile të ndryshme.' });
  if (new Set(concepts.map((c) => c.hook_type)).size < 2) out.push({ code: 'diversity_hook', message: 'Tri konceptet duhet të kenë të paktën 2 lloje hook-u të ndryshme.' });
  return out;
}

/** Style must exist and must not be the industry's avoided style. */
export function checkStyleAllowed(styleId: number, industry: IndustryProfile, path = 'style_id'): Violation[] {
  if (!getStyle(styleId)) return [{ code: 'style_unknown', message: `Stili ${styleId} nuk ekziston.`, path }];
  if (styleId === industry.avoidStyle) return [{ code: 'style_avoided', message: `Stili ${styleId} shmanget për industrinë "${industry.nameSq}".`, path }];
  return [];
}

export function checkConcepts(concepts: Concept[], industryId: number, placements: PlacementId[]): Violation[] {
  const industry = getIndustry(industryId);
  if (!industry) return [{ code: 'industry_unknown', message: `Industria ${industryId} nuk ekziston.` }];
  const out = checkConceptDiversity(concepts);
  const limit = Math.min(...placements.map((p) => PLACEMENTS[p].maxChars.hook));
  const hLimit = Math.min(...placements.map((p) => PLACEMENTS[p].maxChars.headline));
  concepts.forEach((c, i) => {
    out.push(...checkStyleAllowed(c.style_id, industry, `concepts[${i}].style_id`));
    if ([...c.hook].length > limit) out.push({ code: 'length_hook', message: `Hook-u ka ${[...c.hook].length} karaktere (maks. ${limit}).`, path: `concepts[${i}].hook` });
    if (!lookAllowed(c.look, industryId)) out.push({ code: 'look_not_allowed', message: `Pamja "${c.look}" nuk ofrohet për industrinë "${industry.nameSq}".`, path: `concepts[${i}].look` });
    if ((c.look === 'hybrid') !== (c.look_emphasis !== null)) out.push({ code: 'look_emphasis', message: 'look_emphasis vendoset vetëm (dhe gjithmonë) te pamja hybrid.', path: `concepts[${i}].look_emphasis` });
    if ([...c.headline].length > hLimit) out.push({ code: 'length_headline', message: `Titulli ka ${[...c.headline].length} karaktere (maks. ${hLimit}).`, path: `concepts[${i}].headline` });
  });
  return out;
}

/** Normalizes a price string so "6,50 €", "€6.50" and "6.50€" compare equal. */
export function normalizePrice(s: string): string | null {
  const m = s.replace(/\s/g, '').match(/(\d+(?:[.,]\d{1,2})?)/);
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  return Number.isFinite(n) ? n.toFixed(2) : null;
}

/** Every price shown must be identical to an approved price from the catalog or offer. */
export function checkPrices(texts: { role: string; text: string }[], approvedPrices: string[], path = 'text_blocks'): Violation[] {
  const allowed = new Set(approvedPrices.map(normalizePrice).filter((x): x is string => x !== null));
  const out: Violation[] = [];
  texts.forEach((t, i) => {
    if (t.role !== 'price') return;
    const n = normalizePrice(t.text);
    if (n === null || !allowed.has(n)) out.push({ code: 'price_not_approved', message: `Çmimi "${t.text}" nuk është në katalog ose në ofertën e aprovuar.`, path: `${path}[${i}]` });
  });
  return out;
}

/**
 * Flags numbers that look like claims (percentages, money, "x2", counts with units)
 * when they do not appear anywhere in the approved facts.
 */
export function checkUnsupportedNumbers(copy: string, approvedFacts: string): Violation[] {
  const facts = norm(approvedFacts);
  const found = copy.match(/[-–]?\d+(?:[.,]\d+)?\s?(?:%|€|eur|euro|lek|x)|\b\d{2,}\+?\b/gi) ?? [];
  return found
    .filter((tok) => !facts.includes(norm(tok)) && !facts.includes(norm(tok).replace(/[^\d.,]/g, '')))
    .map((tok) => ({ code: 'unsupported_number', message: `Shifra "${tok.trim()}" nuk gjendet në faktet e aprovuara.` }));
}

export function checkAssetSpec(asset: AssetSpec, approvedPrices: string[], approvedFacts: string, index = 0): Violation[] {
  const spec = PLACEMENTS[asset.placement];
  const out: Violation[] = [];
  const path = `assets[${index}]`;
  if (!spec.ratios.includes(asset.ratio)) out.push({ code: 'ratio_invalid', message: `Raporti ${asset.ratio} nuk vlen për ${asset.placement}.`, path });
  out.push(...checkPrices(asset.layers.text_blocks, approvedPrices, `${path}.layers.text_blocks`));
  if (/(\d+\s?(%|€)|\bteksti?\b.*:|logo)/i.test(asset.layers.background_prompt)) {
    out.push({ code: 'text_in_background', message: 'background_prompt nuk duhet të kërkojë tekst, çmime ose logo.', path: `${path}.layers.background_prompt` });
  }
  if ([...asset.primary_text].length > spec.maxChars.primaryText) out.push({ code: 'length_primary', message: `Teksti kryesor tejkalon ${spec.maxChars.primaryText} karaktere.`, path });
  for (const b of asset.layers.text_blocks) {
    const max = b.role === 'cta' ? spec.maxChars.cta : b.role === 'hook' ? spec.maxChars.hook : b.role === 'headline' ? spec.maxChars.headline : Infinity;
    if ([...b.text].length > max) out.push({ code: `length_${b.role}`, message: `"${b.text}" tejkalon ${max} karaktere.`, path });
  }
  const copy = [asset.primary_text, ...asset.layers.text_blocks.filter((b) => b.role !== 'price').map((b) => b.text)].join(' ');
  out.push(...checkUnsupportedNumbers(copy, approvedFacts + ' ' + approvedPrices.join(' ')));
  return out;
}

/** Recent concepts of other businesses in the same industry + municipality (last 7 days). */
export interface RecentConcept { hook: string; style_id: number; hook_type: string }

export function checkSimilarity(concepts: Concept[], recent: RecentConcept[]): Violation[] {
  const hooks = new Set(recent.map((r) => norm(r.hook)));
  const pairs = new Set(recent.map((r) => `${r.style_id}|${r.hook_type}`));
  const out: Violation[] = [];
  concepts.forEach((c, i) => {
    if (hooks.has(norm(c.hook))) out.push({ code: 'similar_hook', message: 'Ky hook është përdorur këtë javë nga një biznes konkurrent.', path: `concepts[${i}].hook` });
    else if (pairs.has(`${c.style_id}|${c.hook_type}`)) out.push({ code: 'similar_combo', message: 'E njëjta kombinim stili dhe hook-u u përdor këtë javë nga një konkurrent.', path: `concepts[${i}]` });
  });
  return out;
}

export type ApprovalRoute = 'autopilot' | 'policy_check_then_autopilot' | 'human';

/** High risk: always a human. Medium: policy check, autopilot only for small changes. */
export function approvalRoute(risk: RiskLevel, ownerAllowsAutopilot: boolean, change: 'new_creative' | 'small_budget_change'): ApprovalRoute {
  if (risk === 'high' || !ownerAllowsAutopilot) return 'human';
  if (risk === 'medium') return change === 'small_budget_change' ? 'policy_check_then_autopilot' : 'human';
  return 'autopilot';
}
