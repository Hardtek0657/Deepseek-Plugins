/**
 * Runnable self-check for the off-peak gate: `node check.mjs`.
 *
 * The first half checks the price-window rule; the second drives the real
 * `apply()` with a stub context and a fixed clock, because the hold it installs
 * is the one behaviour a live run only shows during a peak window.
 */
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isPeak, nextOffPeakStart, nextPeakStart } from './offpeak.js'
import { apply } from './index.js'

const at = value => Date.parse(value)

/* ---------- price windows ---------- */

/* 2026-10-15 is a Thursday, 2026-10-16 a Friday, 2026-10-17 a Saturday. */
assert.equal(isPeak(at('2026-10-15T00:59:00Z')), false, 'before the first window')
assert.equal(isPeak(at('2026-10-15T01:00:00Z')), true, 'window opens at 01:00Z')
assert.equal(isPeak(at('2026-10-15T03:59:00Z')), true, 'window closes at 04:00Z')
assert.equal(isPeak(at('2026-10-15T04:00:00Z')), false, 'gap between windows')
assert.equal(isPeak(at('2026-10-15T06:00:00Z')), true, 'second window opens at 06:00Z')
assert.equal(isPeak(at('2026-10-15T10:00:00Z')), false, 'second window closes at 10:00Z')

/* A mid-window hold lands on the close; an off-peak instant holds for nothing. */
assert.equal(nextOffPeakStart(at('2026-10-15T02:30:00Z')), at('2026-10-15T04:00:00Z'), 'hold to the 04:00Z close')
assert.equal(nextOffPeakStart(at('2026-10-15T09:00:00Z')), at('2026-10-15T10:00:00Z'), 'hold to the 10:00Z close')
assert.equal(nextOffPeakStart(at('2026-10-15T12:00:00Z')), at('2026-10-15T12:00:00Z'), 'no hold off-peak')

/* The countdown the sidebar shows runs to the next flip in whichever direction is ahead. */
assert.equal(nextPeakStart(at('2026-10-15T02:00:00Z')), at('2026-10-15T02:00:00Z'), 'already peak')
assert.equal(nextPeakStart(at('2026-10-15T05:00:00Z')), at('2026-10-15T06:00:00Z'), 'the next window opens')
assert.equal(nextPeakStart(at('2026-10-15T12:00:00Z')), at('2026-10-16T01:00:00Z'), 'overnight to the next window')
assert.equal(nextPeakStart(at('2026-10-17T02:00:00Z')), at('2026-10-19T01:00:00Z'), 'a Beijing weekend is skipped')

/* Beijing weekends are off-peak all day, so a Saturday inside a UTC peak window is not peak. */
assert.equal(isPeak(at('2026-10-17T02:00:00Z')), false, 'Beijing Saturday inside a peak window')
assert.equal(isPeak(at('2026-10-16T16:00:00Z')), false, 'Beijing Saturday begins at 16:00Z Friday')
assert.equal(isPeak(at('2026-10-16T02:00:00Z')), true, 'Beijing Friday morning is still peak')

/* The Friday-evening window closes before the weekend starts, so a Friday hold crosses no weekend. */
assert.equal(nextOffPeakStart(at('2026-10-16T06:30:00Z')), at('2026-10-16T10:00:00Z'), 'Friday hold')

/* A weekday inside a public holiday is off-peak all day: 2026-10-01 is a Thursday. */
assert.equal(isPeak(at('2026-10-01T02:00:00Z')), false, 'National Day weekday')

/* ---------- the gate ---------- */

/* Keep the check off the real profile: a fresh temporary directory persists nothing. */
delete process.env.DSH_PROFILE_DIR
process.env.DSH_HOME = mkdtempSync(join(tmpdir(), 'offpeak-gate-check-'))

const listeners = new Map()
const commands = new Map()
const tools = new Map()
/* The shared `/api` channel registry the plugin binds to through `inject`. */
const fetchRoutes = new Map()
const connection = {
  fetch: {
    register: definition => {
      fetchRoutes.set(definition.path, definition)
      return async () => {
        fetchRoutes.delete(definition.path)
      }
    },
  },
}
const services = {
  commands: {
    register: definition => {
      commands.set(definition.name, definition)
      return () => commands.delete(definition.name)
    },
  },
  tools: {
    register: definition => {
      tools.set(definition.name, definition)
      return () => tools.delete(definition.name)
    },
  },
  connection,
}
const stub = {
  on: (name, listener) => listeners.set(name, listener),
  get: name => services[name],
  effect: install => install(),
  inject: (deps, callback) => {
    if (deps.every(dep => services[dep] !== undefined)) callback({ ...stub, ...services })
  },
}
apply(stub)

const stream = listeners.get('llm/stream')
assert.equal(typeof stream, 'function', 'the gate installed a model dispatch listener')
const execute = listeners.get('tools/execute')
assert.equal(typeof execute, 'function', 'the gate installed a tool dispatch listener')
const command = commands.get('offpeak')
assert.equal(typeof command?.handler, 'function', 'the gate installed its command')
const tool = tools.get('offpeak_gate')
assert.equal(typeof tool?.execute, 'function', 'the gate installed its tool')
const route = fetchRoutes.get('/api/offpeak-gate')
assert.equal(typeof route?.fetch, 'function', 'the gate installed the sidebar route')
assert.deepEqual(route.methods, ['GET', 'POST'], 'the route owns both the read and the write')

