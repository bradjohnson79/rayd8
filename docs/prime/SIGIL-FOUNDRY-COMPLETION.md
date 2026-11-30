# Sigil Foundry completion

Date: 20 October 2026
Branch: `prime/personal-v1`
Checkpoint before this work: `0702bf0`
Admin route: `/admin/sigil-foundry`

The Foundry is the existing admin pipeline for Assumption Sigils. This pass completed catalog review, local batch generation, transparency checks, metadata editing, versioned publication, and published-asset delivery. It did not rebuild the Prime Agent or the Session Composer, and it did not deploy.

## What is in place

- The admin page has Catalog, Generate, Jobs, Review, Published, Search, and Settings.
- The proposed catalog remains 374 concepts with approval `pending`. Approving a concept does not publish artwork and does not approve the rest of the catalog.
- A batch accepts 10, 25, 50, or a custom count from 1 to 50. The server rejects a larger count. The page previews the included concept codes before a batch starts.
- Local SVG generation writes a transparent PNG master and keeps the SVG. OpenAI image generation is planned and is not executed.
- Transparency is inspected from alpha samples. A failed check cannot be published. A solid corner or plate is cleared and inspected again.
- Descriptions, intention text, and keywords can be edited without regenerating artwork. Live GPT-5 Mini metadata calls are not executed. The parser accepts a JSON draft when one is supplied.
- Approve, reject, and publish are separate. Publication writes the development database only after the branch guard, then stores the PNG under the local prime-dev asset root.
- A new version of an already published sigil does not move the published pointer until that version is explicitly published.
- Published artwork is available to a signed-in Prime user at `GET /v1/prime/sigils/:code/artwork`. Raster frames use a white alpha contour. Pilot SVGs keep the existing contour path.

## Image model

The installed SDK is `openai` `^6.35.0`. The prepared image request uses `gpt-image-1`, size `1024x1024`, quality `low`, PNG, and `background: 'transparent'`. Text metadata stays on `gpt-5-mini`. No image request was sent.

## Catalog

The list in `proposedCatalog.ts` was left in place. Twelve pilot concepts are `approved_concept`. The remaining concepts stay drafts until an administrator approves them. The full catalog constant stays `pending`.

## Local proof

`P-CIRCULATION-002` (Warm Feet) was generated as one local SVG item, passed transparency, was approved, and was published. The stored PNG is 1024×1024. The asset row on `prime-dev` records width 1024, height 1024, and transparency ok. An authenticated browser request for its artwork returned that PNG.

An earlier local item, `P-CIRCULATION-001`, was published from a 128×128 runner. Its file is still 128×128. The asset row was corrected to 128×128 so the record matches the file.

## Screenshots

- `docs/prime/frames/foundry-catalog.png`
- `docs/prime/frames/foundry-generate-plan.png`
- `docs/prime/frames/foundry-jobs.png`
- `docs/prime/frames/foundry-published.png`
- `docs/prime/frames/foundry-published-warm-feet.png`

## Left for a later authorization

Live OpenAI image generation and live GPT-5 Mini metadata generation were prepared and not run. A 50-image paid batch was not started. WebP encoding is not bundled. The in-memory job list does not survive an API restart. Published rows and PNG files do.
