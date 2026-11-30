# Sigil Foundry certification

Date: 20 October 2026
Branch: `prime/personal-v1`
Rollback checkpoint: `0702bf0`
Verdict: **CONDITIONAL GO**

The local Foundry pipeline can catalog, generate a transparent SVG master, review it, and publish it to the development database. Live OpenAI image generation and live GPT-5 Mini metadata generation were not executed. That is why this is not a full live-API certification.

## Isolation

Connected Neon branch, read after the publish:

`{"branchId":"br-ancient-field-akraf912","primeDev":true,"production":false}`

Production branch `br-dark-tooth-akeka7zu` was not the connected target. `NODE_ENV` was `development`. `PRIME_ALLOW_PRODUCTION` was not set. `assertDevelopmentDatabaseWritable()` runs before a Foundry publish and before the dimension correction below. A failed transparency check throws before that write. No production migration was applied. Prime was not deployed.

## Catalog

| Check | Result |
| --- | --- |
| 374 concepts present | PASS, unit test |
| Catalog approval stays `pending` | PASS, unit test and the admin catalog copy |
| Approving one concept does not publish it or approve all 374 | PASS, unit test |
| Browser catalog | PASS. The page showed 374 concepts and the pending sentence |

The 374 names were not marked owner-approved.

## Generation and cost

| Check | Class | Result |
| --- | --- | --- |
| Quantity 51 rejected | Mocked unit test | PASS |
| Selected codes stay inside the chosen domain | Mocked unit test | PASS |
| Local SVG batch of 1, `P-CIRCULATION-002` | Local SVG, browser | PASS. Notice: "Local item finished. Transparency passed." |
| Job persisted in the process and listed as completed | Browser | PASS. Jobs showed `svg · completed · 1` |
| Idempotency key required | Route | PASS by code path. A missing key returns an error and does not create a batch |
| Image request shape 1024, low, PNG, transparent | Mocked unit test | PASS. The current model is `gpt-image-2`. The earlier completion request used `gpt-image-1` |
| Live image call | Live OpenAI | NOT EXECUTED. The prepare action returned "Live image generation is prepared and was not started." `liveImageCall` stayed false |
| Cost figure | Administrator assumption | UNAVAILABLE. No unit assumption is configured. The notice says this is not a provider invoice |
| Paid 50-image batch | Live OpenAI | NOT EXECUTED |
| Live GPT-5 Mini metadata | Live text | NOT EXECUTED. Draft metadata uses the catalog text unless a JSON draft is posted to the parser |

The admin runner now requests a 1024 master. Unit tests that pass an explicit smaller size still do.

## Transparency, review, and publication

| Check | Class | Result |
| --- | --- | --- |
| Solid plate is cleared before publish | Mocked unit test | PASS |
| Failed transparency cannot be published | Unit test | PASS |
| `P-CIRCULATION-002` PNG | Local file | PASS. 1024×1024, 28172 bytes |
| Database row | prime-dev | PASS. status `published`, version 2, width 1024, height 1024, transparency ok |
| Approve then publish | Browser | PASS. Notice: "Published on the development database. The live image was not called." |
| Checkerboard, dark, and light preview controls | Browser | PASS. The published cards use a CSS checkerboard behind transparent SVG artwork |
| `P-CIRCULATION-001` | Earlier local proof | Recorded. The file is 128×128. The row was corrected from a false 1024 to 128 after the runner fix |
| WebP | Local | NOT AVAILABLE. Encoder is not bundled |
| Automatic publish | — | Not implemented. Generation leaves the item for review |

## Retrieval and renderer

| Check | Class | Result |
| --- | --- | --- |
| Authenticated `GET /v1/prime/sigils/P-CIRCULATION-002/artwork` | Browser | PASS. `image/png`, 1024×1024, 28172 bytes |
| Unpublished, rejected, or failed artwork | Route | Served only when status is published, the version is the published pointer, and transparency is not false |
| Raster alpha contour | Unit test | PASS. The contour paints a neighbor and leaves the source pixel |
| Assumption hexagon on screen | Browser | NOT EXECUTED. The frame path is implemented. A session was not opened for this proof |

## Tests

`prime.foundryCompletion`, `prime.phase1cd`, and `prime.phase1ux`: 22 passed.

These are mocked and local tests. They are not a live image generation.

## Refinement — 27 October 2026

