# TEST_REPORT

Run on 2026-12-08 in the build environment (Node 22.23, PostgreSQL 16.15). Providers are **mocks** (scripted answers, `tests/mocks.ts`); no real Gemini call was made.

## TypeScript — `npm test`

28 tests, 28 passed, 0 failed.

Pipeline (11): full A→E flow; blocking questions stop before B; invalid JSON retried once with feedback; two invalid answers raise `PhaseFailed`; diversity/avoided-style violations sent back once; surviving violations mark review; unapproved price flagged and routed to a human; regeneration ×2 then template fallback; health (high risk) always human; cost cap stops generation; injected tags in the client request stay fenced.

Units (17): 14 styles / 25 profiles consistency; schema A/C/D bounds; fenced JSON parsing; diversity; avoided style; hook length; price normalization and approval; unsupported numbers; asset spec (price, text in background); competitor similarity; approval routes; WCAG contrast; missing diacritics (and "te"/"ne" not flagged); safe zone on Reels; prompt fencing.

Typecheck: `tsc --noEmit` clean (run with locally available `@types/node`).

## SQL — `supabase/tests/creative_director_test.sql`

Passed on a throwaway PostgreSQL 16 with a stub of Supabase's `auth.uid()`:
counts (14 / 25 / 4, one high-risk industry); avoided style cannot be suggested; job idempotency; cost grows, never past the cap, never negative; RLS — members see only their workspace, cannot insert into another, cross-workspace similarity only through `recent_competitor_concepts`.

## Not tested

Live Gemini calls, real image rendering, Supabase-hosted RLS with real JWTs, end-to-end with a real business.
