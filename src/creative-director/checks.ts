// Deterministic quality checks for a rendered variant (phase E, code part).
// Visual checks (product untouched, brand match, message clarity) run in the
// model-based part of phase E.

import { PLACEMENTS, type PlacementId } from './data/placements.ts';
import { checkPrices } from './rules.ts';

export interface RenderedBlock {
  role: 'hook' | 'headline' | 'benefit' | 'price' | 'cta' | 'logo';
  text: string;
  /** Box as fractions of the canvas: 0 = top/left, 1 = bottom/right. */
  box: { x0: number; y0: number; x1: number; y1: number };
  color: string; // text hex
  background: string; // hex of the area behind the text
  fontPx: number;
}

export interface RenderedVariant { id: string; placement: PlacementId; blocks: RenderedBlock[] }

export interface CheckResult { name: string; pass: boolean; reason: string }

// Common Albanian words written without ë/ç → correct form.
const MISSING_DIACRITICS: Record<string, string> = {
  eshte: 'është', nje: 'një', jane: 'janë', per: 'për', cdo: 'çdo', cmimi: 'çmimi', cmim: 'çmim',
  cmime: 'çmime', shtepi: 'shtëpi', shtepia: 'shtëpia', femije: 'fëmijë', femijet: 'fëmijët',
  ketu: 'këtu', kete: 'këtë', keto: 'këto', dhurate: 'dhuratë', shume: 'shumë', mire: 'mirë',
  vetem: 'vetëm', porosite: 'porositë',
  // "te" and "ne" are left out on purpose: both are valid Albanian words too.
};

/** Words that are very likely Albanian written without diacritics. */
export function findMissingDiacritics(text: string): { word: string; suggestion: string }[] {
  const out: { word: string; suggestion: string }[] = [];
  for (const raw of text.split(/[^A-Za-zÇçËë]+/)) {
    const w = raw.toLowerCase();
    const fix = w ? MISSING_DIACRITICS[w] : undefined;
    if (fix) out.push({ word: raw, suggestion: fix });
  }
  return out;
}

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two hex colors. */
export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

export function runDeterministicChecks(
  v: RenderedVariant,
  ctx: { approvedPrices: string[]; forbiddenWords: string[] },
): CheckResult[] {
  const spec = PLACEMENTS[v.placement];
  const textBlocks = v.blocks.filter((b) => b.role !== 'logo');
  const results: CheckResult[] = [];

  const priceIssues = checkPrices(textBlocks, ctx.approvedPrices);
  results.push({ name: 'price_matches_catalog', pass: priceIssues.length === 0, reason: priceIssues.map((i) => i.message).join(' ') || 'OK' });

  const lengthIssues = textBlocks.filter((b) => {
    const max = b.role === 'cta' ? spec.maxChars.cta : b.role === 'hook' ? spec.maxChars.hook : b.role === 'headline' ? spec.maxChars.headline : Infinity;
    return [...b.text].length > max;
  });
  results.push({ name: 'text_length', pass: lengthIssues.length === 0, reason: lengthIssues.map((b) => `"${b.text}" shumë i gjatë`).join(' ') || 'OK' });

  const allText = textBlocks.map((b) => b.text).join(' ');
  const spelling = findMissingDiacritics(allText);
  results.push({ name: 'albanian_spelling', pass: spelling.length === 0, reason: spelling.map((s) => `${s.word} → ${s.suggestion}`).join(', ') || 'OK' });

  const lower = allText.toLocaleLowerCase('sq');
  const forbidden = ctx.forbiddenWords.filter((w) => w && lower.includes(w.toLocaleLowerCase('sq')));
  results.push({ name: 'brand_forbidden_words', pass: forbidden.length === 0, reason: forbidden.length ? `Fjalë të ndaluara: ${forbidden.join(', ')}` : 'OK' });

  const lowContrast = textBlocks.filter((b) => contrastRatio(b.color, b.background) < (b.fontPx >= 32 ? 3 : 4.5));
  results.push({ name: 'contrast', pass: lowContrast.length === 0, reason: lowContrast.map((b) => `"${b.text}" ${contrastRatio(b.color, b.background).toFixed(2)}:1`).join(', ') || 'OK' });

  const outside = v.blocks.filter((b) => b.box.y0 < spec.safeTop || b.box.y1 > 1 - spec.safeBottom || b.box.x0 < 0 || b.box.x1 > 1);
  results.push({ name: 'safe_zone', pass: outside.length === 0, reason: outside.map((b) => `${b.role} jashtë zonës së sigurt`).join(', ') || 'OK' });

  return results;
}
