# TEST_REPORT

Run on 2026-12-08 in the build environment (Node 22.23, PostgreSQL 16.15). Providers are **mocks** (scripted answers, `tests/mocks.ts`); no real Gemini call was made.

## TypeScript — `npm test`

49 tests, 49 passed, 0 failed (28 earlier + 12 in `tests/photographer.test.ts` + 9 in `tests/customer-value.test.ts`, run 2026-12-08).

Customer value (9): tap options bounded and paired with questions; invented prices in options sent back, approved prices allowed; style ranking without history = industry order, avoided style never shown; one pick does not promote a non-suggested style, repeated picks do; rejections demote, year-old picks fade; preferred look needs two picks and respects industry limits; preferences reach phase C context; client messages map every outcome to one action without internal codes.

Photographer (12): grade ordering natural < punchy, hybrid raises one element, positive scene sentences; punchy blocked for health/real estate; concept look rules; `resolveLook` override/refusal/fallback; chosen look reaches the scene prompt, the phase-D context and the renderer grade; context lists only allowed looks; schema B needs emotion + visual_proof; identity/politics rules present in prompts; schema F bounds; metric findings and overrides (never more lenient); blurry photo with a model "yes" → reshoot; phase F retry and fencing.

Pipeline (11): full A→E flow; blocking questions stop before B; invalid JSON retried once with feedback; two invalid answers raise `PhaseFailed`; diversity/avoided-style violations sent back once; surviving violations mark review; unapproved price flagged and routed to a human; regeneration ×2 then template fallback; health (high risk) always human; cost cap stops generation; injected tags in the client request stay fenced.

Units (17): 14 styles / 25 profiles consistency; schema A/C/D bounds; fenced JSON parsing; diversity; avoided style; hook length; price normalization and approval; unsupported numbers; asset spec (price, text in background); competitor similarity; approval routes; WCAG contrast; missing diacritics (and "te"/"ne" not flagged); safe zone on Reels; prompt fencing.

Typecheck: `tsc --noEmit` clean (run with locally available `@types/node`).

## SQL — `supabase/tests/creative_director_test.sql`

Passed on a throwaway PostgreSQL 16 with a stub of Supabase's `auth.uid()`:
counts (14 / 25 / 4, one high-risk industry); avoided style cannot be suggested; job idempotency; cost grows, never past the cap, never negative; RLS — members see only their workspace, cannot insert into another, cross-workspace similarity only through `recent_competitor_concepts`.

Look modes (`supabase/tests/look_modes_test.sql`, run after all migrations): default natural, hybrid requires emphasis, emphasis only on hybrid, unknown look rejected. Passed on a throwaway PostgreSQL 16.

## Not tested

Live Gemini calls, real image rendering, Supabase-hosted RLS with real JWTs, end-to-end with a real business.