Mocked certification of the catalog brief pass and the 3-Sigil Test Generator. Live OpenAI image generation was not run.

| Check | Class | Result |
| --- | --- | --- |
| 374 concepts remain, catalog approval stays pending | Unit test | PASS |
| Draft descriptions no longer say “not an approved image” | Unit test | PASS |
| Draft descriptions and visual briefs are unique | Unit test | PASS |
| Diaphragm Ease, Nasal Clarity, and Warm Hands use specific briefs | Unit test | PASS |
| Approved pilot text is unchanged; a staged refinement is stored beside it | Unit test | PASS |
| Overlaps are flagged and entries are not merged | Unit test | PASS |
| Exactly three distinct test concepts; duplicates rejected | Unit test | PASS |
| A single concept can still be selected for regeneration | Unit test | PASS |
| Draft concept cannot be published | Unit test | PASS |
| Failed transparency still cannot be published | Unit test | PASS |
| Default image request is gpt-image-2, 1024, low, transparent PNG | Unit test | PASS |
| Medium and high are optional overrides and do not become the default | Unit test | PASS |
| Live three-image call | Live OpenAI | ATTEMPTED, KEY REJECTED |
| GPT Image 2 | API model id `gpt-image-2` | Selected. No paid call has been made |
| Verified per-image provider price | Pricing | Not hardcoded. The screen uses the administrator unit assumption and says it is not an invoice |
| Browser layout of the test generator above the bulk generator | Browser | See the session note after this table |

`prime.foundryCompletion`, `prime.phase1cd`, and `prime.phase1ef`: 20 passed. This count replaces the earlier 22-test note for these three files. They remain mocked tests.

## Security

Admin Foundry routes use the existing admin hook. The artwork route requires the Prime flag and a signed-in user. The image API key is read on the server and was not sent to the browser. No key is written in this report. Hidden buttons are not the authorization boundary.

## Known limits

- Live image generation and live metadata generation are closed until a separate authorization.
- Job state is process memory. A restart drops unpublished rasters that were not written to the asset store.
- Review cards preview the SVG. The PNG is the stored raster master.
- The full catalog is still a proposal.
- A hexagon screenshot of the new raster was not captured.

## Rollback

The recoverable checkpoint is `0702bf0`. Foundry work after that commit is uncommitted. Do not deploy this branch from this certification.

## Generate tab simplification — 27 October 2026

Mocked and local checks. No paid OpenAI call.

| Check | Result |
| --- | --- |
| All 374 concepts are approved for generation | Unit test. Artwork approval stays separate |
| Pending artwork is not counted complete; a second version does not double-count | Unit test |
| Bulk selection skips completed concepts and releases failed reservations | Unit test |
| Concept-approval button removed from the catalog | Browser |
| Generate tab is two compact cards plus a closed Advanced Settings accordion | Browser |
| Confirmation does not call OpenAI while live generation is closed | Browser |
| Development catalog rows marked approved for generation | prime-dev only, after branch verification |

## Artistic direction — 27 October 2026

Mocked and local checks. No paid OpenAI call. No production write. Published pilot descriptions and publication pointers were not replaced.

| Check | Result |
| --- | --- |
| 374 concepts each have a distinct visual metaphor | Unit test |
| Named close pairs use different primary motifs | Unit test. Warm Hands / Warm Feet, Steady Pulse / Pulse Calm, Physical Vitality / Energy Balance, Inner Happiness / Emotional Radiance, Mental Confidence / Self-Mastery, Prosperity / Financial Stability |
| Three test prompts lead with the concept and include the shared style | Unit test. Motifs: gently expanding central arc, expanding radial structure, interlocking curves |
| Default image request remains gpt-image-2, 1024, low, transparent PNG | Unit test |
| Transparency, centering, and clipping are checked; uniqueness is not scored | Unit test. `uniquenessScore` is null |
| A new version does not move the published pointer | Unit test on Prime Heart |
| Bulk selection still skips completed and reserved concepts | Unit test |
| Concept approval remains `approved_for_generation` | Unit test |

The hand-authored geometry covers the twelve pilots, the three test concepts, and the close circulation and rest pairs named above. The remaining concepts keep their existing concept-specific sentences and now receive a primary motif, supporting geometry, composition line, and exclusion list. An older brief that said “concentric rings” for Deep Rest is kept as prior text. Its generation brief is descending quiet arcs.

