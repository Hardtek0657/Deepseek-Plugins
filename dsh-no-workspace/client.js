/** Add a workspace-less Session action to the official workspace picker. */
window.__ModuleLoader__.load({
  id: '@local/dsh-no-workspace',
  factory(require) {
    const React = require('react')
    const { MenuItemButton } = require('@deepseek-ai/dsh-client-ui-primitives')
    const h = React.createElement

    function createAction(ctx) {
      return function NoWorkspaceAction({ busy: pickerBusy, close }) {
        const [busy, setBusy] = React.useState(false)
        const [failure, setFailure] = React.useState('')

        const select = async () => {
          if (busy || pickerBusy) return
          const sessions = ctx.get('sessions')
          const navigation = ctx.get('uiWorkspace')
          if (sessions === undefined || navigation === undefined) {
            setFailure('unavailable')
            return
          }
          setBusy(true)
          setFailure('')
          try {
            const sessionId = await sessions.create({})
            navigation.openSession(sessionId)
            close()
          } catch (error) {
            setFailure(error instanceof Error ? error.message : 'failed')
          } finally {
            setBusy(false)
          }
        }

        return h(
          MenuItemButton,
          {
            disabled: busy || pickerBusy,
            onSelect: select,
          },
          failure === '' ? 'No workspace' : `No workspace · ${failure}`,
        )
      }
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.hero.workspace.action', () => ctx.slots.register({
          name: 'conversation.hero.workspace.action',
          id: 'no-workspace',
          order: -100,
          label: 'No workspace',
        }, createAction(ctx)))
      },
    }
  },
})
