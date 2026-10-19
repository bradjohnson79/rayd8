# RAYD8 Prime — Phase 0 Closure

Date: 18 October 2026
Branch: `prime/personal-v1`
Baseline: `90306d68733417806a665da43d94bbbf545c8347`
Verdict: **CONDITIONAL GO**

Phase 1 does not start from this closure. There was no production deploy, no production migration, and no live billing change. The Prime Control Panel and a conversational GPT-5 Mini agent were not built.

## Identity check

Neon project `rayd8.app` (`curly-river-66984260`).

| Branch | Id | Role |
| --- | --- | --- |
| production | `br-dark-tooth-akeka7zu` | Read-only counts. Not migrated. |
| prime-dev | `br-ancient-field-akraf912` | Child of production. Sanitized, then migrated. |

The branch id was read back after creation. It is not `br-dark-tooth-akeka7zu`, the name is `prime-dev`, and it is not the default branch. Copied people and subscription rows were removed only on `prime-dev`. One synthetic user, `prime-cert@example.com`, remains. A count of non-`example.com` emails on that branch is 0. Subscriptions, contact messages, and Stripe event rows on that branch are 0.

Production row counts, read before and after the development work:

- users: 1114
- subscriptions: 225

`to_regclass('public.prime_assumption_sigils')` on production is null. `.env` and production credentials were not changed.

## Checks

| Check | Result |
| --- | --- |
| Fibonacci cycle is 1,216 seconds, 46 passes, both leading 1-second stages, one 144 | PASS |
| 1,506-second cycle rejected by the unit test | PASS |
| Every pass is fully outside the stage at progress 0 and at the following pass boundary | PASS |
| Dev-only `primeElapsed` seek, flag on, production build off | PASS |
| Chromium desktop and 390px mobile session | PASS |
| Firefox desktop and 390px mobile session | PASS |
| WebKit desktop and 390px mobile session | PASS |
| Edge, Opera, Brave, Safari | NOT EXECUTED |
| AudioContext start `running`, pause `suspended`, resume `running`, end `closed` | PASS |
| Second Start opens one new context after End and does not stack a live context | PASS |
| Live Mux `<audio>` pause without resetting `currentTime` | NOT EXECUTED |
| Music token on the existing shared-audio allowlist, browser fetch to the local HTTP API | PASS |
| Browser fetch to `https://localhost:3001` | NOT EXECUTED |
| Foundry pilots, versions, review, rollback, audit, idempotent job on `prime-dev` | PASS |
| Session-shaped query returns published sigils only | PASS |
| SVG sanitizer rejects script and external references | PASS |
| Bulk generation of the 374-name catalog | closed |
| Server PNG/WebP export | deferred |
| Amrita dual-pass regression | PASS |
| Amrita clock and REGEN visibility unit tests | PASS |
| Protected Amrita, HAMSA, subscription, Mux allowlist, and REGEN player diffs | PASS |

## Fibonacci and audio

Command:

```bash
PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" npx vitest run src/modules/prime/core/prime.foundation.test.ts
```

Result: 18 tests passed. The schedule sums to 1,216. It is not 1,506. The forward sequence still begins `1, 1` and contains a single `144`. Each of the 46 passes is fully above the stage at progress 0 when traveling down, and fully below at progress 0 when traveling up. The exit of a pass is the entry edge of the next pass.

`/prime?primeElapsed=` is read only when `VITE_PRIME_ENABLED=true` and the Vite build is not production. Chromium at 1280×800:

- `primeElapsed=0` (down entry): field bottom 0, stage top 0
- `primeElapsed=1` (up entry, down exit): field top 800, stage bottom 800
- `primeElapsed=2` (next down entry, up exit): field bottom 0, stage top 0

The 390px mobile viewport produced the same edges at 844px. Firefox and WebKit matched.

Pause calls `AudioContext.suspend()` and pauses an attached music element without assigning `currentTime` until resume. Resume calls `resume()`, then `play()` only when music was already playing. A failed `play()` leaves the clock paused. End pauses music, stops oscillators, disconnects nodes, and closes the context. A Start while a context is already open returns without creating another one.

Observed in Chromium, Firefox, and WebKit, desktop and mobile: `running` → `suspended` → `running` → `closed`, then a second Start reports `contextsOpened: 2` with one `running` context. No music element was attached because the default prescription is cymatics mode.