Sample request shape for Diaphragm Ease, before any live call:

- Concept and symbolic meaning come first.
- Visual metaphor: a gently expanding central arc with balanced flowing pathways.
- Shared line includes “Do not reuse a generic concentric-circle template.”
- Technical output: 1024 by 1024 PNG, transparent background.
- Model object: `gpt-image-2`, size `1024x1024`, quality `low`, background `transparent`, format `png`.

Emotional Radiance asks for an expanding radial structure with outward-flowing arcs, and explicitly avoids an open sunburst. Life Harmony asks for interlocking curves and balanced pathways. The three prompts are different. None of the family samples was sent to OpenAI.

The local geometric constructors now build a different structure for each family. Diaphragm Ease is a waveform of expanding arcs. Emotional Radiance is a radial burst. Life Harmony is two interlocking loops. Those three local versions are version 2, pending review, and they do not share an outer circle. The published pilots remain version 1 legacy geometry. Pairwise occupancy of the three samples is below 0.45, and the 128-pixel rasters stay transparent at the corners.

Deterministic image checks do not prove that a generated symbol is symbolically unique. That judgment stays on the Review tab. The Review comparison shows the three test concepts at the same scale. Existing published artwork stays in place.

**NO-GO** for the first 50-image batch. The three OpenAI test images have not been generated. The local samples are a construction proof, not an approved replacement.

## Verdict

**CONDITIONAL GO** for the local Foundry pipeline and the concept-specific prompt builder on `prime-dev`.

**NO-GO** for treating this as a completed live OpenAI image certification, and **NO-GO** for a paid three-image or 50-image batch until that test is explicitly authorized and reviewed.

The three-sigil test is authorized at 1024×1024, low quality, transparent PNG: Diaphragm Ease (`P-BREATH-001`), Emotional Radiance (`E-RADIANCE-001`), and Life Harmony (`C-HARMONY-001`). A confirmed paid request reached OpenAI and was rejected because the local API key is invalid. No OpenAI image was stored. Local family versions were created afterward and left pending. They do not replace the published artwork. Larger batches stay closed.

## Frontend Interaction Certification

**Route(s):** `/admin/sigil-foundry`  
**Browser(s):** Cursor IDE browser (Chromium), desktop. Generate primary button also checked at 390×844.  
**Controls inventoried:** 27  
**Controls tested:** 27, with paid and judgment actions stopped before they changed publication  
**PASS:** 23  
**FAIL:** 0  
**BLOCKED:** 4  
**Not tested:** Prime Agent conversation, Guide Me, Surprise Me, Apply Session, Enter Prime Session, playback, and live adjustments were not reopened. Approve and Reject were left unclicked so the three new versions stay pending for review.

**Blocked controls:** Generate 3 Sigils and live image generation stay blocked because the local OpenAI key is rejected. Cancel remaining and Retry failed have no queued job.

**Critical workflows verified:** Create 3 local versions produced waveform, radial, and interlocking artwork. Compare test sigils showed three different silhouettes on a checkerboard. View full size opened version 1 (legacy) and version 2 (radial). Publish on pending Emotional Radiance returned “Approve this artwork version before publishing.” The checklist saved and was cleared. Save metadata reported “Metadata saved.” Regenerate opened a local confirm and was cancelled. Published pilots remain version 1 legacy geometry. Prepare Batch was not confirmed.

**Console errors:** No Foundry page crash during this pass.  
**Relevant API errors:** Publish on pending artwork returned the expected approval error. The earlier paid request returned an authentication rejection and stored no image.  
**Regression result:** A metadata save used to report “Review note saved.” It now reports “Metadata saved.” A local confirm no longer labels itself as GPT Image 2.  
**Final verdict:** CONDITIONAL GO

The browser evidence is a local geometric proof. It is not a live image-generation success. A 50-image batch remains NO-GO.

## Durable Generate All and Codes Applied — 2 November 2026

Migration `0027_prime_foundry_durable` was applied only on prime-dev (`br-ancient-field-akraf912`). Production was not migrated. No paid OpenAI call was made. The full local catalog was not started.

