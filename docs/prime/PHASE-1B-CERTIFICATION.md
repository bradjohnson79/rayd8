# RAYD8 Prime — Phase 1B Certification

Date: 19 October 2026
Branch: `prime/personal-v1`
Phase 0 checkpoint: `e919f7396e7c84cb2a628f9a866e4df104c6f6b0`
Verdict: **CONDITIONAL GO**

Checkpoint 1B refines the stage and exposes the visual and audio controls the renderer and native audio engine already implement. Phase 1C was not started. There was no production deploy and no production migration.

## Development database

The local `.env` database now points at Neon branch `prime-dev` (`br-ancient-field-akraf912`). A read after the change returned that branch id, 1 user before the browser session, and 0 subscriptions.

Account sync in development now refuses to write unless the connected branch is `prime-dev` or the database is local. A development process pointed at production branch `br-dark-tooth-akeka7zu` throws before the user row is written, and the API answers 409. Production `NODE_ENV` is unchanged and can still write to its own database.

## Honeycomb

All 75 authorized RAYD8 glyph files are 170×85 pixels. The grid uses those files. `TEMP` labels and the temporary glyph are not drawn.

The prescription `tileSize` is the hexagon width in CSS pixels. The default is 175. On a stage narrower than three columns, the width scales down and the honeycomb spacing stays uniform. A desktop measurement read `hexWidth` 175. A 390px measurement read 130. The grid does not move with the clock. Color still comes from the 12-color spectral palette.

New prescription fields:

- `outlineWidth`, default 1.25 px, range 0.5–4
- `glyphOpacity`, default 0.92
- `boundaryOpacity` for outline intensity
- `boundaryGlow`, capped at 4 px on screen so the stroke stays crisp
- `spectralPalette` and `colorTransitionSpeed` for coordinated sequencing

A legacy `tileSize` below 96 is treated as the old radius and converted to a width.

## Homunculus

`web/public/prime/avatars/male.png` and `female.png` are 720×1280 transparent PNGs. Each is a front-facing adult figure in a silver-blue bodysuit with violet meridian lines. The illustrated face is not baked from a user photo.

The face cropper still supplies the overlay. Male and female face scale and offsets are stored separately on `homunculus.faces`. The receptacle is a percentage box on the 9:16 asset:

| Avatar | Left | Top | Width | Height |
| --- | --- | --- | --- | --- |
| Male | 42% | 4.6% | 16% | 9% |
| Female | 41% | 5.2% | 17% | 8.6% |

## Assumption frames

Mental is upper left, causal upper right, physical lower left, and emotional lower right. Each frame is square, labeled, and shows the current published sigil with its contour. On the desktop measurement the frames were about 132×151 CSS pixels. On a 390px width they were 117 pixels wide and remained in the four corners. Perimeter sample labels are off by default so they do not cover the frames.

## Controls

The panel still applies a draft onto one session. It now also edits hexagon width, outline color, color sequence, outline thickness, outline opacity, sequence speed, glyph visibility, cymatics, audio mode, output, spatial mode, formula, gains, bass resonance, Fibonacci, aurora, perimeter samples, and border color. Reverb stays hidden because the engine does not apply it. Music mode requests the existing allowlisted Mux token and attaches it with hls.js. The Mux policy file was not edited.

## Tests and browser

Prime foundation tests: 20 passed, including the 175 px hex width, glyph aspect ratio, and the production-write guard.

Amrita clock invariance: 3 passed.
REGEN playback visibility: 4 passed.

Browser, signed in, at [http://127.0.0.1:5173/prime](http://127.0.0.1:5173/prime):

| Check | Result |
| --- | --- |
| Desktop honeycomb width 175, 75 glyphs, no TEMP text | PASS |
| Four frames with published sigils | PASS |
| Female figure applies from the draft | PASS |
| 390px stage, hex width 130, four frames, no horizontal overflow | PASS |
| Edge, Opera, Brave, native Safari | NOT EXECUTED |
| Live Mux element pause | NOT EXECUTED |
| Synthetic face photo in the receptacle | NOT EXECUTED |

## Limitations

The live Mux pause check was not completed in this pass. The music control is wired to the first allowlisted asset. A face photograph was not loaded into the receptacle during this browser pass. The figure art is a generated illustration with a keyed background, not a commissioned studio asset. Phase 1C remains closed.

## Verdict

**CONDITIONAL GO** for checkpoint 1B. The stage uses the real glyphs, the two homunculus figures, and the four sigil frames, and the local API is on `prime-dev`. The conditions are the Mux pause check, the untested face photograph, and the untested desktop browsers.
