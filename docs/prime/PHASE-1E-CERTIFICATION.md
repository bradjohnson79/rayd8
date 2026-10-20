# Phase 1E Certification — Conversational Prime Agent

Date: 19 October 2026
Branch: `prime/personal-v1`
Checkpoint before this work: `27ffcae`
Phase 1A/1B checkpoint: `acefd5a`
Phase 0 checkpoint: `e919f7396e7c84cb2a628f9a866e4df104c6f6b0`

Verdict: **CONDITIONAL GO**

## What landed

The session page now has a retractable Prime Agent. On a wide layout it sits to the right of the stage. On a 390px viewport it is an absolute drawer and starts closed, so it does not cover the stage until it is opened.

The panel keeps the conversation for the browser session only. It has Send, Cancel, Retry, Clear, a loading line, and an error line. A thin message gets one follow-up instead of a questionnaire. A message that already names a domain gets a proposal.

Use proposal copies the validated prescription into the manual draft. If that draft is already dirty, the panel asks Replace draft, Keep current draft, or Cancel. Apply and Start stay on the existing controls. The agent does not call them.

`POST /v1/prime/agent/turn` is authenticated, rate-limited, and behind the Prime flag. It asks `gpt-5-mini` for one JSON completion, with `max_completion_tokens` 1200 and `reasoning_effort` low. The reply is only a draft. `proposeFromTools` still drops unpublished codes, rejects music ids that are not on the allowlist, and parses the result with `primePrescriptionSchema`. `applied` stays false.

If the key is missing, the completion is empty, or the provider errors, the same validator builds the proposal from published sigils and the panel says the model was not used. Manual playback does not depend on the model.

Explanations cover the intention, the sigils, the palette, the audio mode, and the duration. Claim language such as cure, guaranteed, or heal is replaced with the deterministic wording. The model text recorded in the browser described the session as an intention-based audiovisual composition and said it is not clinical treatment.

## Evidence

| Check | Result |
| --- | --- |
| Thin message asks one follow-up and does not propose | PASS, in unit test and in the signed-in browser |
| Specific intention returns a proposal with `applied: false` | PASS |
| Injected `M-SECRET-999` is dropped | PASS |
| Dirty draft asks Replace, Keep, or Cancel | PASS in the browser. Replace copied the proposal and did not start playback |
| Start then Pause | PASS. Status reached Running, then the Resume control was present |
| First live `gpt-5-mini` call, 600 token cap, no reasoning effort | Reached the model. Content was empty. The validator used published sigils. `applied` was false |
| Browser live call after the token and reasoning adjustment | PASS. Reviewable proposal, no auto-apply |
| Live image generation | NOT RUN |
| Chat text or face bytes written into a prescription | NOT DONE. Chat stays in component state |

Screenshots: `docs/prime/frames/agent-desktop.png`, `docs/prime/frames/agent-mobile-drawer.png`, `docs/prime/frames/agent-mobile-390.png`.

## Limitations

The first recorded completion came back empty because the token budget was spent before visible content. The browser call after `reasoning_effort: low` returned a usable proposal. A provider failure still leaves manual mode working.

The 374-name catalog remains pending. The agent can only select published records.

## Two-step UX

The permanent agent sidebar is no longer the session layout. `/prime` and `/admin/prime` open on the Session Composer. Enter Prime Session shows the existing renderer and does not start playback. Start stays on the session chrome.

Signed-in Chromium on `/admin/prime` checked the three setup paths and the live-adjust rules:

| Check | Result |
| --- | --- |
| Partial questionnaire, Deep Cleansing, Create Session | PASS. Review showed gain 0.08 and rotation 90. Playback did not start |
| Apply, then Enter | PASS. Chrome read Ready. One AudioContext had not been opened yet |
| Start | PASS. Status Running. `__primeCert.contextsOpened` was 1 and `state` was `running` |
| Create Random Session | PASS. Seed `mvfu4ixn-k0jo9k` stayed on the draft. Duration 45, rotation 90, audio both, gain about 0.13. Stage was not mounted |
| Manual Configuration accordion | PASS. The existing session fields opened in the composer. Answers remained |
| Skip | PASS. Skipping Duration selected no duration |
| Let AI Decide on intensity after Deep Cleansing | PASS. The card became 3. Skip does not write that value |
| Live color and gentler cymatics | PASS. Boundary color moved to blue. Clock continued. Context count stayed 1 |
| Undo Last Change | PASS. Color returned to the aqua cycle. Clock continued |
| Stale patch | PASS. A duration change moved the revision. Apply Changes then said the change was out of date and left the running palette untouched |
| Paused patch | PASS. Clock held at 1:27. Audio state stayed `suspended`. Context count stayed 1 |
| Return while paused | PASS. Stay in Session closed the dialog and left the clock paused. End Session and Return closed the audio context and restored the composer with the draft |
| Hex frames and silhouette aura | PASS. Four panels use a hex clip, fill `rgba(7, 11, 16, 0.5)`, and are wider than the 64px cells. The aura follows the figure |
| Glyph interval | PASS. At about 6 seconds the hex canvas `glyphStep` was 1, matching the 6000ms default. Pause holds elapsed, so the step holds |
| Fibonacci sequence | PASS in unit test. Sequence remains `standard`. No second clock was added |
| Older prescription parse | PASS. Missing approach, aura, border, and glyph interval receive defaults |
| Unpublished sigil patch | PASS in unit test. `M-SECRET-999` is rejected and the base gain stays 0.12 |
| Production branch write | PASS in the existing guard tests. No production migration was run |
| Firefox, WebKit, Edge, Opera, Brave, native Safari | NOT EXECUTED. This machine's Playwright cache had Chromium only |
| Live Mux element pause | NOT EXECUTED |

