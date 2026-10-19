# Phase 1C + 1D integration

Date: 19 October 2026
Branch: `prime/personal-v1`
Stops before Phase 1E.

Verdict: **CONDITIONAL GO**

The Foundry can review a proposed 374-name catalog and run a local SVG/PNG batch. The agent route can return a prescription proposal. Neither one publishes images, spends on OpenAI, or applies a session by itself.

## Four frames

Mental is upper left and Causal is upper right, both above the head. Physical is lower left and Emotional is lower right, both below the feet. The panel fill is `rgba(7, 11, 16, 0.5)`. The border, label, and sigil are not faded with that panel. An empty playlist keeps the frame and shows “Empty”.

Measured in the running page at `http://127.0.0.1:5173/prime`:

| Viewport | Upper panels above the head | Lower panels below the feet | Overlap with the figure, Controls, or Start |
| --- | --- | --- | --- |
| 1600×1000 | yes | yes | no |
| 1013×751 desktop screenshot | yes | yes | no |
| 768×1024 | yes | yes | no |
| 390×844 | yes | yes | no |

Screenshots: `docs/prime/frames/desktop.png`, `docs/prime/frames/mobile-390.png`. Honeycomb glyphs remain visible through the panels. Populated frames showed published codes `M-CLARITY-001`, `C-PROSPERITY-001`, `P-VITALITY-001`, and `E-PEACE-001`. Hex width stayed 64.

Pause and resume still use the one session clock. The frames read that elapsed time, so a paused clock holds the current sigil. Amplification still uses the existing white contour (`outlinePx`). Those clock and REGEN visibility tests passed (7). A live Mux element pause was not run.

## Tests

- Prime foundation: 20 passed.
- Phase 1C/1D: 6 passed.
- Clock and REGEN visibility: 7 passed.

## Not done

- Phase 1E chat and Apply UI.
- Live GPT-5 Mini text call.
- Live image generation and the 374 image catalog.
- WebP encoder.
- Applying migration `0026` to prime-dev.
- Production deploy, production migration, and production Prime flags.

Brad still needs to look at the two-above / two-below layout before this milestone is treated as visually approved.
