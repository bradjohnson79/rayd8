# Phase 1D Certification — GPT-5 Mini proposals

Date: 19 October 2026
Branch: `prime/personal-v1`

Verdict: **CONDITIONAL GO**

## What landed

- `POST /v1/prime/agent/propose` is authenticated, rate-limited, and feature-gated with the rest of Prime.
- The model name on the route is `gpt-5-mini`. This pass did not make a live call. The response is a tool-validated proposal with `model: null`, `liveCall: false`, and `applied: false`.
- Fixed tools only: published-sigil search, engine capabilities, and the existing Mux audio allowlist. The prescription is checked with `primePrescriptionSchema`.
- An unpublished or invented code is dropped and reported as a gap. The proposal does not start, pause, save, or publish anything.
- The SEO client in `api/src/modules/seo/seo.ai.service.ts` was not changed.
- A dev harness on the Sigil Foundry Proposal tab posts the intention and shows the JSON. There is no chat UI.

## Evidence

| Check | Result |
| --- | --- |
| Mocked proposal test | PASS. Invented code `M-SECRET-999` is rejected. `applied` is false. |
| Live `gpt-5-mini` text call | NOT RUN. No spend was authorized. |
| Live image call | NOT RUN |

Capabilities exposed to the proposal are the engine limits already in the schema: Fibonacci cycle 1216 seconds, rotation 15/30/60/90, amplification 1–8, duration 5–120 minutes, gain max 0.35, bass resonance max 0.6, reverb max 0.35, bass floor 40 Hz.

## Limitations

A live text call still needs credentials and an explicit spend authorization. Until that run is recorded, the route’s working behavior is the mocked tool proposal, not a model completion.

## Rollback

Do not deploy. The route is behind `PRIME_ENABLED` and production still needs `PRIME_ALLOW_PRODUCTION`, which stays unset.
