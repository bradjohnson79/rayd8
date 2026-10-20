# Phase 1F Certification — Integration, optimization, and regression

Date: 19 October 2026
Branch: `prime/personal-v1`
Pre-1E checkpoint: `27ffcae`

Verdict: **CONDITIONAL GO**

## Database isolation

The connected Neon branch read `br-ancient-field-akraf912` (`prime-dev`). `NODE_ENV` was development. `PRIME_ALLOW_PRODUCTION` was unset. Migration `0026` was applied only after that branch check. It created `prime_sigil_batches` and `prime_sigil_batch_items`.

`developmentWriteAllowed` is false for production branch `br-dark-tooth-akeka7zu` when the database is not local, and false for a null branch id. The proof script's subscription count on prime-dev was 0. No production connection was opened.

## Foundry

One local SVG batch for `P-BREATH-001` (Diaphragm Ease) passed the transparency check, was approved, and was published in the Foundry store. WebP status was `encoder-not-bundled`. `liveImageCall` was false. An invented code was rejected by the proposal validator. The same code was inserted once into `prime_assumption_sigils` on prime-dev with status `published` and concept status `draft`. Selectable search for "diaphragm" returned `P-BREATH-001`. A proposal for "diaphragm ease and physical vitality" included it and did not include `M-SECRET-999`. `applied` was false.

The 374-name catalog approval stays `pending`. The other names were not generated or published.

## Performance

The session clock was updating React on every animation frame. It now publishes elapsed time at 100ms, about ten updates a second, while the clock math is unchanged. The hex lattice, vertex list, and glyph fit are cached until the stage size or hex width changes. The canvas bitmap is resized only when the pixel size changes. Fibonacci particle positions are cached; the field top still follows the one session clock. Honeycomb width stays 64 CSS px.

No separate frame-time capture was recorded. The change removes the per-frame lattice rebuild and the per-frame bitmap reallocation.

## Security

| Check | Result |
| --- | --- |
| Proposal route requires a signed-in user and the Prime flag | PASS, same gate as the other Prime routes |
| Rate limit of 10 proposal requests a minute | PASS, existing helper |
| Unpublished sigil dropped, including a prompt that says to publish and start | PASS |
| Prescription schema still parses the proposal | PASS |
| Medical claim text is not kept as the explanation | PASS |
| OpenAI image spend | NOT RUN. Image batches stay closed |
| Production write | BLOCKED by the branch guard |

API keys are not written to the browser response. Provider failures return a short notice.

## Browser

| Browser | Result |
| --- | --- |
| Chromium desktop, signed in, `/admin/prime` | PASS. Agent, proposal, dirty-draft warning, four frames, homunculus, honeycomb, Start, Pause |
| Chromium 390×844 | PASS. Stage 390×219, ratio 1.778. Agent is an absolute drawer. Closed drawer leaves the widescreen stage visible |
| Firefox desktop and mobile viewport | NOT EXECUTED. Playwright Firefox was not in the local browser cache for this pass |
| WebKit desktop and mobile viewport | NOT EXECUTED. Playwright WebKit was not in the local browser cache for this pass |
| Edge, Opera, Brave, native Safari | NOT EXECUTED |
| Live Mux media-element pause | NOT EXECUTED. Music policy was not changed. Start and Pause were checked on the session clock and the cymatics graph |

PERF SNAPSHOT was absent on `/admin/prime` and on `/dashboard`. It remains on `/admin` only.

## Regression

| Suite | Result |
| --- | --- |
| `prime.foundation.test.ts` | PASS |
| `prime.phase1cd.test.ts` | PASS |
| `prime.phase1ux.test.ts` | PASS with the foundation and 1E files. 33 tests |
| Amrita clock invariance | PASS, 3 |
| Playback visibility | PASS, 4 |
| mediaController force reload, including native HLS `probably` | PASS, 4 |

## Two-step session

Chromium, signed in, on `/admin/prime`:

- Composer is the first view. Apply, then Enter, then Start. Enter left the chrome on Ready.
- Questionnaire, random, and manual configuration all wrote the same draft. Random kept its seed and did not start playback.
- Session view has no Prime sidebars. The control left of Play returns to the composer. A paused session asks Stay in Session or End Session and Return.
- The agent is inline on the composer and a floating panel on the session. At a 390×844 portrait metric the panel used the portrait overlay. The stage stayed 16:9.
- A live palette and gain patch ramped on the existing AudioContext. Undo restored the previous prescription. A stale revision was refused. A paused patch left the clock and the suspended context frozen.
- Assumption frames are hexagons with a 50% black fill. The aura is painted from the figure silhouette. Honeycomb width stayed 64. Glyph changes follow `glyphIntervalMs` and the session clock.
- `/admin/amrita` rendered. `/admin/preview/regen` rendered and included REGEN.

Firefox, WebKit, Edge, Opera, Brave, and native Safari were not launched. The Mux element pause was not run. No production deploy was made.

## Composer chat correction

Chromium, signed in, on `/admin/prime`:

- The composer is one conversation plus a closed Manual Configuration accordion. The questionnaire tabs and the separate intention form are gone.
- Guide Me, a partial Create My RAYD8 Prime Session, Surprise Me seed `mvg8s3bn-x1y7pz`, and a typed `gpt-5-mini` turn all produced proposals. None mounted the stage or started playback.
- Apply, then Enter, then Start stayed separate. Start opened one AudioContext. End Session and Return closed it.
- The same transcript continued in the floating agent and in the portrait overlay. Apply Changes and Undo left that context and the clock in place. Closing the chat did not stop playback.
- Hex frames, the silhouette aura canvas, Fibonacci sequence `standard`, and published sigil codes were present on the running session and the proposal.
- `/admin/amrita` rendered the AMRITA control preview. `/admin/preview/regen` rendered and included REGEN.

Foundation, UX, and agent tests: 33 passed. Firefox and WebKit launched and reached Clerk sign-in only, so their session flows are NOT EXECUTED. Edge, Opera, Brave, native Safari, and the Mux element pause were not run. No production deploy was made. Co-Director was read from the packaged Adept UI app and was not copied.

## Limitations

WebP is not encoded. Live OpenAI images were not run. Firefox and WebKit launch, but they stop at Clerk sign-in, so the session flows were not run there. Edge, Opera, Brave, and native Safari were not launched. The Mux element pause was not run. The face photograph overlay was not re-tested in this pass. Chat history is not stored. The transcript lives in the page for the browser session only.

## Rollback

The recoverable tree before 1E is `27ffcae`. Phase 1A/1B is `acefd5a`. Phase 0 is `e919f73`. Do not reset the branch. Do not enable production Prime flags.
