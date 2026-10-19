# RAYD8 Prime — Phase 1A Certification

Date: 18 October 2026
Branch: `prime/personal-v1`
Phase 0 checkpoint: `e919f7396e7c84cb2a628f9a866e4df104c6f6b0`
Verdict: **CONDITIONAL GO**

Checkpoint 1A is the Control Panel, manual session configuration, four assumption playlists, and saved sessions. Checkpoints 1B through 1F were not implemented. There was no production deploy, no production migration, and no GPT-5 Mini route.

## Recovery

The Phase 0 Prime implementation is commit `e919f7396e7c84cb2a628f9a866e4df104c6f6b0` on `prime/personal-v1`. To restore a Prime path from that checkpoint, check out that path from the commit. Unrelated dirty files stayed in the working tree and are not part of the commit.

1A is uncommitted. `api/package.json` still differs only by the two pre-existing script lines `access:grant-comp` and `access:pause-hold`.

## What 1A does

`/prime` has a collapsible Control Panel. Desktop keeps the stage beside the panel. Narrow widths use a drawer. One applied prescription drives the stage. Panel edits stay in a draft until Apply. Discard copies the applied prescription back. A failed save leaves the draft in place.

Session controls are name, intention, duration presets 15, 30, 45, 60, and 90 minutes, and a custom duration of 5–120 minutes. Start, pause, resume, and end stay on the existing clock. Reaching the duration ends the session. Reset restores the published-only default and keeps the current homunculus choice. The three published presets are Vitality, Radiance, and Mastery.

Homunculus controls use the existing cropper: male or female, upload, crop, scale, horizontal and vertical placement, and remove. The avatar is chosen explicitly. Face bytes stay in the browser.

Each channel can search published sigils, add, remove, reorder, preview, and set amplification. Rotation stays 15, 30, 60, or 90 seconds. Frame positions stay fixed. The default mental playlist is Mental Clarity and Mental Mastery. Unpublished Mental Confidence is not selectable.

Published search calls `GET /v1/prime/sigils/selectable`. That route reads `prime-dev` only when the branch check passes, and otherwise returns the published in-memory pilots. The panel uses the same in-memory pilots if the request fails.

The Fibonacci field marker is written on a ref. The 1,216-second sequence is unchanged.

## SVG contour

The white contour passed on all 12 pilot masters before the drop shadow was removed. `renderContouredSigil` draws a white underlay on a copy and leaves the original strokes on top. Levels 1–8 stay 3–10 px. The masters in `web/public/prime/sigils/` are unchanged. The contour test hashes those files and checks that internal strokes are not filled.

## Saved sessions

Reads and writes call `current_setting('neon.branch_id', true)` and continue only when the id is `br-ancient-field-akraf912`, `NODE_ENV` is not production, and Prime is enabled. Any other result returns 409 and does not write. The payload is `{ schemaVersion: 1, intention, prescription }` in `prime_session_prescriptions`. Face bytes and chat text are not stored. A missing published sigil is returned as a warning and is not replaced.

Where a save needs an owner, the route inserts one development user for that Clerk id on `prime-dev` only: member role, free plan, no subscription row.

## Database evidence

| Branch | Id | Evidence |
| --- | --- | --- |
| production | `br-dark-tooth-akeka7zu` | The local API connection read this id. Users 1115. Subscriptions 225. `prime_session_prescriptions` is null. |
| prime-dev | `br-ancient-field-akraf912` | Users 1. Subscriptions 0. Sigils 12. Saved-session probe wrote one envelope with `schemaVersion` 1, listed it for that owner, confirmed 0 subscription rows, then deleted the session and the probe user. |

The local `.env` database is production. It was not retargeted. The prime-dev probe set its connection only in that process.

The browser sign-in used the existing account sync against that production connection. That sync inserted one development user, two notification rows, and one usage period, with no Stripe customer and no subscription. Those rows were deleted. The cert user count returned to 0. Users returned to 1115 and subscriptions stayed 225. The Phase 0 closure recorded 1114 users; this pass measured 1115 before the browser run and did not investigate that earlier difference.

The disposable Clerk user was deleted. Clerk returned 200.

## Tests

Prime foundation tests, Node 22: 20 passed. That includes the contour proof, duration bounds, the published-only default, and the branch-write guard.

Amrita clock invariance: 3 passed.
REGEN playback visibility: 4 passed.

`web/public/amrita_app`, `api/src/config/rayd8Expansion.ts`, `web/src/features/rayd8-player`, and `api/src/services/subscriptions.ts` have no diff against the checkpoint.

## Browser

Authenticated Chromium, Firefox, and WebKit, each at 1280×800 and 390×844.

| Check | Result |
| --- | --- |
| Panel open | PASS |
| Discard restores the previous applied name | PASS |
| Unpublished Mental Confidence is absent from search | PASS |
| Published Mental Clarity is listed | PASS |
| Female avatar applies to the stage | PASS |
| Save leaves the draft name in place | PASS |
| No horizontal overflow | PASS |
| Edge, Opera, Brave, native Safari | NOT EXECUTED |
| Live Mux element pause | NOT EXECUTED |

The page status was still “Applied to the session.” when the script read it, because Save had not finished. The API log shows `GET /v1/prime/sessions` returning 409 on the production connection. Clerk returned 429 while the existing account sync ran, so the on-screen 409 sentence was not captured. The draft name remained.

## Limitations

- Checkpoints 1B–1F, GPT-5 Mini, the 374-name catalog, bulk generation, and PNG/WebP publication are not in this pass.
- A five-minute duration was not waited out in the browser. The end condition is in the session page, and the schema rejects durations outside 5–120.
- Reverb, new hex, Fibonacci, Cymatics, palette, and audio controls were not added.
- Production Prime flags stay unset.

## Verdict

**CONDITIONAL GO** for checkpoint 1A. The panel, published playlists, contour, and prime-dev save path work. Production refused the session list and has no Prime session table. The conditions are the uncaptured on-screen save message, the Clerk rate limit during account sync, the browsers and Mux pause marked NOT EXECUTED, and the requirement that saved-session traffic stay off the production database connection.
