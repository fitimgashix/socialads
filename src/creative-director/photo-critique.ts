// "Vlerëso fotografinë": deterministic part of the photo critique (phase F).
// The model describes what it sees; code measures and has the last word on
// resolution, sharpness and exposure, so a confident model cannot call a blurry
// or tiny photo "ready".

import { PLACEMENTS, type PlacementId } from './data/placements.ts';
import type { AutoFix, PhaseFCritique, PhotoVerdict } from './schemas.ts';

/** Measured by the image analyzer on the server (e.g. Sharp stats + a Laplacian pass). */
export interface PhotoMetrics {
  width: number;
  height: number;
  /** Variance of the Laplacian on the 0–255 grayscale image; low = blurry. */
  laplacianVariance: number;
  /** Mean luminance 0–255. */
  meanLuma: number;
  /** Share of pixels clipped to pure black or white, 0–1. */
  clippedShare: number;
}

/** Measures a photo. Implemented next to the renderer (Sharp/OpenCV); tests use fixed metrics. */
export interface PhotoAnalyzer { analyze(image: { mimeType: string; base64: string }): Promise<PhotoMetrics> }

/** INITIAL THRESHOLDS — calibrate on real phone photos before production. */
export const PHOTO_THRESHOLDS = {
  /** Shortest side relative to the placement's width (1080 px) below which a reshoot is needed. */
  minShortSideRatio: 0.75,
  blurVariance: 60,
  darkLuma: 55,
  brightLuma: 210,
  maxClippedShare: 0.12,
} as const;

export interface MetricFinding { code: 'low_resolution' | 'blurry' | 'too_dark' | 'too_bright' | 'clipped'; messageSq: string }

export function measureFindings(m: PhotoMetrics, placement: PlacementId): MetricFinding[] {
  const out: MetricFinding[] = [];
  const minSide = Math.round(PLACEMENTS[placement].widthPx * PHOTO_THRESHOLDS.minShortSideRatio);
  if (Math.min(m.width, m.height) < minSide) out.push({ code: 'low_resolution', messageSq: `Fotoja është e vogël (${m.width}×${m.height}). Duhen të paktën ${minSide} px në anën më të shkurtër.` });
  if (m.laplacianVariance < PHOTO_THRESHOLDS.blurVariance) out.push({ code: 'blurry', messageSq: 'Fotoja është e turbullt. Mbaje telefonin të palëvizur dhe prek produktin në ekran për fokus.' });
  if (m.meanLuma < PHOTO_THRESHOLDS.darkLuma) out.push({ code: 'too_dark', messageSq: 'Fotoja është shumë e errët.' });
  if (m.meanLuma > PHOTO_THRESHOLDS.brightLuma) out.push({ code: 'too_bright', messageSq: 'Fotoja është shumë e ndriçuar.' });
  if (m.clippedShare > PHOTO_THRESHOLDS.maxClippedShare) out.push({ code: 'clipped', messageSq: 'Pjesë të fotos janë krejt të bardha ose krejt të zeza dhe detajet aty kanë humbur.' });
  return out;
}

const RANK: Record<PhotoVerdict, number> = { yes: 0, after_auto_fix: 1, reshoot_recommended: 2 };
const worst = (a: PhotoVerdict, b: PhotoVerdict): PhotoVerdict => (RANK[a] >= RANK[b] ? a : b);

/**
 * Merges measurements into the model's critique. Measurements can only make the
 * verdict stricter, never more lenient.
 */
export function applyMetricOverrides(c: PhaseFCritique, m: PhotoMetrics, placement: PlacementId): PhaseFCritique & { measured: MetricFinding[] } {
  const found = measureFindings(m, placement);
  let verdict = c.usable_as_is;
  const fixes = new Set<AutoFix>(c.auto_fixable);
  for (const f of found) {
    if (f.code === 'low_resolution' || f.code === 'blurry' || f.code === 'clipped') verdict = worst(verdict, 'reshoot_recommended');
    else { verdict = worst(verdict, 'after_auto_fix'); fixes.add('exposure'); }
  }
  const reshootTips = verdict === 'reshoot_recommended' && c.reshoot_tips.length === 0
    ? found.filter((f) => f.code !== 'too_dark' && f.code !== 'too_bright').map((f) => f.messageSq).slice(0, 3)
    : c.reshoot_tips;
  return { ...c, usable_as_is: verdict, auto_fixable: [...fixes], reshoot_tips: reshootTips, measured: found };
}

/** Traffic-light label shown to the client. */
export const VERDICT_LABEL_SQ: Record<PhotoVerdict, string> = {
  yes: 'Gati për përdorim',
  after_auto_fix: 'Rregullohet automatikisht',
  reshoot_recommended: 'Rekomandohet foto e re',
};
