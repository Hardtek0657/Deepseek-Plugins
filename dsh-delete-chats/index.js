/**
 * Host half of @local/dsh-delete-chats.
 *
 * Exposes authenticated POST routes under `/api/delete-chats/preflight` and
 * `/api/delete-chats/delete` to validate and permanently remove an idle chat's
 * durable session directory and associated metadata.
 */
import { lstatSync, realpathSync, rmSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

const PREFLIGHT_PATH = '/api/delete-chats/preflight'
const DELETE_PATH = '/api/delete-chats/delete'

export const name = 'delete-chats'
export const inject = ['webServer', 'connection', 'agents']

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

function isValidSessionId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 128 && !/[\\/:*?"<>|\0]/.test(id) && !id.includes('..')
}

function resolveSessionsRoot(ctx) {
  const jsonlConfig = ctx.config?.resolveConfigByPackage?.('@deepseek-ai/dsh-session-jsonl')
  if (typeof jsonlConfig?.directory === 'string' && jsonlConfig.directory.length > 0) {
    return resolve(jsonlConfig.directory)
  }
  const base = process.env.DSH_PROFILE_DIR ?? process.env.DSH_HOME
  return base ? join(resolve(base), 'sessions') : undefined
}

function validateSessionDir(sessionsRoot, sessionId) {
  if (!sessionsRoot) return { ok: false, reason: 'Session storage root could not be resolved.' }
  let rootReal
  try {
    rootReal = realpathSync(sessionsRoot)
  } catch {
    return { ok: false, reason: 'Session storage root does not exist.' }
  }
  const candidate = join(rootReal, sessionId)
  let stat
  try {
    stat = lstatSync(candidate)
  } catch (err) {
    if (err?.code === 'ENOENT') return { ok: false, reason: 'Chat directory was not found on disk.' }
    return { ok: false, reason: `Cannot inspect chat directory (${String(err?.code ?? err)}).` }
  }
  if (stat.isSymbolicLink() || !stat.isDirectory()) {
    return { ok: false, reason: 'Target is not a real session directory.' }
  }
  const targetReal = realpathSync(candidate)
  if (!targetReal.startsWith(rootReal + sep)) {
    return { ok: false, reason: 'Resolved path escapes the session storage root.' }
  }
  return { ok: true, path: targetReal }
}

async function preflight(ctx, sessionId) {
  if (!isValidSessionId(sessionId)) {
    return { ok: false, reason: 'Invalid session ID.' }
  }

  const agent = ctx.agents?.get?.(sessionId)
  if (agent) {
    if (agent.status === 'running') {
      return { ok: false, reason: 'Chat is currently running. Stop it before deleting.' }
    }
    if (Array.isArray(agent.inbox) && agent.inbox.length > 0) {
      return { ok: false, reason: 'Chat has queued messages. Clear them before deleting.' }
    }
  }

  try {
    const activities = await ctx.waterfall('workspace/session-activity', { sessionId })
    if (Array.isArray(activities) && activities.length > 0) {
      return { ok: false, reason: 'Chat has active background work or scheduled tasks.' }
    }
  } catch {
    // Ignore if no activity listeners are registered.
  }

  const dirCheck = validateSessionDir(resolveSessionsRoot(ctx), sessionId)
  if (!dirCheck.ok) return dirCheck

  return { ok: true, path: dirCheck.path }
}

export function apply(ctx) {
  let queue = Promise.resolve()
  const serialize = (fn) => {
    const next = queue.then(fn, fn)
    queue = next.catch(() => {})
    return next
  }

  const handleRequest = async (request) => {
    const url = new URL(request.url, 'http://localhost')
    if (request.method !== 'POST') return json(405, { ok: false, reason: 'Method not allowed.' })

    let payload
    try {
      payload = await request.json()
    } catch {
      return json(400, { ok: false, reason: 'Invalid JSON body.' })
    }

    const sessionId = payload?.sessionId
    if (url.pathname === PREFLIGHT_PATH) {
      const result = await preflight(ctx, sessionId)
      return json(200, { ok: result.ok, reason: result.reason ?? null })
    }

    if (url.pathname === DELETE_PATH) {
      return serialize(async () => {
        const check = await preflight(ctx, sessionId)
        if (!check.ok) return json(200, { ok: false, reason: check.reason })

        const warnings = []
        const agent = ctx.agents?.get?.(sessionId)
        if (agent && typeof agent.dispose === 'function') {
          try {
            await agent.dispose()
          } catch (err) {
            return json(200, { ok: false, reason: `Failed to close idle agent: ${err?.message ?? err}` })
          }
        }

        try {
          rmSync(check.path, { recursive: true, force: false })
        } catch (err) {
          return json(200, { ok: false, reason: `Failed to delete chat directory: ${err?.message ?? err}` })
        }

        try {
          await ctx.workspaceRegistry?.unpinSession?.(sessionId)
          await ctx.workspaceRegistry?.unarchiveSession?.(sessionId)
        } catch (err) {
          warnings.push(`workspace metadata: ${err?.message ?? err}`)
        }

        try {
          await ctx.sessionProjectionCache?.delete?.(sessionId)
          await ctx.storageDomain?.delete?.('session_projcache', sessionId)
        } catch (err) {
          warnings.push(`projection cache: ${err?.message ?? err}`)
        }

        try {
          await ctx.sessionQuery?.reconcile?.(sessionId)
        } catch (err) {
          warnings.push(`search index: ${err?.message ?? err}`)
        }

        try {
          ctx.emit('api-session/removed', sessionId)
        } catch {
          // Best-effort client notification.
        }

        return json(200, { ok: true, warnings })
      })
    }

    return json(404, { ok: false, reason: 'Not found.' })
  }

  const handler = ctx.connection?.createSharedFetchHandler
    ? ctx.connection.createSharedFetchHandler('/api', handleRequest)
    : handleRequest

  const disposePreflight = ctx.webServer.register({
    path: PREFLIGHT_PATH,
    method: 'POST',
    handler,
  })
  const disposeDelete = ctx.webServer.register({
    path: DELETE_PATH,
    method: 'POST',
    handler,
  })

  ctx.effect(() => () => {
    disposePreflight?.()
    disposeDelete?.()
  })
}
