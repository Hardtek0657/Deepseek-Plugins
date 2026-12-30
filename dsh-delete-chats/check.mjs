import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

assert.equal(pkg.name, '@local/dsh-delete-chats')
assert.equal(pkg.type, 'module')
assert.ok(pkg.dsh?.bundle?.patch, 'missing dsh.bundle.patch')
assert.ok(existsSync(join(root, 'index.js')), 'missing index.js')
assert.ok(existsSync(join(root, 'client.js')), 'missing client.js')
assert.ok(existsSync(join(root, 'icon.svg')), 'missing icon.svg')
assert.ok(existsSync(join(root, 'locale/en.json')), 'missing locale/en.json')
assert.ok(existsSync(join(root, 'locale/zh.json')), 'missing locale/zh.json')

import { apply } from './index.js'
import { runInNewContext } from 'node:vm'
import { mkdirSync, mkdtempSync, writeFileSync, realpathSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'

const slots = {}
let client
runInNewContext(readFileSync(join(root, 'client.js'), 'utf8'), {
  window: { __ModuleLoader__: { load: def => { client = def } } },
})
const react = { createElement: (_, props) => props, useSyncExternalStore: (_, get) => get() }
client.factory(() => react).apply({ slots: { register: ({ id }, render) => { slots[id] = render } }, effect() {} })
const sessionId = 'session-test'
let menu = true
slots['delete-chat']({ sessionId, displayTitle: 'Test', useMenuOpenState: () => [menu, v => { menu = v }] }).onSelect()
assert.equal(menu, false)
assert.equal(slots['delete-chat-overlay']().store.get().pending.sessionId, sessionId)

const temp = realpathSync(mkdtempSync(join(tmpdir(), 'delete-chat-check-')))
const profile = join(temp, 'profiles', 'test')
const dir = join(temp, 'sessions', 'project', sessionId)
mkdirSync(dir, { recursive: true })
const path = join(dir, 'session.v4.jsonl.zstd')
writeFileSync(path, 'fixture')
const routes = {}
let busy = false, removed, closed = false
const host = {
  get: name => name === 'profileContext' ? { dir: profile } : undefined,
  on() {},
  effect: fn => fn(), connection: { fetch: { register: route => { routes[route.path] = route.fetch } } },
  agents: new Map(), sessions: new Map(), waterfall: (_, input, next) => busy ? ['turn'] : next(),
  sessionPersistence: {
    stat: id => ({ header: { id }, revision: 'v1', location: { kind: 'jsonl', path: join(dirname(dir), id, 'session.v4.jsonl.zstd') } }),
    open: (_, access) => { assert.equal(access, 'write'); return { close() { closed = true } } },
  },
  workspaceRegistry: { archivedSessionIds: [], archiveSession(id) { this.archivedSessionIds.push(id) }, unpinSession() {}, unarchiveSession() {}, list: () => [] },
  emit: (_, id) => { removed = id },
}
await apply(host)
async function post(action, id = sessionId) {
  const request = new Request('http://localhost/', { method: 'POST', headers: { 'x-delete-chat': '1' }, body: JSON.stringify({ sessionId: id }) })
  return (await routes['/api/delete-chats/' + action](request)).json()
}
assert.equal((await post('preflight')).ok, true)
busy = true
assert.equal((await post('delete')).ok, false)
busy = false
assert.equal((await post('delete', '..')).ok, false)
assert.ok(existsSync(path))
assert.deepEqual(await post('delete'), { ok: true, warnings: [] })
assert.ok(closed && !existsSync(dir))
assert.equal(removed, sessionId)
const idle = 'session-12345678-1234-1234-1234-123456789abc'
const saved = join(dirname(dir), idle)
mkdirSync(saved)
writeFileSync(join(saved, 'session.v4.jsonl.zstd'), 'fixture')
host.agents.set(idle, { status: 'idle', inbox: { nextTurn: [], nextStep: [] } })
assert.equal((await post('preflight', idle)).ok, true)
assert.equal((await post('delete', idle)).deferred, true)
assert.ok(existsSync(saved))
host.agents.clear()
await apply(host)
assert.equal(removed, idle)
assert.ok(!existsSync(saved))
for (const empty of [join(profile, 'pending-chat-deletions'), profile, dirname(profile)]) rmdirSync(empty)
for (const empty of [dirname(dir), join(temp, 'sessions'), temp]) rmdirSync(empty)
console.log('dsh-delete-chats: check passed')
