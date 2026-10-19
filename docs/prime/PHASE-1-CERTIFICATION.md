# RAYD8 Prime Personal V1 — Foundation Certification

Closure of this foundation pass is recorded in [PHASE-0-CLOSURE.md](./PHASE-0-CLOSURE.md). The sections below are the earlier certification note.

Date: 18 October 2026
Branch: `prime/personal-v1`
Baseline: `90306d68733417806a665da43d94bbbf545c8347`
Verdict: **CONDITIONAL GO** for continued foundation work. Not a production launch.

## What was built

- Flag-gated `/prime` session screen: aurora, hexagonal glyph grid, Fibonacci bubble field, cymatics canvas, homunculus with male/female choice, face crop, four assumption frames, sample perimeter, charging border, timer, and pause/resume/end.
- One session clock. Rotation, Fibonacci stage, and spectral color read elapsed time.
- `PrimeSpatialAudioEngine` on native Web Audio, with gain caps, a 40 Hz bass floor, headphone HRTF when the browser exposes it, and stereo otherwise.
- Sigil Foundry at `/admin/sigil-foundry` for administrators, with the 12 pilot sigils, review actions, a capped job queue, presets, and an AI Search panel.
- Additive Postgres migration `api/drizzle/0025_prime_foundation.sql`. It has not been applied to a live database.

## Tests

Passed:

- `api/src/modules/prime/core/prime.foundation.test.ts` — 17 tests. Covers the production double lock, the 1216-second Fibonacci cycle, both leading 1-second stages, the reversal after 144, hex spacing, palette independence, gain caps, HRTF fallback, prescription validation, 12 safe pilot SVGs, published-only retrieval, and idempotent jobs.
- `web/src/features/performance/adaptiveClockInvariance.test.ts` — 3 tests, run from `web/`.
- `web/src/features/rayd8-player/playbackVisibilityPolicy.test.ts` — 4 tests. REGEN visibility behavior is unchanged.

Not passed:

- `web/scripts/amrita-dual-pass-regression.mjs` did not complete. It starts `vite preview`, and no production build was present, so Playwright could not open Amrita. Amrita source files were not modified. The source-level clock test above still passed.

## Browser

With `VITE_PRIME_ENABLED=true`, opening `http://127.0.0.1:5173/prime` reached the Clerk sign-in screen and kept the return path on `/prime`. That confirms the route is registered and the session is not anonymous. The session canvas, face crop, and Foundry gallery were not clicked through, because this pass did not have a signed-in admin session.

## Preservation

- Dirty-tree backup: `/Users/bradjohnson/Documents/RAYD8.Amrita/prime-baseline-backup-90306d6/` (104 files). The working tree was not cleaned.
- `api/package.json` still contains only the pre-existing `access:grant-comp` and `access:pause-hold` script lines.
- No diff in Amrita, HAMSA, subscription services, the Mux asset allowlist, or the REGEN player.
- Rollback: `git switch main`. Prime files stay on `prime/personal-v1`.

## Limitations

- The 374-name catalog is not authored. Bulk generation stays closed. The pilot is 12 named sigils.
- Face and generated asset bytes use the local development driver, which refuses `NODE_ENV=production`.
- Frame outlines use a white drop-shadow sized from the level map (3–10 px). That follows the transparent SVG contour. It is not a pixel dilation cache.
- Mux music uses the existing shared-audio allowlist and falls back when signing or CORS is unavailable. That path was not exercised against live Mux.
- OpenAI metadata generation is not called unless `PRIME_FOUNDRY_ALLOW_LIVE=true`. The pilot art is deterministic.
- Server PNG/WebP rasterizers were not added, because `api/package.json` must stay untouched while the unrelated script diff is present. Masters are SVG. The face cropper exports WebP in the browser.

## Remaining work

- Apply the migration only on a development database.
- Review the 12 pilot sigils visually, then author the 374 names before any bulk run.
- Choose a private production store before any real face upload.
- Run the Amrita dual-pass script against a built preview, then a signed-in browser pass of `/prime` in Chrome, Firefox, Safari, Edge, Opera, and Brave.
