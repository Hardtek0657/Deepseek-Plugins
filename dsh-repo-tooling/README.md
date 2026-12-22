# Repo tooling

Maintainer tools for this Harness build. **This folder is intentionally not a
runtime plugin**: it declares no `dsh.bundle.patch`, so the plugin manager will
refuse to install it. These are commands a human runs, not capabilities the Host
composes.

Covers §5 (release and operations) and §6 (patch-port tooling) of
`Custom-Features.md`.

## Contents

| File | What it does |
| --- | --- |
| `patches/run-dsh-desktop.bat` | Windows launcher: selects Node `22.19.0` via `nvm`, then runs `corepack yarn dev`. |
| `patches/probe2.ps1` | P/Invoke window probe (`IsWindowVisible`, `IsIconic`, `GetWindowRect`, `IsWindow`) over Electron processes, for diagnosing window state. |
| `patches/port-dsh-patches.mjs` | Carries versioned patches to a new runtime: extracts the new vendored tarball, applies the previous patch onto a pristine copy, and re-emits the diff as `patches/<pkg>@<new-version>.patch`. |

## Using the patch porter

```sh
node patches/port-dsh-patches.mjs                       # port every patch
node patches/port-dsh-patches.mjs --only dsh-llm,dsh-llm-pi-ai
node patches/port-dsh-patches.mjs --dry                 # report, write nothing
```

`--only` restricts the run to packages upstream does not patch itself. Every git
call forces `core.autocrlf=false` / `core.eol=lf` so patches stay LF-only — which
matters, because a patch whose line endings drift will not apply cleanly and the
failure is easy to misread as a content conflict.

## Why these are not plugins

- The launcher and the probe run before or outside the Host; a Cordis plugin is
  only composed once the Host is up.
- The porter rewrites `patches/` in the repository, which is a release-time
  repository operation, not a capability of a running Harness.

The version pins and the `vendor/agents-anywhere` artifact also live in the repo,
not here: they are `package.json` resolutions, so copying them into this folder
would create a second source of truth.
