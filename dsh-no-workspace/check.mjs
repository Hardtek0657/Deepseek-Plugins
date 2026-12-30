import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile, readdir, writeFile, unlink, rmdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'
import { apply } from './index.js'

let route
apply({ effect: fn => fn(), connection: { fetch: { register: value => { route = value } } } })
const folders = []

let definition
const source = await readFile(new URL('./client.js', import.meta.url), 'utf8')
vm.runInNewContext(source, {
  window: { __ModuleLoader__: { load: value => { definition = value } } },
  Error,
  fetch: (url, options) => {
    assert.equal(url, route.path)
    assert.ok(route.methods.includes(options.method))
    return route.fetch(new Request('http://localhost' + url, options))
  },
})

const registered = new Map()
let opened
const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useState: initial => [initial, () => {}],
}
const plugin = definition.factory(id => id === 'react' ? React : { Button: 'Button' })
const ctx = {
  get: name => name === 'workspaces'
    ? { create: async options => {
        assert.equal(dirname(options.path), join(homedir(), '.dsh-general-chats'))
        assert.deepEqual(await readdir(options.path), [])
        folders.push(options.path)
        return { workspaceId: options.path }
      } }
    : name === 'uiWorkspace' ? { openWorkspace: async id => { opened = id } } : undefined,
  slots: {
    inject: (name, install) => install(),
    register: (options, component) => registered.set(options.name, component),
  },
}
plugin.apply(ctx)
assert.deepEqual([...registered.keys()], ['conversation.hero.options'])
for (let i = 0; i < 2; i++) {
  opened = undefined
  const row = registered.get('conversation.hero.options')({})
  assert.equal(row.type, 'Button')
  await row.props.onClick()
  assert.ok(opened)
  assert.equal(opened, folders.at(-1))
  if (folders.length === 1) await writeFile(join(opened, 'first-chat.txt'), 'first', { flag: 'wx' })
}
assert.equal(new Set(folders).size, 2)
await unlink(join(folders[0], 'first-chat.txt'))
for (const folder of folders) await rmdir(folder)
console.log('dsh-no-workspace: ok')
