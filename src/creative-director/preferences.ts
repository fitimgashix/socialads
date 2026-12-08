// Learns which design styles and looks a business prefers from its own choices
// (style_choices), so the picker opens with what this client likes first.
// Rules from spec 4.0 §26: one selection never overrides the industry defaults;
// preferences are a ranking hint below brand and safety rules; resettable.

import { getIndustry } from './data/industries.ts';
import { DESIGN_STYLES } from './data/styles.ts';
import { lookAllowed } from './data/looks.ts';
import type { LookMode } from './schemas.ts';

export interface StyleChoiceRecord {
  style_id: number;
  choice: 'picked' | 'rejected' | 'liked_in_picker';
  look?: LookMode;
  created_at: Date;
}

const WEIGHT = { picked: 2, liked_in_picker: 1, rejected: -1.5 } as const;
/** Older choices count less: a choice loses half its weight every 60 days. */
export const HALF_LIFE_DAYS = 60;
/** A style the industry does not suggest needs at least this many positive choices to be promoted. */
export const MIN_SIGNALS_TO_PROMOTE = 2;

const decay = (at: Date, now: Date) => 0.5 ** (Math.max(0, now.getTime() - at.getTime()) / 86_400_000 / HALF_LIFE_DAYS);

export interface RankedStyle { style_id: number; score: number; reason: 'industry' | 'client_history' | 'both' }

/**
 * Returns allowed styles ordered for this business. Industry suggestions start
 * with 3 / 2 / 1 points; the client's decayed choices are added. The industry's
 * avoided style never appears.
 */
export function rankStyles(industryId: number, history: StyleChoiceRecord[], now = new Date()): RankedStyle[] {
  const industry = getIndustry(industryId);
  if (!industry) return [];
  const base = new Map<number, number>(industry.suggestedStyles.map((id, i) => [id, 3 - i]));
  const learned = new Map<number, number>();
  const positives = new Map<number, number>();
  for (const h of history) {
    learned.set(h.style_id, (learned.get(h.style_id) ?? 0) + WEIGHT[h.choice] * decay(h.created_at, now));
    if (h.choice !== 'rejected') positives.set(h.style_id, (positives.get(h.style_id) ?? 0) + 1);
  }
  const out: RankedStyle[] = [];
  for (const s of DESIGN_STYLES) {
    if (s.id === industry.avoidStyle) continue;
    const b = base.get(s.id) ?? 0;
    let l = learned.get(s.id) ?? 0;
    if (b === 0 && (positives.get(s.id) ?? 0) < MIN_SIGNALS_TO_PROMOTE) l = Math.min(l, 0);
    const score = Math.round((b + l) * 100) / 100;
    if (score <= 0 && b === 0) continue;
    out.push({ style_id: s.id, score, reason: b > 0 && l !== 0 ? 'both' : b > 0 ? 'industry' : 'client_history' });
  }
  return out.sort((x, y) => y.score - x.score || x.style_id - y.style_id);
}

/** Most picked allowed look in the last choices, else natural. Needs 2 picks to move off the default. */
export function preferredLook(industryId: number, history: StyleChoiceRecord[], now = new Date()): LookMode {
  const score: Record<LookMode, number> = { natural: 0, punchy: 0, hybrid: 0 };
  const count: Record<LookMode, number> = { natural: 0, punchy: 0, hybrid: 0 };
  for (const h of history) {
    if (h.choice !== 'picked' || !h.look) continue;
    score[h.look] += decay(h.created_at, now);
    count[h.look]++;
  }
  const best = (Object.keys(score) as LookMode[])
    .filter((l) => lookAllowed(l, industryId) && count[l] >= MIN_SIGNALS_TO_PROMOTE)
    .sort((a, b) => score[b] - score[a])[0];
  return best ?? 'natural';
}
