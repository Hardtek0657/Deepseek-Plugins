/**
 * Host half of the off-peak gate.
 *
 * While the gate is on, a DeepSeek model call that would start inside a peak
 * window is held until the next off-peak minute and then runs unchanged. The
 * hold happens at model streaming and tool dispatch, so crossing into peak
 * hours during a response cannot admit its tools without another check.
 *
 * Three callers share the one state below: the sidebar toggle over the
 * connection's shared API channel, the `/offpeak` command, and the
 * `offpeak_gate` tool.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isPeak, nextOffPeakStart, nextPeakStart } from './offpeak.js'

const STATE_FILE = 'offpeak-gate.json'
/** Exact route on the shared `/api` channel the sidebar toggle reads and writes. */
const ROUTE_PATH = '/api/offpeak-gate'
/** Re-check the clock at least this often: a suspend/resume can move wall time under a long sleep. */
const RECHECK_MS = 5 * 60_000

function statePath() {
  const dir = process.env.DSH_PROFILE_DIR ?? process.env.DSH_HOME
  return dir === undefined ? undefined : join(dir, STATE_FILE)
}

/** The gate's startup state, from the profile's own record; absent means off. */
function loadEnabled() {
  const path = statePath()
  if (path === undefined) return false
  try {
    return JSON.parse(readFileSync(path, 'utf8')).enabled === true
  } catch (error) {
    // A missing file is the ordinary first run; anything else is reported and treated as off.
    if (error?.code !== 'ENOENT') {
      console.warn(`offpeak-gate: unreadable saved state (${String(error?.code ?? error)})`)
    }
    return false
  }
}

function saveEnabled(enabled) {
  const path = statePath()
  if (path === undefined) return
  try {
    writeFileSync(path, JSON.stringify({ enabled }))
  } catch (error) {
    console.warn(`offpeak-gate: could not save state (${String(error?.code ?? error)})`)
  }
}

/** Resolve after `ms`, rejecting with the signal's reason when the turn aborts. */
function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, Math.max(1, ms))
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

/**
 * Block while peak pricing applies and the gate is still on, re-reading the clock
 * rather than trusting one long timer. `stillHeld` is re-read every round, so
 * switching the gate off releases a call that is already waiting instead of only
 * changing what happens to the next one.
 */
async function holdUntilOffPeak(signal, stillHeld) {
  while (!signal.aborted && stillHeld() && isPeak(Date.now())) {
    const target = nextOffPeakStart(Date.now())
    await sleep(Math.min(target - Date.now(), RECHECK_MS), signal)
  }
}

/**
 * Whether a resolved route reaches a DeepSeek model. The gateway serving it
 * decides the provider id — `deepseek-official`, `deepseek-account`, or a local
 * router such as `9router` — so the model id is matched too.
 */
function isDeepSeek(route) {
  const provider = typeof route?.provider === 'string' ? route.provider : ''
  const model = typeof route?.model === 'string' ? route.model.toLowerCase() : ''
  return provider.startsWith('deepseek') || model.includes('deepseek')
}

/**
 * The route that produced a tool call: the session's logged request header wins;
 * a session that has not called the model yet falls back to the default
 * selection. A Host that exposes the session
 * differently must never break a turn over this, so an unreadable route degrades
 * to `undefined`, which `isDeepSeek` reads as "not DeepSeek".
 */
function routeOf(agent, defaultModel) {
  try {
    return agent?.session?.requestHeader?.()?.config ?? defaultModel?.currentSelection()
  } catch (error) {
    console.warn(`offpeak-gate: could not resolve the model route (${String(error?.message ?? error)})`)
    return undefined
  }
}

/** Format shared with the sidebar toggle's parser in `client.js`. */
function describe(state) {
  const flip = `${state.peak ? 'peak' : 'off-peak'} until ${new Date(state.nextFlipAt).toISOString().slice(11, 16)} UTC`
  return `off-peak pause: ${state.enabled ? 'ON' : 'OFF'} | ${flip}`
}

