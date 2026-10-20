# RAYD8 Prime Personal V1 — Final report

Date: 19 October 2026
Branch: `prime/personal-v1`
Development database: Neon `prime-dev` (`br-ancient-field-akraf912`)

Verdict: **CONDITIONAL GO**

Prime can be reviewed as a manual session player and as a conversational composer. The agent proposes a session, the person reviews it, and Apply and Start stay separate. Development writes are limited to `prime-dev`. Nothing in this milestone was deployed, and production Prime flags were not turned on.

## Feature matrix

| Area | State |
| --- | --- |
| Control panel, draft, Apply, Discard, Start, Pause, Resume | Working. Checkpoint `acefd5a`, still in use |
| 16:9 stage, homunculus, face frames, four assumption frames | Working. Upper frames above the head, lower frames below the feet. Panel fill is 50% black. Honeycomb stays at the verified 64px width |
| Runtime controls | Icon buttons, 24px, with accessible names |
| Fibonacci 1,216 seconds and one session clock | Preserved |
| Native Web Audio and allowlisted music | Preserved. Live Mux element pause was not run |
| Saved sessions | Owner-scoped on `prime-dev`. Loading does not start playback. Face bytes and chat text are not in the prescription JSON |
| Sigil Foundry | 374 names are a pending catalog. Batches are 1–50. One SVG sigil, `P-BREATH-001`, was generated, checked, approved, published, retrieved, and selected. The other names were not generated |
| GPT-5 Mini | `POST /v1/prime/agent/turn` makes one capped completion. Unpublished codes cannot survive validation. The proposal does not apply or start itself |
| Conversational panel | One transcript. The composer centers it. The session opens the same transcript in a floating chat, or a portrait overlay. Closing it does not stop playback |
| Session composer | Welcome card, Guide Me, Surprise Me, and a closed Manual Configuration accordion. The ten-tab wizard is gone. Apply, Enter, and Start stay separate |
| Live patch | `POST /v1/prime/agent/adjust` returns a proposal. Apply Changes checks the revision. Undo restores the previous prescription. The clock and AudioContext stay up |
| PERF SNAPSHOT | Admin dashboard only |

## Database

Branch id read from `current_setting('neon.branch_id', true)` was `br-ancient-field-akraf912`. A development write aimed at `br-dark-tooth-akeka7zu`, or at an unknown branch, is refused. Migration `0026` was applied to prime-dev only. Subscriptions on that branch stayed at 0.

## OpenAI

One direct `gpt-5-mini` call with a 600-token cap returned no visible content. The validator still produced a published-only proposal and left `applied` false. After the request asked for low reasoning effort and a 1,200-token cap, the signed-in browser received a reviewable proposal for physical vitality and emotional peace. The model described it as an intention-based audiovisual session and not as clinical treatment. No image generation was called.

## Tests

Prime foundation, UX, and agent tests in this pass: 33 passed. The earlier Amrita clock, playback visibility, and media-controller rows were not re-run.

## Composer chat

The Step 1 page is the Prime Agent conversation and the Manual Configuration accordion. Guide Me asks one question at a time and can skip a topic or let the approach profile fill it. Surprise Me posts a seeded proposal and does not enter the visualizer. Free text uses `POST /v1/prime/agent/turn`. Keyword reading is only the fallback when the model returns nothing. The proposal card is what gets applied, and a dirty manual draft must be replaced on purpose.

Co-Director was inspected in the installed Adept UI app. The conversation shape was reused. The Adept source was not in this workspace, and its film tools were not copied.

## Browser

Chromium desktop and a 390×844 viewport passed the welcome card, Guide Me, a partial create, Surprise Me, the manual accordion and its replace prompt, a live `gpt-5-mini` turn, Start with one AudioContext, live adjust, Undo, a paused patch, close-without-stopping, and the return confirmation. Hex frames, the aura canvas, and Fibonacci sequence `standard` were checked again. `/admin/amrita` and `/admin/preview/regen` rendered.

Firefox and WebKit were launched and reached Clerk sign-in, so their seven session flows are NOT EXECUTED. Edge, Opera, Brave, and native Safari were not launched. The Mux pause check was not run. The stale-revision case was not repeated in this pass.

Screenshots are in `docs/prime/frames/`, including `composer-chat-desktop.png`, `composer-manual-open.png`, `agent-float-chat.png`, `composer-chat-mobile-390.png`, and `agent-portrait-chat.png`.

## Rollback

- Before the agent: `27ffcae`
- Phase 1A/1B stage: `acefd5a`
- Phase 0: `e919f7396e7c84cb2a628f9a866e4df104c6f6b0`

Do not reset the branch. Leave the unrelated dirty files unstaged. Do not deploy this branch and do not set `PRIME_ALLOW_PRODUCTION`.

## Verdict

**CONDITIONAL GO.** The composer is now one conversation plus manual configuration. The session renderer, the published-sigil rule, and the development database guard hold. A proposal does not apply or start itself. The conditions are the signed-out Firefox and WebKit runs, the untested Edge, Opera, Brave, and Safari runs, the untested Mux element pause, WebP, live image generation, and the still-pending 374-name catalog. This milestone was not deployed.
