# dsh-delete-chats

Permanently delete individual idle chats from DeepSeek Harness with preflight safety checks and an explicit confirmation dialog.

## Install

```sh
plugin_manager install_bundle target="<path-to-repo>/dsh-delete-chats"
```

## Features

- **Sidebar menu action**: Adds **Delete chat…** to each chat's `•••` / right-click menu.
- **Preflight & revalidation**: Refuses running chats, queued inbox messages, or active background work (`workspace/session-activity`), and verifies the canonical session directory is a real directory (not a symlink) inside the session root.
- **Scope**: Deletes the saved JSONL session directory, detaches workspace references and notifies the sidebar. Loaded idle chats are archived on confirmation and queued until release or startup. Only unchanged, still-archived histories are eligible for deferred deletion. Workspace files, shared attachments and separate caches are not erased.
- **Accessible confirmation & notices**: Focuses **Cancel** by default, closes on `Escape`, supports **Try again** on preflight blocks, handles lost connections, and shows dismissible success or persistent warning notices.

## Verify

```sh
node check.mjs
```
