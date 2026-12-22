/**
 * Re-applies the installed pet's whisper diagnostics and English strings.
 */
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { locatePet } from './locate.mjs'

const HERE = fileURLToPath(new URL('.', import.meta.url))

/**
 * Each step in `patches/`, with how it names its target:
 * the localizer takes the package directory, the whisper fixer takes the bundle.
 */
const STEPS = [
  { name: 'whisper', script: join(HERE, 'patches', 'apply-whisper-fix.cjs'), target: pet => join(pet, 'lib', 'index.js') },
  { name: 'english', script: join(HERE, 'patches', 'apply-english.cjs'), target: pet => pet },
  { name: 'menu', script: join(HERE, 'patches', 'apply-menu-english.cjs'), target: pet => pet },
  { name: 'speech', script: join(HERE, 'patches', 'apply-speech-english.cjs'), target: pet => pet },
]

/** Run every step against the installed copy. */
function runFixes() {
  const pet = locatePet()
  if (pet === undefined) {
    return { ok: false, report: 'pet-fixes: dsh-pet is not installed in this profile' }
  }

  const lines = []
  let ok = true
  for (const step of STEPS) {
    const result = spawnSync(process.execPath, [step.script, step.target(pet)], {
      encoding: 'utf8',
      windowsHide: true,
    })
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim()
    // The scripts exit non-zero when an anchor no longer matches; a step that
    // did not run cleanly must not be reported as applied.
    if (result.status !== 0) ok = false
    const tail = output.split('\n').filter(line => line.trim() !== '').slice(-2).join(' / ')
    lines.push(`${step.name}: ${result.status === 0 ? 'ok' : `exit-${String(result.status)}`}${tail === '' ? '' : ` — ${tail}`}`)
  }
  return { ok, report: [`pet-fixes: ${ok ? 'ok' : 'incomplete'}`, ...lines].join('\n') }
}

/**
 * Install the fixes.
 * @param ctx - the plugin's Cordis context.
 * @param config - `applyOnLoad` (default true).
 */
export function apply(ctx, config) {
  if (config?.applyOnLoad !== false) {
    console.log(runFixes().report)
  }

  const tools = ctx.get('tools')
  if (tools === undefined) return
  ctx.effect(() => tools.register({
    name: 'pet_fixes_apply',
    description: 'Re-apply the dsh-pet whisper fix and English localization to the installed bundles (idempotent).',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: {
      schema: {
        type: 'object',
        properties: { report: { type: 'string' } },
        required: ['report'],
        additionalProperties: false,
      },
      render: (_args, value) => [{ type: 'text', text: value.report }],
    },
    execute: () => ({ report: runFixes().report }),
  }), 'pet-fixes: tool')
}