function callRoute(method, body) {
  const init = { method }
  if (body !== undefined) {
    init.body = typeof body === 'string' ? body : JSON.stringify(body)
    init.headers = { 'content-type': 'application/json' }
  }
  return route.fetch(new Request('http://127.0.0.1/api/offpeak-gate', init))
    .then(async response => ({ status: response.status, body: await response.json() }))
}

const deepseek = { provider: 'deepseek-official', model: 'deepseek-chat' }
/** A local router serves DeepSeek and non-DeepSeek models under one provider id. */
const routed = model => ({ provider: '9router', model })
const anthropic = { provider: 'anthropic', model: 'claude' }
const agentFor = config => ({ session: { requestHeader: () => ({ config }) } })
const entering = () => {
  let entered = false
  return { next: () => { entered = true; return Promise.resolve({ kind: 'enter', messages: [] }) }, did: () => entered }
}

async function callModel(options, next) {
  const chunks = []
  for await (const chunk of stream(options, async function* () {
    await next()
    yield { type: 'text-delta', text: 'unchanged' }
  })) chunks.push(chunk)
  assert.deepEqual(chunks, [{ type: 'text-delta', text: 'unchanged' }], 'model chunks pass through unchanged')
}

const realNow = Date.now
const peakNow = at('2026-10-15T02:00:00Z')
try {
  /* Off by default: a peak-instant step enters immediately. */
  Date.now = () => peakNow
  let gate = entering()
  await callModel({ ...deepseek, signal: new AbortController().signal }, gate.next)
  assert.equal(gate.did(), true, 'an off gate enters immediately')

  /* Turning it on is reported in the format the chat command shows. */
  const turnedOn = command.handler({ rawInput: 'on' })
  assert.equal(turnedOn.kind, 'success')
  assert.equal(turnedOn.text, 'off-peak pause: ON | peak until 04:00 UTC', 'status line for the toggle')
  assert.equal(command.handler({ rawInput: 'sideways' }).kind, 'error', 'an unknown argument is rejected')

  /* A non-DeepSeek route is never held. */
  gate = entering()
  await callModel({ ...anthropic, signal: new AbortController().signal }, gate.next)
  assert.equal(gate.did(), true, 'another provider enters immediately')

  /* A DeepSeek model behind a local router is held, and its sibling model is not. */
  gate = entering()
  await callModel({ ...routed('cx/gpt-6-astra'), signal: new AbortController().signal }, gate.next)
  assert.equal(gate.did(), true, 'a non-DeepSeek model on the router enters immediately')

  const routerController = new AbortController()
  gate = entering()
  const routedHold = callModel({ ...routed('ds/deepseek-v4-flash'), signal: routerController.signal }, gate.next)
  assert.equal(
    await Promise.race([routedHold.then(() => true), Promise.resolve(false)]),
    false,
    'a DeepSeek model on the router is held',
  )
  routerController.abort()
  await assert.rejects(routedHold, error => error === routerController.signal.reason)
  assert.equal(gate.did(), false, 'an aborted routed call never dispatches')

  /* A DeepSeek step inside a peak window is held until the turn aborts. */
  const controller = new AbortController()
  gate = entering()
  const held = callModel({ ...deepseek, signal: controller.signal }, gate.next)
  const settledEarly = await Promise.race([held.then(() => true), Promise.resolve(false)])
  assert.equal(settledEarly, false, 'the peak step is held')
  assert.equal(gate.did(), false, 'the held step has not entered')
  controller.abort()
  await assert.rejects(held, error => error === controller.signal.reason)
  assert.equal(gate.did(), false, 'an aborted model call never dispatches')

  const cancelled = new AbortController()
  cancelled.abort()
  await assert.rejects(callModel({ ...deepseek, signal: cancelled.signal }, gate.next), error => error === cancelled.signal.reason)
  assert.equal(gate.did(), false, 'an already cancelled call never dispatches')

  /* The same step outside a peak window enters immediately. */
  Date.now = () => at('2026-10-15T05:00:00Z')
  gate = entering()
  await callModel({ ...deepseek, signal: new AbortController().signal }, gate.next)
  assert.equal(gate.did(), true, 'an off-peak step enters immediately')
  assert.equal(
    command.handler({ rawInput: '' }).text,
    'off-peak pause: ON | off-peak until 06:00 UTC',
    'off-peak status line counts down to the next window',
  )

  /* Tool and command are two callers of one operation and must agree. */
  assert.deepEqual(tool.execute({ action: 'status' }), { status: command.handler({ rawInput: 'status' }).text })
  assert.equal(
    tool.execute({ action: 'off' }).status,
    'off-peak pause: OFF | off-peak until 06:00 UTC',
    'the tool sets the gate',
  )
  assert.throws(() => tool.execute({ action: 'sideways' }), /must be status, on, or off/, 'unknown action rejected')
  assert.equal(tool.output.render(undefined, { status: 'reported' })[0].text, 'reported', 'the tool renders its status')

  /* The sidebar route reports and sets the same state for a Session-less slot. */
  const read = await callRoute('GET')
  assert.equal(read.status, 200)
  assert.deepEqual(read.body, { enabled: false, peak: false, nextFlipAt: at('2026-10-15T06:00:00Z') })
  assert.equal((await callRoute('POST', { enabled: true })).body.enabled, true, 'the route turns the gate on')
  assert.equal((await callRoute('POST', {})).status, 400, 'a missing flag is rejected')
  assert.equal((await callRoute('POST', '{oops')).status, 400, 'a malformed body is rejected')

  /* ---------- releasing a held call ---------- */

  /* The hold sleeps in real time, so the check drives it with instant timers. */
  const realSetTimeout = globalThis.setTimeout
  globalThis.setTimeout = (callback, delay) => realSetTimeout(callback, Math.min(delay ?? 0, 5))
  let clock = at('2026-10-15T02:30:00Z')
  try {
    /* Switching the gate off releases a call that is already waiting. */
    Date.now = () => clock
    gate = entering()
    const holding = callModel(deepseek, gate.next)
    await new Promise(resolve => realSetTimeout(resolve, 0))
    assert.equal(gate.did(), false, 'the peak step waits while the gate is on')
    assert.equal((await callRoute('POST', { enabled: false })).body.enabled, false)
    assert.equal(
      await Promise.race([
        holding.then(() => 'released'),
        new Promise(resolve => realSetTimeout(() => resolve('held'), 50)),
      ]),
      'released',
      'switching the gate off releases the held step',
    )
    assert.equal(gate.did(), true, 'the released step enters')

    /* A held step also resumes by itself once the clock reaches the window close. */
    await callRoute('POST', { enabled: true })
    clock = at('2026-10-15T02:30:00Z')
    Date.now = () => {
      const value = clock
      clock += 60_000
      return value
    }
    gate = entering()
    await callModel({ ...deepseek, signal: new AbortController().signal }, gate.next)
    assert.equal(gate.did(), true, 'the hold ends at the flip and the step enters')
    assert.ok(clock > at('2026-10-15T04:00:00Z'), 'the hold re-read the clock until the window closed')

    /* The outgoing route wins over a stale header and a different default. */
    clock = peakNow
    Date.now = () => clock
    services.agentDefaultModel = { currentSelection: () => anthropic }
    const switchedController = new AbortController()
    gate = entering()
    const switched = callModel({ ...deepseek, agent: agentFor(anthropic), signal: switchedController.signal }, gate.next)
    await new Promise(resolve => realSetTimeout(resolve, 0))
    assert.equal(gate.did(), false, 'the actual DeepSeek route is held despite stale non-DeepSeek state')
    switchedController.abort()
    await assert.rejects(switched, error => error === switchedController.signal.reason)
    delete services.agentDefaultModel

    /* A response and successive tools can cross into peak within one step. */
    clock = at('2026-10-15T00:59:59Z')
    gate = entering()
    await callModel(deepseek, gate.next)
    assert.equal(gate.did(), true)
    const toolCall = { agent: agentFor(deepseek), name: 'shell', signal: new AbortController().signal }
    gate = entering()
    await execute(toolCall, gate.next)
    assert.equal(gate.did(), true, 'a tool dispatches before peak')
    clock = at('2026-10-15T01:00:00Z')
    gate = entering()
    const heldTool = execute(toolCall, gate.next)
    await new Promise(resolve => realSetTimeout(resolve, 0))
    assert.equal(gate.did(), false, 'the next tool in the same step waits at the peak boundary')
    clock = at('2026-10-15T04:00:00Z')
    await heldTool
    assert.equal(gate.did(), true, 'the pending tool resumes when off-peak returns')

    clock = peakNow
    const toolController = new AbortController()
    gate = entering()
    const cancelledTool = execute({ ...toolCall, signal: toolController.signal }, gate.next)
    await new Promise(resolve => realSetTimeout(resolve, 0))
    assert.equal(gate.did(), false)
    toolController.abort()
    await assert.rejects(cancelledTool, error => error === toolController.signal.reason)
    assert.equal(gate.did(), false, 'a cancelled pending tool never executes')

    gate = entering()
    await execute({ ...toolCall, agent: agentFor(anthropic) }, gate.next)
    assert.equal(gate.did(), true, 'non-DeepSeek tools are unaffected')
    gate = entering()
    const releasedTool = execute(toolCall, gate.next)
    await new Promise(resolve => realSetTimeout(resolve, 0))
    assert.equal(gate.did(), false)
    await execute({ ...toolCall, name: 'offpeak_gate' }, async () => tool.execute({ action: 'off' }))
    await releasedTool
    assert.equal(gate.did(), true, 'the control tool remains usable and releases a pending tool')
  } finally {
    globalThis.setTimeout = realSetTimeout
  }
} finally {
  Date.now = realNow
}

console.log('offpeak gate: ok')
