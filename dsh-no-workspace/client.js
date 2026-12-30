window.__ModuleLoader__.load({
  id: '@local/dsh-no-workspace',
  factory(require) {
    const React = require('react')
    const { Button } = require('@deepseek-ai/dsh-client-ui-primitives')
    const h = React.createElement

    function createAction(ctx) {
      return function NoWorkspaceAction() {
        const [busy, setBusy] = React.useState(false)
        const [failure, setFailure] = React.useState('')

        const select = async () => {
          if (busy) return
          const navigation = ctx.get('uiWorkspace')
          if (navigation === undefined) {
            setFailure('unavailable')
            return
          }
          setBusy(true)
          setFailure('')
          try {
            const response = await fetch('/api/no-workspace/new', { method: 'POST', headers: { 'x-new-chat': '1' } })
            if (!response.ok) throw new Error(`Could not create a clean chat folder (${response.status})`)
            const { path } = await response.json()
            if (typeof path !== 'string' || !path) throw new Error('Missing chat folder')
            const { workspaceId } = await ctx.get('workspaces').create({ path })
            await navigation.openWorkspace(workspaceId)
          } catch (error) {
            setFailure(error instanceof Error ? error.message : 'failed')
          } finally {
            setBusy(false)
          }
        }

        return h(
          Button,
          {
            variant: 'ghost',
            disabled: busy,
            onClick: select,
            title: failure || 'New chat without a workspace',
            'aria-label': failure || 'New chat without a workspace',
          },
          failure ? h('span', { role: 'alert' }, failure) : '+ No workspace',
        )
      }
    }

    return {
      inject: ['slots', 'workspaces', 'uiWorkspace'],
      apply(ctx) {
        const name = 'conversation.hero.options'
        ctx.slots.inject(name, () => ctx.slots.register({ name, id: 'no-workspace', order: -100 }, createAction(ctx)))
      },
    }
  },
})
