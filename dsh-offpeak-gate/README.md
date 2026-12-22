# Off-peak gate

A checkbox in the sidebar footer that, while on, **pauses DeepSeek model calls
and their tool dispatches that would start inside peak-price hours**, and resumes
once off-peak pricing applies. A countdown under the checkbox shows the time to
the next price flip.

Covers §3 of `Custom-Features.md`. This feature was already delivered as a
Cordis bundle, so it is the reference shape the other folders copy.

## How it works

- **Rule (`offpeak.js`)** — peak is billed on weekdays only, in the UTC windows
  `01:00–04:00` and `06:00–10:00`; Beijing weekends and Chinese public holidays
  are off-peak all day (weekend rule from `2026-08-22T16:00Z`). `nextOffPeakStart()`
  scans forward a bounded 8 days. The rule is computed locally because the
  reference page publishes no data endpoint.
- **Host (`index.js`)** — gates `llm/stream` on the actual request route
  (first calls, model switches and retries) and `tools/execute` on the Session's
  logged request header. DeepSeek is matched by provider prefix **or** model id,
  so `provider: 9router` + `ds/deepseek-v4-flash` still matches. The hold
  re-reads the clock every 5 minutes and re-reads `stillHeld()` each round, so
  switching the gate off releases a call that is already waiting. State persists
  in `$DSH_PROFILE_DIR/offpeak-gate.json`.
- **Surfaces** — the sidebar toggle uses an exact `/api/offpeak-gate` route on
  the Connection's shared Fetch registry (the same channel the page's own
  requests use, so it passes the same trust policy); `/offpeak on|off|status`
  and the `offpeak_gate` tool expose the same operation.
- **Client (`client.js`)** — `sidebar.footer.action` slot; polls status, renders
  `off-peak pause · <state>` plus the countdown, and turns red during peak.

## Install

```sh
plugin_manager install_bundle  target="D:\Deepseek Harness\plugins\dsh-offpeak-gate"
```

## Verify

```sh
node check.mjs        # price windows, 9-router routing, hold/abort release, route handling
```

## Known limits

- The off-peak rule is reproduced locally; the Chinese public-holiday list must be
  extended when the next year's dates are published.
- 9Router is a local gateway with its own billing; holding calls for DeepSeek's
  official windows only saves tokens if the gateway prices them the same way.

## Patch route

`patches/` keeps the original bundle files unchanged, for a build-time or
vendored delivery instead of a profile bundle.