Screenshots: `docs/prime/frames/composer-desktop.png`, `session-desktop.png`, `agent-float-desktop.png`, `composer-mobile-390.png`, `agent-portrait-390.png`.

## Composer chat correction

The ten-tab wizard, the standalone intention form, and the permanent agent column are gone. `/admin/prime` now opens on one centered conversation and a Manual Configuration accordion that starts closed. The welcome card is the first transcript item. Guide Me and Surprise Me sit inside that card. Typing does not require either action.

Co-Director was inspected in the packaged Adept UI app at `~/.adept-ui`, not from a source repository in this workspace. Prime reuses the shape of a typed transcript, one voice, and a proposal that does not apply itself. Adept’s film tools, attachments, and Python API were not copied. This is not source parity.

Signed-in Chromium on `/admin/prime`:

| Flow | Result |
| --- | --- |
| Guided questions | PASS. Guide Me asked intention, then approach, then one topic at a time. Answered cards stayed visible and stopped accepting input. Deep Cleansing, Skip on physical, causal, and duration, and Let AI Decide on emotional wrote peace. Gentle set amplification 3 |
| Partial Create My RAYD8 Prime Session | PASS. The proposal used the answers plus Balanced defaults for skipped fields. Duration stayed 15. Rotation 90, cymatics gain 0.08, Fibonacci sequence `standard`, glyph interval 6 seconds. Enter stayed disabled. The stage was not mounted |
| Apply, then Enter, then Start | PASS. Apply enabled Enter and did not mount the stage. Enter left Start available and the audio context closed. Start opened one context (`contextsOpened` 1, `state` `running`). The clock advanced |
| Natural language | PASS. “I want a 30 minute session for emotional peace with gentle cymatics” went through `POST /v1/prime/agent/turn`. The new proposal kept the already answered intention and Deep approach, set duration to 30, and kept published codes. No mute control appeared. The stage stayed unmounted |
| Surprise Me | PASS. Seed `mvg8s3bn-x1y7pz` was shown on the proposal. Playback did not start. The unsaved manual name stayed in the accordion |
| Manual Configuration | PASS. The accordion opened the existing session fields. Changing the session name to “Manual draft name” made Apply Session ask Replace draft or Keep current draft. Keep left that name in place |
| Live adjust and Undo | PASS. Border and gentler-cymatics text produced Apply Changes. Apply said playback stayed on the clock. Undo said the clock stayed running. Context count stayed 1 and state stayed `running` |
| Close chat | PASS. Closing the floating agent left the clock running and the same context open |
| Paused patch | PASS. Pause suspended the context. A later Apply Changes held the clock at 1:05 and kept state `suspended` |
| Return | PASS. Return while running offered Stay in Session and End Session and Return. Stay kept the stage. End closed the context (`state` `closed`) and restored the composer with the welcome card |
| Shared Step 2 transcript | PASS. The floating panel and the 390×844 portrait overlay both showed the welcome card. Guide Me buttons were not interactive in that copy. Portrait test id was `prime-agent-portrait`. Stage `data-aspect` stayed `16/9` |
| Hex frames and aura | PASS. Four frames used the hex clip and fill `rgba(7, 11, 16, 0.5)`, wider than 64px. `prime-aura` canvas was present |
| Tabs, intention form, permanent sidebar | PASS as absent. No tab list, no Create Random page button, and no floating agent until the Agent icon |

`prime.foundation.test.ts`, `prime.phase1ux.test.ts`, and `prime.phase1ef.test.ts`: 33 passed. That includes model-answer parsing, gentle intensity, the next unanswered topic, the older prescription parse, the Fibonacci `standard` sequence, and the unpublished-code rejection. The production-branch write guard is the existing foundation coverage. No production connection was opened. `prime.phase1cd.test.ts` and the Amrita unit rows were not re-run in this pass.

Firefox and WebKit were launched from the local Playwright cache at desktop 1280×800 and at 390×844. Both stopped on the Clerk sign-in page, so the seven session flows were not executed there. Edge, Opera, Brave, and native Safari were not launched. The stale-revision refusal and the exact 6-second glyph increment were not re-timed in this pass. Live Mux element pause was not run.

Screenshots: `docs/prime/frames/composer-chat-desktop.png`, `composer-manual-open.png`, `agent-float-chat.png`, `composer-chat-mobile-390.png`, `agent-portrait-chat.png`. The 390px captures include a black area outside the emulated viewport. DOM checks read `innerWidth` 390 and no horizontal overflow.

## Rollback

Check out `27ffcae` for the pre-agent tree. Do not reset the branch. Production Prime flags stay unset. This two-step work was not deployed.
