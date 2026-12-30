/**
 * Client half of @local/dsh-delete-chats.
 *
 * Adds a "Delete chat…" item to the sidebar session menu and renders an
 * accessible confirmation modal + dismissible status notices in `shell.overlay`.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-delete-chats',
  factory(require) {
    const React = require('react')
    const { MenuItemButton } = require('@deepseek-ai/dsh-client-ui-primitives')
    const h = React.createElement

    const PREFLIGHT_PATH = '/api/delete-chats/preflight'
    const DELETE_PATH = '/api/delete-chats/delete'

    async function postJson(path, body) {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-delete-chat': '1' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
    }

    function createStore() {
      let state = { pending: null, notice: null }
      const listeners = new Set()
      const emit = () => {
        for (const fn of listeners) fn()
      }
      return {
        get: () => state,
        set: (patch) => {
          state = typeof patch === 'function' ? patch(state) : { ...state, ...patch }
          emit()
        },
        subscribe: (fn) => {
          listeners.add(fn)
          return () => listeners.delete(fn)
        },
      }
    }

    function DeleteChatOverlay({ store }) {
      const snap = React.useSyncExternalStore(store.subscribe, store.get)
      const [preflight, setPreflight] = React.useState({ status: 'idle', reason: '' })
      const [deleting, setDeleting] = React.useState(false)
      const [networkLost, setNetworkLost] = React.useState(false)
      const cancelRef = React.useRef(null)

      const pending = snap.pending
      const notice = snap.notice

      const runPreflight = React.useCallback(async (sessionId) => {
        setPreflight({ status: 'checking', reason: '' })
        setNetworkLost(false)
        try {
          const res = await postJson(PREFLIGHT_PATH, { sessionId })
          if (res.ok) {
            setPreflight({ status: 'ready', loaded: res.loaded })
          } else {
            setPreflight({ status: 'blocked', reason: res.reason || 'Chat cannot be deleted right now.' })
          }
        } catch (err) {
          setPreflight({ status: 'blocked', reason: err?.message || 'Preflight check failed.' })
        }
      }, [])

      React.useEffect(() => {
        if (!pending) return
        runPreflight(pending.sessionId)
        const timer = setTimeout(() => cancelRef.current?.focus(), 0)
        return () => clearTimeout(timer)
      }, [pending, runPreflight])

      React.useEffect(() => {
        if (!pending) return
        const onKey = (e) => {
          if (e.key === 'Escape' && !deleting) {
            e.preventDefault()
            store.set({ pending: null })
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [pending, deleting, store])

      React.useEffect(() => {
        if (!notice || notice.persistent) return
        const timer = setTimeout(() => {
          store.set((s) => (s.notice === notice ? { ...s, notice: null } : s))
        }, 8000)
        return () => clearTimeout(timer)
      }, [notice, store])

      const confirmDelete = async () => {
        if (!pending || deleting || preflight.status !== 'ready') return
        setDeleting(true)
        setNetworkLost(false)
        try {
          const res = await postJson(DELETE_PATH, { sessionId: pending.sessionId })
          if (!res.ok) {
            setPreflight({ status: 'blocked', reason: res.reason || 'Deletion was refused.' })
            setDeleting(false)
            return
          }
          const warnings = Array.isArray(res.warnings) ? res.warnings : []
          store.set({
            pending: null,
            notice: res.deferred
              ? { kind: 'warning', persistent: true, text: `Archived "${pending.title}". History deletion is queued until DSH releases the chat or next starts.` }
              : warnings.length > 0
              ? {
                  kind: 'warning',
                  persistent: true,
                  text: `Deleted "${pending.title}", but some metadata cleanup failed (${warnings.join('; ')}).`,
                }
              : {
                  kind: 'success',
                  persistent: false,
                  text: `Deleted "${pending.title}".`,
                },
          })
        } catch {
          setNetworkLost(true)
        } finally {
          setDeleting(false)
        }
      }

      const children = []

      if (notice) {
        children.push(
          h(
            'div',
            {
              key: 'notice',
              role: 'status',
              style: {
                position: 'fixed',
                bottom: '16px',
                right: '16px',
                zIndex: 9999,
                maxWidth: '380px',
                padding: '10px 14px',
                borderRadius: '8px',
                background: notice.kind === 'warning' ? '#451a03' : '#18181b',
                color: '#fafafa',
                border: `1px solid ${notice.kind === 'warning' ? '#f59e0b' : '#3f3f46'}`,
                boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '13px',
              },
            },
            h('span', { style: { flex: 1 } }, notice.text),
            h(
              'button',
              {
                type: 'button',
                onClick: () => store.set({ notice: null }),
                'aria-label': 'Dismiss',
                style: {
                  background: 'transparent',
                  border: 'none',
                  color: '#a1a1aa',
                  cursor: 'pointer',
                  fontSize: '14px',
                },
              },
              '✕',
            ),
          ),
        )
      }

      if (pending) {
        children.push(
          h(
            'div',
            {
              key: 'backdrop',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-labelledby': 'dsh-delete-chat-title',
              style: {
                position: 'fixed',
                inset: 0,
                zIndex: 10000,
                background: 'rgba(0,0,0,0.55)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px',
              },
              onClick: (e) => {
                if (e.target === e.currentTarget && !deleting) store.set({ pending: null })
              },
            },
            h(
              'div',
              {
                style: {
                  width: '100%',
                  maxWidth: '420px',
                  background: '#18181b',
                  color: '#fafafa',
                  border: '1px solid #3f3f46',
                  borderRadius: '10px',
                  padding: '20px',
                  boxShadow: '0 16px 40px rgba(0,0,0,0.5)',
                },
              },
              h(
                'h2',
                { id: 'dsh-delete-chat-title', style: { margin: '0 0 8px', fontSize: '16px', fontWeight: 600 } },
                'Delete chat permanently?',
              ),
              h(
                'p',
                { style: { margin: '0 0 12px', fontSize: '13px', color: '#d4d4d8', lineHeight: 1.45 } },
                `This will permanently delete "${pending.title}" and its session logs. Workspace files and attachments are not removed. There is no undo.`,
                preflight.loaded && ' This idle chat will be archived now and deleted when DSH releases it or next starts.',
              ),
              preflight.status === 'checking'
                ? h('p', { style: { margin: '0 0 14px', fontSize: '12px', color: '#a1a1aa' } }, 'Checking chat status…')
                : null,
              preflight.status === 'blocked'
                ? h(
                    'div',
                    {
                      style: {
                        margin: '0 0 14px',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        background: '#450a0a',
                        border: '1px solid #991b1b',
                        color: '#fecaca',
                        fontSize: '12px',
                      },
                    },
                    preflight.reason,
                  )
                : null,
              networkLost
                ? h(
                    'div',
                    {
                      style: {
                        margin: '0 0 14px',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        background: '#451a03',
                        border: '1px solid #b45309',
                        color: '#fde68a',
                        fontSize: '12px',
                      },
                    },
                    'Connection lost during deletion. The chat may already be deleted.',
                  )
                : null,
              h(
                'div',
                { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' } },
                h(
                  'button',
                  {
                    ref: cancelRef,
                    type: 'button',
                    disabled: deleting,
                    onClick: () => store.set({ pending: null }),
                    style: {
                      padding: '7px 12px',
                      borderRadius: '6px',
                      border: '1px solid #3f3f46',
                      background: '#27272a',
                      color: '#fafafa',
                      cursor: deleting ? 'not-allowed' : 'pointer',
                      fontSize: '13px',
                    },
                  },
                  networkLost ? 'Close and check chat list' : 'Cancel',
                ),
                preflight.status === 'blocked' && !networkLost
                  ? h(
                      'button',
                      {
                        type: 'button',
                        onClick: () => runPreflight(pending.sessionId),
                        style: {
                          padding: '7px 12px',
                          borderRadius: '6px',
                          border: '1px solid #3f3f46',
                          background: '#27272a',
                          color: '#fafafa',
                          cursor: 'pointer',
                          fontSize: '13px',
                        },
                      },
                      'Try again',
                    )
                  : null,
                !networkLost
                  ? h(
                      'button',
                      {
                        type: 'button',
                        disabled: deleting || preflight.status !== 'ready',
                        onClick: confirmDelete,
                        style: {
                          padding: '7px 12px',
                          borderRadius: '6px',
                          border: 'none',
                          background: deleting || preflight.status !== 'ready' ? '#7f1d1d' : '#dc2626',
                          color: '#ffffff',
                          cursor: deleting || preflight.status !== 'ready' ? 'not-allowed' : 'pointer',
                          fontSize: '13px',
                          fontWeight: 500,
                        },
                      },
                      deleting ? 'Deleting…' : 'Delete permanently',
                    )
                  : null,
              ),
            ),
          ),
        )
      }

      return children.length > 0 ? h(React.Fragment, null, ...children) : null
    }

    return {
      name: 'delete-chats-client',
      inject: ['slots'],
      apply(ctx) {
        const store = createStore()

        const disposeMenu = ctx.slots.register(
          {
            name: 'sidebar.workspaces.session.menu.item',
            id: 'delete-chat',
            order: 90,
          },
          function DeleteChatMenuItem({ sessionId, displayTitle, useMenuOpenState }) {
            const [, setMenuOpen] = useMenuOpenState()
            const title = displayTitle || 'Untitled chat'
            return h(
              MenuItemButton,
              {
                style: { color: '#ef4444' },
                onSelect: () => {
                  setMenuOpen(false)
                  if (sessionId) store.set({ pending: { sessionId, title } })
                },
              },
              'Delete chat…',
            )
          },
        )

        const disposeOverlay = ctx.slots.register(
          {
            name: 'shell.overlay',
            id: 'delete-chat-overlay',
          },
          function DeleteChatOverlayWrapper() {
            const { pending } = React.useSyncExternalStore(store.subscribe, store.get)
            return h(DeleteChatOverlay, { store, key: pending?.sessionId })
          },
        )

        ctx.effect(() => () => {
          disposeMenu?.()
          disposeOverlay?.()
        })
      },
    }
  },
})
