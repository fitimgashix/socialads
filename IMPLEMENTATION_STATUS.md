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

## Photographer master prompt integration (2026-12-08)

| Item | Status | Notes |
| --- | --- | --- |
| Look modes natural / punchy / hybrid | ✅ code, 🟡 pixels | Data, rules per industry, client override, scene sentence, grade params passed to `Renderer`. Applying the grade to pixels waits for the renderer. Grade values are initial and must be calibrated. |
| Phase B emotion + visual proof | ✅ | Schema + prompt. |
| Product / person identity, no political ads | ✅ prompt, 🟡 checks | Base, D and E prompts. A pixel colour-drift check inside the product mask needs the renderer. |
| Phase F "Vlerëso fotografinë" | ✅ code, ⬜ analyzer | `critiquePhoto` + metric overrides tested with a fixed analyzer. `PhotoAnalyzer` (Sharp stats + Laplacian) not implemented; thresholds initial. No table for stored critiques yet (needs the app's credit ledger). |
| DB: look on `style_choices` | ✅ | Migration `20261208000002`, SQL test. |

| Tap-to-answer brief questions | ✅ | `question_options`; numbers in options must come from approved facts. |
| Learned style/look preferences | ✅ | `preferences.ts`, fed into phases via `client_preferences`; needs `style_choices` history from the app. |
| Plain Albanian client messages | ✅ | `client-messages.ts`: one title, one sentence, one action. |
| Prompt version | ✅ | `2026-12-08.3`. |

Retention plan for all modules: project doc `claude/CUSTOMER_VALUE_PLAN.md`.
Design notes and the audit of the source prompt: project doc `claude/prompts/creative.director_v1.md`.

## Not done / known limitations

- **Gemini adapter not called live.** The build environment has no outbound network. It follows Google's public REST shape; verify with a real key. Model names are configuration (`.env`).
- **No renderer.** `Renderer` must be implemented (e.g. Sharp/Canvas or a headless browser) to compose background + product photo + text/price/logo layers and report text boxes and colours for the checks.
- **Placement text limits and safe zones are initial values** (`verifiedAgainstPlatformDocs: false`). Check against current Meta/TikTok specs.
- **Zod not used**: packages could not be installed in the build environment. `schemas.ts` uses a small validator with the same shapes; swap to Zod when the app's dependencies are set up.
- Albanian spelling check is a word list for missing ë/ç, not a full spell checker.
- The "unsupported numbers" rule is a heuristic and will need tuning on real copy.
- No web app, auth flow, job worker or Meta/TikTok publishing yet.
- **The repository is public** while the prompts are meant to be private platform IP (spec 4.0 §03). Make the repository private, or move prompts to the server-side prompt registry, before real prompts are tuned here.

## Owner decisions needed

1. Supabase project for Social Ads AI (`social-ads-ai` exists and is empty; the org is at its free-plan project limit).
2. Gemini API key and billing prices for the cost caps.
3. Renderer choice and hosting for the worker.
