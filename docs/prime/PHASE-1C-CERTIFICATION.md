# Phase 1C Certification — Sigil Foundry

Date: 19 October 2026
Branch: `prime/personal-v1`
Checkpoint before this work: `acefd5a` (Phase 1A and 1B)
Phase 0 checkpoint: `e919f7396e7c84cb2a628f9a866e4df104c6f6b0` (unchanged)

Verdict: **CONDITIONAL GO**

## What landed

- Proposed catalog of 374 concepts in `api/src/modules/prime/core/proposedCatalog.ts`. Catalog approval is `pending`. The 12 pilots remain. New concepts are drafts. No images were generated for them.
- Domain counts match the existing targets: physical 100, emotional 79, mental 78, causal 117.
- Foundry batches of 1–50, presets 10 / 25 / 50, one running batch, idempotency key, and independent item results. Cancel and retry touch unfinished items only.
- Mode A writes the existing deterministic SVG and a transparent PNG. The alpha check rejects opaque corners, a solid plate, and a baked checkerboard. A failed check cannot be published.
- Mode B does not call OpenAI. `liveImageCall` is false. A configured unit rate is labeled `estimate`.
- Approve and Publish stay separate. A new asset version is appended. The previous version remains.
- Admin search can exclude unpublished records. Rejected sigils stay out of that search.
- Migration `api/drizzle/0026_prime_foundry_batches.sql` adds concept status, raster keys, transparency reports, and batch tables. It was not applied to production or to prime-dev in this pass. The running Foundry store is in memory, same as the pilot queue.
- WebP encoding is not bundled. The batch result reports `webpStatus: encoder-not-bundled`. PNG bytes are real.

## Evidence

| Check | Result |
| --- | --- |
| `prime.foundation.test.ts` | PASS (20) |
| `prime.phase1cd.test.ts` | PASS (6) |
| Clock and REGEN visibility, from `web/` | PASS (7) |
| Production branch write | `developmentWriteAllowed` is false for `br-dark-tooth-akeka7zu` when the database is not local |
| Live OpenAI image | NOT RUN |
| WebP file | NOT PRODUCED |

## Limitations

- The 374 names are a proposal. They are not an approved image list.
- Raster storage is process memory plus a storage key string. Restarting the API drops the batch list.
- WebP, live image spend, and applying `0026` remain open.
- Phase 1B items that were not executed stay open: live Mux element pause, a real face photo, and Edge, Opera, Brave, and native Safari.

## Rollback

The 1A/1B stage is `acefd5a`. Phase 0 remains `e919f73`. Do not reset the branch. Leave unrelated dirty files unstaged.
