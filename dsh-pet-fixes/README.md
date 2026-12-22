# dsh-pet fixes

One plugin for the two installed-plugin patches, because both patch the same
`dsh-pet` bundles and both are undone by the same event — a `dsh-pet` update.

Covers §7 (English localization) and §8 (auto-whisper silence) of
`Custom-Features.md`.

## Why combined

- Same target: `dsh-pet`'s prebuilt bundles.
- Same failure mode: a plugin update silently restores the Chinese UI **and**
  re-introduces the broken whisper poll. Re-asserting them separately lets one
  drift while the other still reports healthy.
- One row, one toggle, one report covering both.

## What it fixes

**1. Auto-whisper reliability (§8).** The current upstream bundle already uses
`ctx.get("standaloneAi", false)` and re-arms after a failed tick. The fix plugin
keeps those safeguards and reapplies its publish-failure diagnostic.

**2. Chinese UI (§7).** `dsh-pet` is Chinese-first: its English dictionary is
selected by the *app* locale, and large parts of the UI are hardcoded Chinese the
language setting never reaches. Bubbles are LLM-generated and the Host was sending
Chinese **user** instructions even with an English persona. The localizer rewrites
the shipped bundles with ~400 count-checked replacements.

Left literal on purpose: the `[图:名称]` reaction-image tag (a protocol token
parsed by `IMG_TAG`), and API-facing Chinese that goes to the Host or console
rather than to a screen.

**Status against `dsh-pet` 0.4.14.** The release rewrote the bundles (the helper's
`sprite.js` became `sprite/*.js`, `lib/` was reshuffled), so `apply-english.cjs`
no longer matches: it reports stale anchors and exits 1. Two targeted scripts
supplement it for 0.4.14:

- `apply-menu-english.cjs` — the pet's right-click menu and tray: top-level items,
  branch headers, shortcut hints, plus the `Actions` and `Images` submenus. Those
  leaves are config keys (animation names, category ids, meme names), so a label
  table translates them for display only — the key still travels in the action
  payload, so a click plays the same animation and picks the same meme. Names
  missing from the table fall back to the key itself.
- `apply-speech-english.cjs` — what the pet says and how it sounds: whisper and
  sleep-talk instructions, the persona name line, the `[Now]` background line
  (weekday / time slot / 32 holiday names), the chat image instruction, the
  bubble failure text, and three English voices on the TTS whitelist.

The TTS voice is a hardcoded whitelist and the config validator rejects anything
outside it, so a voice is added before `main-config.jsonc` can name one. That
config carries the English persona (`pets[].whisperPrompt`) and
`voiceName: en-US-AvaNeural`; both are user data, not patched bundles.

Bubbles for balance, notifications, the chat dialog and the todo panel are still
Chinese; re-anchor those `apply-english.cjs` entries against 0.4.14 the same way
when they matter.

The menu cannot follow the app locale: the desktop helper is a separate Electron
process with no access to the `locale` preference (a client-side service), and
0.4.14 hardcodes Chinese there. The script therefore writes the wording of the
plugin's own `en` dictionary, so the menu and the settings page read the same.

## Order

`whisper` → `english` → `speech`. The latter scripts handle the UI strings and
speech/voice prompts separately.

## Install

```sh
plugin_manager install_bundle  target="D:\Deepseek Harness\plugins\dsh-pet-fixes"
```

Runs on **every activation on purpose** — a `dsh-pet` update restores both
problems. Then restart DSH Desktop: the floating window only re-reads its bundle
at startup.

## Target resolution

`DSH_PET_DIR`, else `$DSH_PROFILE_DIR/node_modules/dsh-pet`. The localizer's
original hardcoded `C:/Users/Administrator/...` path is only the last-resort
default, so the folder works on another machine.

## Verify

The tool reports one line per step:

```
pet-fixes: ok
whisper: ok — already re-arm the poll / files rewritten: 0
english: ok — files rewritten: 0
```

- `files rewritten: 0` on a second run means both are already in place.
- A `WARN n/m` or `exit-2` means an anchor no longer matches: upstream changed
  the wording or restructured the poll. Re-anchor that one entry in the matching
  `.cjs` rather than loosening the match.
- `patches/check-whisper-fix.cjs` does a synthetic-pristine round trip and requires
  byte-identical output.

## Patch route

`patches/` holds the standalone scripts plus the original `PATCHES-README.txt`;
they run the same way by hand (`node patches/apply-menu-english.cjs <dsh-pet dir>`).

Both 0.4.1 scripts check every anchor, back the first rewrite up as
`<file>.en-backup`, and run `node --check` on each rewritten file. Where the
change lands decides what reloads it:

| Script | Bundle | Picked up by |
| --- | --- | --- |
| `apply-menu-english.cjs` | `runtime/electron-helper/*` | pet window reload (`POST /dsh-pet-7340/reload`, or the "Reload config" menu item) |
| `apply-speech-english.cjs` | `lib/index.js` (host half) | a DSH Desktop restart — the host plugin loads once |

The persona and `voiceName` in `~/.dsh/dsh-pet/main-config.jsonc` are re-read per
request, so they need no reload. An `unknown voice` style warning means the config
names a voice the whitelist does not have yet — that is the restart-pending state.
