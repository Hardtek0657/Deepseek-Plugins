# No workspace

Choose **+ No workspace** on the new chat row. Each click creates a fresh, empty `~/.dsh-general-chats/Chat-*` directory and registers only that directory as a workspace so DSH enables typing. Use the plugin button for each new chat. The regular New Chat command can reuse the current workspace. Folders persist for reopening chats and are not a filesystem sandbox.

Install this directory as a local DSH bundle and reload the client. No workspace picker patches are required.

Run `node check.mjs` to check registration, creation and navigation with mock services.
