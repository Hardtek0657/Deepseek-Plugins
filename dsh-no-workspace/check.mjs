import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'

let definition
const source = await readFile(new URL('./client.js', import.meta.url), 'utf8')
vm.runInNewContext(source, {
  window: { __ModuleLoader__: { load: value => { definition = value } } },
  Error,
})

let registered
let opened
let closed = false
const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useState: initial => [initial, () => {}],
}
const plugin = definition.factory(id => id === 'react' ? React : { MenuItemButton: 'MenuItemButton' })
const ctx = {
  get: name => name === 'sessions'
    ? { create: async options => { assert.equal(Object.keys(options).length, 0); return 'session-1' } }
    : name === 'uiWorkspace' ? { openSession: id => { opened = id } } : undefined,
  slots: {
    inject: (_name, install) => { install() },
    register: (_options, component) => { registered = component },
  },
}
plugin.apply(ctx)
const row = registered({ busy: false, close: () => { closed = true } })
await row.props.onSelect()
assert.equal(opened, 'session-1')
assert.equal(closed, true)
console.log('dsh-no-workspace: ok')
