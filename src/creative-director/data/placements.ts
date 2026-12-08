// Placement specifications used by phases C–E.
// Text limits and safe zones are INITIAL VALUES: re-verify against Meta's and
// TikTok's current ad specs before production and keep them in config/DB.

export type PlacementId = 'meta_feed' | 'meta_story' | 'meta_reel' | 'tiktok';
export type Ratio = '1:1' | '4:5' | '9:16';

export interface PlacementSpec {
  id: PlacementId;
  ratios: Ratio[];
  widthPx: number;
  heightPx: number;
  /** Fraction of the height to keep free of text/logo at the top and bottom. */
  safeTop: number;
  safeBottom: number;
  maxChars: { hook: number; headline: number; primaryText: number; cta: number };
  verifiedAgainstPlatformDocs: false;
}

export const PLACEMENTS: Record<PlacementId, PlacementSpec> = {
  meta_feed: { id: 'meta_feed', ratios: ['1:1', '4:5'], widthPx: 1080, heightPx: 1350, safeTop: 0, safeBottom: 0, maxChars: { hook: 40, headline: 40, primaryText: 125, cta: 20 }, verifiedAgainstPlatformDocs: false },
  meta_story: { id: 'meta_story', ratios: ['9:16'], widthPx: 1080, heightPx: 1920, safeTop: 0.14, safeBottom: 0.2, maxChars: { hook: 40, headline: 40, primaryText: 125, cta: 20 }, verifiedAgainstPlatformDocs: false },
  meta_reel: { id: 'meta_reel', ratios: ['9:16'], widthPx: 1080, heightPx: 1920, safeTop: 0.14, safeBottom: 0.35, maxChars: { hook: 40, headline: 40, primaryText: 125, cta: 20 }, verifiedAgainstPlatformDocs: false },
  tiktok: { id: 'tiktok', ratios: ['9:16'], widthPx: 1080, heightPx: 1920, safeTop: 0.08, safeBottom: 0.25, maxChars: { hook: 40, headline: 40, primaryText: 100, cta: 20 }, verifiedAgainstPlatformDocs: false },
};
