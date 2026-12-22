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

await import(new URL('./index.js', import.meta.url).href)
console.log('dsh-delete-chats: check passed')
