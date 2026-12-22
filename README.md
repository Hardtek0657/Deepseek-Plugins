# DeepSeek Plugins

Custom plugins and developer tooling for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness).

## Plugins

| Plugin | Type | Description | Applies |
| --- | --- | --- | --- |
| [`dsh-offpeak-gate`](./dsh-offpeak-gate) | Native | Off-peak pause gate for `llm/stream` and `tools/execute`, with a sidebar slot and `/api` route. | Immediately |
| [`dsh-no-workspace`](./dsh-no-workspace) | Native (Client) | Adds a sidebar footer action to start a new session without a workspace. | Page reload |
| [`dsh-delete-chats`](./dsh-delete-chats) | Native | Permanently delete individual idle chats from the sidebar menu with preflight checks and confirmation. | Page reload |
| [`dsh-pet-fixes`](./dsh-pet-fixes) | Patching | Applies English localization and auto-whisper silence fixes to `dsh-pet`. | Desktop restart |
| [`dsh-repo-tooling`](./dsh-repo-tooling) | Tooling | Release/ops launcher, window probe, and patch-porting utilities (not a runtime plugin). | — |

## Installation

Runtime plugins (`dsh-offpeak-gate`, `dsh-no-workspace`, `dsh-delete-chats`, `dsh-pet-fixes`) include a `package.json` with `dsh.bundle.patch`, locale files (`locale/en.json`, `locale/zh.json`), and an `icon.svg`.

Install any runtime plugin via `plugin_manager`:

```sh
plugin_manager install_bundle target="<path-to-repo>/<plugin-folder>"
```

> **Note:** `dsh-repo-tooling` is a standalone CLI/utility package and is not installed via `plugin_manager`. See [`dsh-repo-tooling/README.md`](./dsh-repo-tooling/README.md) for usage.

## Architecture

- **Native plugins** hook into documented DSH extension points (waterfalls, sidebar slots, client services) and require no bundle modifications.
- **Patching plugins** modify another plugin's prebuilt bundles where no extension point exists. They run pinned, idempotent, count-checked replacements at activation and only apply after `git apply --check` passes.

## Repository Layout

```text
.
├── dsh-offpeak-gate/    # Native off-peak gate plugin
├── dsh-no-workspace/    # Native client no-workspace session plugin
├── dsh-delete-chats/    # Native delete-chats plugin
├── dsh-pet-fixes/       # Patching plugin for dsh-pet
└── dsh-repo-tooling/    # Standalone release/ops & patch-porting tools
```

Each plugin folder also retains its original patch under `patches/` for reference or build-time patching.
