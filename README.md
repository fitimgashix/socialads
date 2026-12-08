# Social Ads AI

AI marketing platform for small businesses and agencies in Kosovo and the region.

This repository currently contains **module 1: Creative Director**, the pipeline that turns a business's request into ad creatives ready for approval. The rest of the platform (Meta/TikTok integrations, web app, analytics) is specified in the master prompt and not built yet.

## Creative Director in one picture

```
form + Brand Brain + industry profile
  → A Brief → B Strategy → C 3 concepts → client picks a style
  → D Design spec → generate (AI background + template text) → E Checks
  → approval (human or autopilot) → publish
```

- Each phase returns JSON that is validated in code; an invalid answer is retried once with the errors, then marked for review.
- Business rules run in code, not only in the prompt: concept diversity, styles avoided per industry, prices must match the catalog, unsupported numbers, text lengths, competitor similarity, approval route by risk.
- Images: the model draws only the background; text, prices and logo are template layers, so they cannot be misspelled or invented.
- A failing variant is regenerated up to 2 times with the failure reasons, then falls back to a template-only design, then to a human.
- Every provider call goes through a cost tracker with a hard cap per job.
- **Photographic look** (from the photographer master prompt): the client picks *Natyrale* (default), *Me impakt* or *Hibride* (+ one emphasis). Code turns it into grade parameters for the renderer and one positive sentence for the scene prompt; *Me impakt* is not offered to health and real estate.
- **Strategy before style:** phase B also fixes the emotion and the *visual proof* (the real detail the image must show).
- **Identity rules:** the business's product photo is composited unchanged; people keep face, age, skin tone and body; no political or social-issue ads.
- **Easy for the client:** brief questions come with tap-to-answer choices (invented prices in choices are rejected); every outcome has a plain Albanian message with one next action (`client-messages.ts`).
- **Learns the client:** `preferences.ts` ranks styles and looks from the business's own picks and rejections (decay over 60 days, one pick never overrides industry defaults); one concept follows the client's taste, two bring something new.
- **"Vlerëso fotografinë" (phase F):** the model critiques an owner's photo in plain Albanian (max 3 fixes, auto-fix or reshoot); measured resolution, sharpness and exposure can only make the verdict stricter.

## Layout

| Path | What |
| --- | --- |
| `src/creative-director/data/` | 14 design styles, 25 industry profiles, placement specs, look modes (source of truth) |
| `src/creative-director/photo-critique.ts` | Photo measurements, thresholds and verdict overrides for phase F |
| `src/creative-director/prompts/` | Base prompt + phase prompts A–F (versioned) |
| `src/creative-director/schemas.ts` | Phase output types and validator |
| `src/creative-director/rules.ts` | Business rules |
| `src/creative-director/checks.ts` | Deterministic quality checks (price, length, Albanian diacritics, contrast, safe zones) |
| `src/creative-director/pipeline.ts` | Orchestrator: `planConcepts` (A–C) and `produceCreatives` (D–E) |
| `src/creative-director/providers/` | Provider interfaces and the Gemini adapter |
| `supabase/migrations/` | Tables, RLS, cost function |
| `supabase/seed/` | Generated seed (`npm run seed:generate`) |
| `tests/` | Unit and pipeline tests (mock providers, labelled) |

## Commands

```bash
npm test                 # unit + pipeline tests (Node >= 22.6, no install needed)
npm run typecheck        # needs: npm install (typescript, @types/node)
npm run seed:generate    # rebuild the seed SQL from src/creative-director/data
TEST_DATABASE_URL=postgres://… npm run test:sql   # SQL tests on a throwaway database
```

Configuration: copy `.env.example` to `.env` on the server. Keys never go to the browser.
