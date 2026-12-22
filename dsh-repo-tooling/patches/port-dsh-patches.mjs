/**
 * Carry the Desktop's versioned upstream patches onto a new DSH runtime version.
 *
 * Every customization to a published `@deepseek-ai/dsh*` package lives in
 * `patches/<package>@<version>.patch`, because `sync-vendored-runtime.mjs` only
 * emits a `patch:` resolution when that exact file exists. Bumping the pin
 * therefore means re-cutting each patch against the new tarball; this tool does
 * that mechanically and reports the ones that no longer apply instead of
 * dropping them silently.
 *
 * Usage:
 *   node scripts/port-dsh-patches.mjs --from 0.2.0-rc.2 --to 0.2.1-rc.2 --tarballs <dir> [--dry]
 *
 * `--tarballs` is the directory holding the new `deepseek-ai-*-<to>.tgz` files
 * (normally `deepseek-harness/dist/npm`). Without `--dry` each newly applicable
 * patch is written to `patches/<package>@<to>.patch`.
 */
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const patchesDirectory = join(root, 'patches')
const dryRun = process.argv.includes('--dry')

function flag(name) {
  const index = process.argv.indexOf(name)
  return index === -1 ? undefined : process.argv[index + 1]
}

const from = flag('--from')
const to = flag('--to')
const tarballs = flag('--tarballs')
const only = flag('--only')
if (from === undefined || to === undefined || tarballs === undefined) {
  throw new Error('usage: node scripts/port-dsh-patches.mjs --from <version> --to <version> --tarballs <dir> [--only a,b] [--dry]')
}
/** Restrict to the packages upstream does not patch itself, so its own patch set stays authoritative. */
const selected = only === undefined ? undefined : new Set(only.split(','))

const run = (command, args, options) => execFileSync(command, args, { stdio: 'pipe', encoding: 'utf8', ...options })

/** Apply one patch onto a pristine copy of a package and return the resulting diff. */
function portOne(name, patchPath) {
  const unscoped = name.slice('@deepseek-ai/'.length)
  const tarball = join(tarballs, `deepseek-ai-${unscoped}-${to}.tgz`)
  const workspace = mkdtempSync(join(tmpdir(), 'dsh-patch-port-'))
  run('tar', ['-xzf', tarball, '-C', workspace])
  const repo = join(workspace, 'repo')
  cpSync(join(workspace, 'package'), repo, { recursive: true })
  const git = args => run('git', ['-c', 'user.name=port', '-c', 'user.email=port@local', '-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.safecrlf=false', ...args], { cwd: repo })
  git(['init', '-q'])
  git(['add', '-A'])
  git(['commit', '-q', '--no-gpg-sign', '-m', 'pristine'])

  // Each fallback trades context for reach: upstream moved, the intent usually did not.
  const attempts = [
    ['--recount', '-C1'],
    ['--recount', '-C0'],
    ['--recount', '-C0', '--ignore-whitespace'],
  ]
  let applied = false
  for (const options of attempts) {
    try {
      git(['apply', ...options, patchPath])
      applied = true
      break
    } catch (error) {
      // Try the next tolerance; the final failure is reported with both sides of the hunk.
      if (error?.status === undefined) throw error
    }
  }
  if (!applied) return { name, ok: false }
  return { name, ok: true, patch: git(['diff', '--no-color']) }
}

const sources = readdirSync(patchesDirectory)
  .filter(file => file.endsWith(`@${from}.patch`))
  .filter(file => selected === undefined || selected.has(file.slice(0, -`@${from}.patch`.length)))
  .sort()

if (sources.length === 0) throw new Error(`no patches found for ${from}`)

const ported = []
const failed = []
for (const file of sources) {
  const unscoped = file.slice(0, -`@${from}.patch`.length)
  const name = `@deepseek-ai/${unscoped}`
  const result = portOne(name, join(patchesDirectory, file))
  if (!result.ok) {
    failed.push(name)
    continue
  }
  const target = join(patchesDirectory, `${unscoped}@${to}.patch`)
  if (!dryRun) writeFileSync(target, result.patch)
  ported.push(name)
}

console.log(`port-dsh-patches: ${from} -> ${to}${dryRun ? ' (dry run)' : ''}`)
console.log(`  ported: ${ported.length}/${sources.length}`)
for (const name of ported) console.log(`    ok   ${name}`)
for (const name of failed) console.log(`    FAIL ${name} (needs hand-porting)`)
if (failed.length > 0) process.exitCode = 1