The in-page probe of `https://localhost:3001/v1/prime/music-token` failed to connect. The local API is HTTP. A signed-in Chromium page then fetched `http://127.0.0.1:3001/v1/prime/music-token` and received HTTP 200 for allowlisted asset `1uhVrH02IjQZ02cd9oS2rh76Jsup0102Bdhbbjkpla86HGU`. The Mux allowlist file was not edited. The live media element was not played, so pause-without-resetting-`currentTime` stays NOT EXECUTED.

## Signed-in browser pass

Development Clerk instance `proper-ladybug-79.clerk.accounts.dev`. A disposable user was created, used only through one-time sign-in tickets, and deleted. Clerk and the admin role check were not bypassed. `PRIME_ALLOW_PRODUCTION` and `VITE_PRIME_ALLOW_PRODUCTION` stayed unset. The local run set `PRIME_ENABLED` and `VITE_PRIME_ENABLED` only.

Command:

```bash
node web/scripts/prime-session-cert.mjs
```

The face upload was a generated solid-color PNG. On each executed browser and viewport the page loaded after sign-in, male and female avatars switched, the crop stayed inside the face receptacle and then removed, and the four frames were present. Hex neighbor distance matched spacing `124.71`. Boundary color moved from `rgb(62, 207, 207)` at 0 seconds to `rgb(61, 199, 165)` at 3 seconds. The cymatics canvas returned a non-empty center pixel.

Edge, Opera, Brave, and Safari were not installed for this run and are not passes.

## Foundry on prime-dev

`api/drizzle/0025_prime_foundation.sql` was applied only after the identity check, and only to `br-ancient-field-akraf912`.

Persistence is refused unless Prime is enabled, `NODE_ENV` is not production, the target name is `prime-dev`, and the branch id is present and is not `br-dark-tooth-akeka7zu`.

After seeding and the review sequence, a second query on `prime-dev` returned:

- 12 sigil rows
- 13 asset rows
- Vitality versions: 2
- Vitality published pointer: 1
- jobs: 1
- audits: 3 (`review`, `regenerate`, `rollback`)
- published: 9
- unpublished: 3
- SVG rows containing `<script>`: 0

`P-ENERGY-001` moved from approved to published at version 1. Regeneration of `P-VITALITY-001` inserted version 2 and kept version 1. The published pointer stayed on version 1 while status was `pending_review`, then recorded version 2 when published, then returned to version 1 on rollback. Repeating idempotency key `P-VITALITY-001:1:generate:0` inserted no second job. Published-only selection excludes the three unpublished pilots. Bulk generation remains closed. Server PNG/WebP export stays deferred.

Rollback of this database is deleting the `prime-dev` branch. Production data and credentials stay as they are.

## Amrita regression

Web build:

```bash
cd web && PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" npm run build
```

The build completed. Then:

```bash
cd web && PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" node scripts/amrita-dual-pass-regression.mjs
```

Output: `AMRITA dual-pass regression passed.`

Clock and REGEN visibility tests, from `web/`:

```bash
npx tsx --test src/features/performance/adaptiveClockInvariance.test.ts src/features/rayd8-player/playbackVisibilityPolicy.test.ts
```

Result: 7 passed, 0 failed.

`git diff` is empty for `web/public/amrita_app`, `hamsa`, `api/src/services/subscriptions.ts`, `api/src/services/subscriptionState.ts`, `api/src/config/rayd8Expansion.ts`, `web/src/features/rayd8-player`, and `web/src/features/session`. `api/package.json` still differs by the two pre-existing scripts `access:grant-comp` and `access:pause-hold`. Those lines were not part of this closure.

## Remaining limits

- Live Mux playback was signed and not played, so the music-element pause path was not observed in a browser.
- Edge, Opera, Brave, and Safari were not run.
- Foundry writes are gated to `prime-dev` and are not connected to the production `DATABASE_URL`.
- The 374-name catalog stays closed. No filler names were generated.
- Server raster export stays deferred.
- Outline treatment remains a CSS drop shadow rather than pixel dilation.
- This is not a production launch.

## Verdict

**CONDITIONAL GO.** The 1,216-second cycle, the signed-in session, the sanitized development database, and the Amrita regression hold. The conditions are the unexecuted live music element, the browsers that were not installed, and the closed catalog and raster export. Phase 1 does not begin from this report.
