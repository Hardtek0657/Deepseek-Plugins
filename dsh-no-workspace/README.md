# No workspace

Adds **No workspace** to the Choose workspace dropdown and starts a chat that
belongs to no workspace.

Covers §2 of `Custom-Features.md`, delivered as a **native plugin**.

## Delivery

The Harness exposes the generic `conversation.hero.workspace.action` list slot.
This plugin registers one menu row in that slot and owns all feature behavior:

- disabling or uninstalling the plugin removes the row;
- enabling it adds the row without replacing the official picker;
- the plugin creates a Session without `workspaceId` or `cwd`, then opens it.

The only Harness-side change is the reusable action slot. It contains no
No-workspace labels, ids, or Session behavior.

## What it does

On click:

```js
const id = await sessions.create({})      // no workspaceId, no cwd
uiWorkspace.openSession(id)               // creation does not navigate
```

Both steps are required: `sessions.create()` returns the id without moving the
selection, and `openSession` is what displays it. The button reports a refused
creation inline and leaves the selection untouched.

## Install

```sh
plugin_manager install_bundle  target="D:\Deepseek Harness\plugins\dsh-no-workspace"
```

A Client bundle, so it appears on the next page load.

## Where it appears

Open **Choose workspace**. **No workspace** is the first choice, followed by the
normal workspaces; **Add workspace** remains in the footer.

## Check

```sh
node check.mjs
```
