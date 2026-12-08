// Look modes (from the photographer master prompt): how strong the photographic
// treatment is. The client picks in plain words; code turns the choice into
// (1) deterministic grade parameters the renderer applies to the business's own
// product photo and (2) one short sentence appended to the background prompt.
// The product photo is never recoloured: the renderer's grade only adjusts tone,
// contrast and saturation, and the colour-drift check guards product colours.

import type { LookEmphasis, LookMode } from '../schemas.ts';
export type { LookEmphasis, LookMode };

export interface LookOption { id: LookMode; nameSq: string; descriptionSq: string }

export const LOOK_MODES: readonly LookOption[] = [
  { id: 'natural', nameSq: 'Natyrale', descriptionSq: 'Ngjyra dhe dritë të besueshme, pamje e pastër dhe njerëzore.' },
  { id: 'punchy', nameSq: 'Me impakt', descriptionSq: 'Kontrast dhe ngjyra më të forta që bien në sy në feed.' },
  { id: 'hybrid', nameSq: 'Hibride', descriptionSq: 'Bazë natyrale me një element të theksuar.' },
] as const;

export const LOOK_EMPHASES: Record<LookEmphasis, string> = {
  color: 'Ngjyra',
  contrast: 'Kontrasti',
  light: 'Drita',
  background: 'Sfondi',
};

/**
 * Grade parameters for the renderer (e.g. Sharp: modulate/linear/sharpen).
 * INITIAL VALUES — calibrate on reference photos per industry before production.
 *  contrast: S-curve strength 0–1 · saturation: multiplier · sharpen: 0–1 · clarity: local contrast 0–1
 */
export interface GradeParams { contrast: number; saturation: number; sharpen: number; clarity: number; brightness: number }

const NATURAL: GradeParams = { contrast: 0.15, saturation: 1.0, sharpen: 0.2, clarity: 0.0, brightness: 1.0 };
const PUNCHY: GradeParams = { contrast: 0.35, saturation: 1.12, sharpen: 0.4, clarity: 0.25, brightness: 1.0 };

/** Industries where the punchy look is not offered (credibility first). */
export const NO_PUNCHY_INDUSTRIES: readonly number[] = [12 /* shëndet */, 17 /* patundshmëri */];

export function gradeFor(look: LookMode, emphasis: LookEmphasis | null = null): GradeParams {
  if (look === 'natural') return { ...NATURAL };
  if (look === 'punchy') return { ...PUNCHY };
  const g = { ...NATURAL };
  if (emphasis === 'color') g.saturation = 1.1;
  else if (emphasis === 'contrast') { g.contrast = 0.3; g.clarity = 0.15; }
  else if (emphasis === 'light') g.brightness = 1.05;
  // 'background' changes only the generated scene (see backgroundSentence), not the product grade.
  return g;
}

/** Positive phrasing only (naming defects can make image models draw them). */
export function backgroundSentence(look: LookMode, emphasis: LookEmphasis | null = null): string {
  if (look === 'punchy') return 'Bold, energetic commercial look: clear separation between subject and background, vivid but true colors, clean sharp light.';
  const base = 'Natural, believable commercial look: true colors, soft controlled light, gentle contrast.';
  if (look === 'natural') return base;
  const extra: Record<LookEmphasis, string> = {
    color: ' Richer, more saturated scene colors in the brand palette.',
    contrast: ' Stronger tonal contrast in the scene.',
    light: ' Brighter, more luminous light in the scene.',
    background: ' A bolder, more graphic background in the brand colors.',
  };
  return base + (emphasis ? extra[emphasis] : '');
}

export function lookAllowed(look: LookMode, industryId: number): boolean {
  return !(look === 'punchy' && NO_PUNCHY_INDUSTRIES.includes(industryId));
}
