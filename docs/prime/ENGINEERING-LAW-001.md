# Engineering Law 001 — No dead buttons

Permanent rule for RAYD8 Prime, Amrita, REGEN, HAMSA, the Admin Dashboard, Sigil Foundry, and later features.

A visible, enabled control is finished only when a person can use it and the labeled outcome happens. Rendering, a compiled component, or a passing unit test is not enough.

## Functional control

All of these are required:

1. The control responds to the intended click, change, or key action.
2. Its handler is connected.
3. The intended action runs.
4. The screen, route, or stored state changes in the expected way.
5. The person sees feedback.
6. Errors are shown, not swallowed.
7. The action does not silently fail.
8. The result still holds after refresh when the action is meant to persist.
9. The browser console has no new unhandled error from the action.
10. The behavior matches the label.

A click with no result is a defect. A feature with a dead button cannot receive GO.

## Placeholders

Do not ship an enabled control whose handler is empty, TODO-only, console-only, a fake success, a missing route, or a confirmation that does not perform the action.

If the work is not ready, hide the control or disable it with an explanation. Do not disable a control to hide a feature that was supposed to be delivered.

## Generation buttons

Keep the paid-generation gate. Distinguish preparing a request, authorizing spend, starting a job, finishing a job, and reviewing artwork.

While live image generation is closed, the Sigil Foundry actions are **Prepare 3-Sigil Test** and **Prepare Batch**. They must say that confirming does not start image generation. They must not report that sigils were generated.

Use **Generate 3 Sigils** and **Generate Batch** only when live generation is actually authorized.

## Testing

Browser-test every new or changed control on the real route. Unit tests do not replace that.

For Save, Generate, Review, Approve, Publish, Cancel, and navigation, verify the end-to-end result. Do not perform paid API calls, production writes, live billing changes, or destructive actions just to satisfy this law. Use the development database, fail closed if the database target is uncertain, and mark an unauthorized live path BLOCKED or NOT LIVE-TESTED.

Inventory the controls in `docs/prime/foundry-interaction-manifest.json` for Sigil Foundry. Each row needs the page, control, intended action, expected result, and PASS, FAIL, or BLOCKED. PASS requires an observed result, not a code reading.

## Release gate

From `web/`:

```bash
npm run test:foundry-interaction-gate
```

The gate fails when a required control has no status, a FAIL status, or no failure behavior. BLOCKED is allowed only for a paid, live, production, or not-yet-created job path, and the reason must say so.

## Certification

Close every frontend task with:

- Route(s) and browser
- Controls inventoried, tested, PASS, FAIL, BLOCKED, and not tested
- Critical workflows verified
- Console errors and relevant API errors
- Regression result
- Verdict: GO, CONDITIONAL GO, or NO-GO

List every failed, blocked, or untested control. A mocked result is not a live integration result.