| Check | Result |
| --- | --- |
| Six named families are distinct and contain no outer circle | PASS, unit test |
| Generate All opens a confirmation and Cancel creates no job | PASS, browser |
| Paid Generate All stays blocked without the server flag | PASS, browser. Confirm was disabled. The dialog said no job was created |
| Codes Applied saves on the artwork version | PASS. Emotional Peace version 1 is `codes_applied` true, review still approved, source `legacy_pilot` |
| API restart restores the checkbox | PASS. After restart the Published filter “Codes Applied” showed only Emotional Peace |
| Pause, Resume, Cancel Remaining, Retry Failed | BLOCKED. No Generate All job was running, so those controls were not on screen |

**Frontend Interaction Certification**

**Route:** `/admin/sigil-foundry`  
**Browser:** Cursor IDE browser, desktop  
**Controls inventoried this pass:** Generate All, Local SVG Generation, OpenAI Image Generation, confirmation Cancel, Codes Applied, Codes Applied filter, Pause, Resume, Cancel Remaining, Retry Failed  
**PASS:** Generate All confirmation and Cancel, local mode, paid blocker, Codes Applied save, filter, restart survival  
**FAIL:** 0  
**BLOCKED:** Pause, Resume, Cancel Remaining, Retry Failed — no queued job  
**Not tested:** mobile width for the new controls; a confirmed local catalog run; logout and login  
**Console errors:** none observed on the Foundry page  
**Verdict:** CONDITIONAL GO. Paid Generate All and a full local catalog run remain unauthorized until Brad confirms them.

## Controlled 12-concept certification — 2 November 2026

The 12-concept run used the durable Generate All parent job, child batch, and worker. It was local SVG only. OpenAI was not called. The full 361-concept catalog was not started. Diaphragm Ease was left out of the sample because that concept is already published.

| Check | Result |
| --- | --- |
| Confirmation through the Foundry page | PASS. The dialog listed 12 concepts, local SVG, and no API cost. Cancel created no job. |
| Durable job | PASS. The parent row is `generate_all`, scope `certification`, status `completed`, 12 generated, 0 failed. |
| PNG bytes | PASS. Each current certification version has stored PNG bytes on prime-dev. |
| Pause | PASS. Status stayed `paused` with queued items still waiting. |
| API restart while paused | PASS. The paused job and stored artwork were still there after restart. |
| Resume | PASS. Completed items were not generated again. |
| Failed items | PASS. The job stayed `needs_attention` while failures remained. It did not say completed. |
| Retry Failed | PASS. The confirmation showed 3 items and no API cost. The retried items stored artwork. |
| Cancel Remaining | PASS on a separate 4-concept job. Three stored PNGs remained. The parent status became `cancelled`. |
| Jobs Retry failed | PASS. Only the failed cancel-test item received artwork. |
| Codes Applied | PASS. Emotional Peace v1 stayed checked. Limb Warmth v3 was checked and v4, created by Regenerate, started unchecked. |
| Published artwork | PASS. Certification concepts were not published. Emotional Peace remains published version 1. |

Two waveform concepts, Rib Expansion and Airway Openness, are visibly the same three parallel waves. Limb Warmth and Peripheral Flow are the same branching fan. Those pairs are flagged and were not approved or published. Nine primary families appear across the twelve, but repeated family fallbacks are not distinct enough for catalog approval.

Mobile at 390×844: the confirmation fits without horizontal overflow, lists the batch and cost line, and scrolls. Primary buttons are full width. Pause, Resume, and Retry Failed are about 28px tall, which is small for a thumb.

## Previously blocked controls

| Control | Route | Previous reason | Result |
| --- | --- | --- | --- |
| Generate 3 Sigils | Generate | Paid GPT Image 2 request | BLOCKED. The local key is rejected and paid generation is not authorized. |
| Live image generation | Generate | Paid image call | BLOCKED. Same paid-authorization boundary. No OpenAI call was made. |
| Cancel remaining | Jobs | No batch on screen | PASS. The durable cancel-test batch was visible. Completed artwork stayed. |
| Retry failed | Jobs | No failed batch | PASS. It retried only the failed item. |
| Pause Generate All | Generate | No active job | PASS. |
| Resume Generate All | Generate | No paused job | PASS. |
| Cancel Remaining Generate All | Generate | No active job | PASS. |
| Retry Failed Generate All | Generate | No failed job | PASS. |

**Infrastructure verdict:** CONDITIONAL GO for the local durable job system on prime-dev.

**Artistic verdict:** NO-GO for approving these twelve as the catalog artwork. Similar waveform and branching pairs need a distinct design before any approval. Nothing from this test was published.