function jsonResponse(code, payload) {
  return new Response(JSON.stringify(payload), {
    status: code,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/**
 * Install the gate, its route, its command, and its tool.
 * @param ctx - the plugin's Cordis context.
 */
export function apply(ctx) {
  let enabled = loadEnabled()

  const status = () => {
    const now = Date.now()
    const peak = isPeak(now)
    // The instant the rate flips either way is what the sidebar counts down to.
    return { enabled, peak, nextFlipAt: peak ? nextOffPeakStart(now) : nextPeakStart(now) }
  }
  const setEnabled = next => {
    enabled = next
    saveEnabled(next)
    return status()
  }

  const waitForRoute = async (route, signal = new AbortController().signal) => {
    signal.throwIfAborted()
    if (enabled && isDeepSeek(route)) await holdUntilOffPeak(signal, () => enabled)
    signal.throwIfAborted()
  }

  ctx.on('llm/stream', async function* (options, next) {
    await waitForRoute(options, options.signal)
    yield* next()
  })

  ctx.on('tools/execute', async ({ agent, signal, name }, next) => {
    // Keep the control tool usable while ordinary work is held.
    if (name !== 'offpeak_gate') {
      await waitForRoute(routeOf(agent, ctx.get('agentDefaultModel')), signal)
    }
    return next()
  })

  // The sidebar foot holds no Session, so the toggle cannot use the
  // Session-addressed command remote. An exact route on the shared `/api`
  // channel rides the same carrier the page's own requests use, so it is
  // admitted by the same trust and authentication policy.
  ctx.inject(['connection'], connectionCtx => {
    connectionCtx.effect(() => {
      const remove = connectionCtx.connection.fetch.register({
        path: ROUTE_PATH,
        methods: ['GET', 'POST'],
        requestBody: 'buffered',
        fetch: async request => {
          if (request.method === 'GET') return jsonResponse(200, status())
          let body
          try {
            body = await request.json()
          } catch (error) {
            // A malformed body is the caller's error; answer 400 for it.
            return jsonResponse(400, { error: 'body-must-be-json' })
          }
          if (typeof body?.enabled !== 'boolean') {
            return jsonResponse(400, { error: 'enabled-must-be-boolean' })
          }
          return jsonResponse(200, setEnabled(body.enabled))
        },
      })
      // The registry owns its own effect in the Connection plugin, so this
      // disposer keeps the route removable from this plugin as well.
      return () => {
        void remove()
      }
    }, 'offpeak-gate: fetch route')
  })

  const commands = ctx.get('commands')
  if (commands !== undefined) {
    ctx.effect(() => commands.register({
      name: 'offpeak',
      description: 'Hold DeepSeek model calls until off-peak pricing applies (on, off, or status; off releases a call already waiting).',
      input: { hint: 'on | off | status' },
      handler: ({ rawInput }) => {
        const argument = rawInput.trim().toLowerCase()
        if (argument === 'on' || argument === 'off') {
          return { kind: 'success', text: describe(setEnabled(argument === 'on')) }
        }
        if (argument !== '' && argument !== 'status') {
          return { kind: 'error', text: 'offpeak: expected on, off, or status' }
        }
        return { kind: 'success', text: describe(status()) }
      },
    }), 'offpeak-gate: command')
  }

  const tools = ctx.get('tools')
  if (tools === undefined) return
  ctx.effect(() => tools.register({
    name: 'offpeak_gate',
    description: 'Report or set the gate that holds DeepSeek model calls until off-peak pricing applies; off releases a call already waiting.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['status', 'on', 'off'],
          description: 'Report the gate, turn the hold on, or turn it off.',
        },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: { status: { type: 'string' } },
        required: ['status'],
        additionalProperties: false,
      },
      render: (_args, value) => [{ type: 'text', text: value.status }],
    },
    execute: args => {
      const action = args?.action
      if (action === 'on' || action === 'off') return { status: describe(setEnabled(action === 'on')) }
      if (action === 'status') return { status: describe(status()) }
      throw new Error('offpeak_gate: action must be status, on, or off')
    },
  }), 'offpeak-gate: tool')
}
