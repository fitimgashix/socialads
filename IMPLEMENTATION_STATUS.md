# IMPLEMENTATION_STATUS — Social Ads AI

Canonical progress tracker. Only items verified by a test run are marked done.
Last updated: 2026-12-08

## Module 1 — Creative Director

| Step (master prompt §09) | Status | Notes |
| --- | --- | --- |
| 1 Inspect repo | ✅ | Repo was empty: recommended stack applied (TypeScript, Supabase). |
| 2 Tables + 14 styles + 25 profiles + placements | ✅ | Migration + generated seed; applied and tested on local PostgreSQL 16. Not yet applied to Supabase. |
| 3 Base prompt + 5 phase prompts | ✅ | `src/creative-director/prompts/`, version `2026-12-08.1`. |
| 4 Schemas, validation, phases A→B→C | ✅ | Tested with mock providers. |
| 5 Concept choice stored | 🟡 | `style_choices` table exists; the picker UI is a design prototype only (Design canvas), not wired. |
| 6 Phase D + layered generation | 🟡 | Orchestration done; the **template renderer is an interface only** (no real image compositing yet). |
| 7 Phase E, regeneration, risk levels | ✅ | Code checks + model check; regeneration ×2 → template → human; approval routes by risk. |
| 8 Tests | ✅ | 28 TS tests + SQL suite pass (see TEST_REPORT.md). |
| 9 Real-business run | ⬜ | Needs a server with network, a Gemini key and a renderer. |
| 10 Docs | ✅ | README, this file, TEST_REPORT.md, .env.example. |

## Not done / known limitations

- **Gemini adapter not called live.** The build environment has no outbound network. It follows Google's public REST shape; verify with a real key. Model names are configuration (`.env`).
- **No renderer.** `Renderer` must be implemented (e.g. Sharp/Canvas or a headless browser) to compose background + product photo + text/price/logo layers and report text boxes and colours for the checks.
- **Placement text limits and safe zones are initial values** (`verifiedAgainstPlatformDocs: false`). Check against current Meta/TikTok specs.
- **Zod not used**: packages could not be installed in the build environment. `schemas.ts` uses a small validator with the same shapes; swap to Zod when the app's dependencies are set up.
- Albanian spelling check is a word list for missing ë/ç, not a full spell checker.
- The "unsupported numbers" rule is a heuristic and will need tuning on real copy.
- No web app, auth flow, job worker or Meta/TikTok publishing yet.

## Owner decisions needed

1. Supabase project for Social Ads AI (`social-ads-ai` exists and is empty; the org is at its free-plan project limit).
2. Gemini API key and billing prices for the cost caps.
3. Renderer choice and hosting for the worker.
