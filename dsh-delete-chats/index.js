import { lstatSync, realpathSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

export const name = 'delete-chats'
export const inject = ['connection', 'agents', 'sessions', 'sessionPersistence', 'workspaceRegistry']

async function check(ctx, id) {
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,127}$/.test(id)) throw new Error('Invalid chat ID.')
  const activity = await ctx.waterfall('workspace/session-activity', { sessionId: id }, async () => [])
  if (activity.length) throw new Error('Stop active work and scheduled tasks before deleting this chat.')
  const agent = ctx.agents.get(id)
  if (agent && (agent.status !== 'idle' || agent.inbox.nextTurn.length || agent.inbox.nextStep.length))
    throw new Error('Wait for the chat and queued messages to finish.')
  const record = await ctx.sessionPersistence.stat(id)
  if (record?.header.id !== id || record.location?.kind !== 'jsonl') throw new Error('No saved JSONL history found for this chat.')
  const file = resolve(record.location.path)
  const dir = dirname(file)
  const root = realpathSync(join(ctx.get('profileContext').dir, '..', '..', 'sessions'))
  if (basename(dir) !== id || dirname(dirname(dir)) !== root || realpathSync(dir) !== dir ||
      !lstatSync(dir).isDirectory() || !lstatSync(file).isFile() || !/^session\.v\d+\.jsonl(?:\.zstd)?$/.test(basename(file))) {
    throw new Error('Cannot verify the saved chat directory. Nothing was deleted.')
  }
  return { dir, revision: record.revision }
}

async function remove(ctx, id, { dir, revision }, deferred = false) {
  const handle = await ctx.sessionPersistence.open(id, 'write')
  const warnings = []
  let deleted = false
  try {
    const current = await check(ctx, id)
    if (current.dir !== dir || current.revision !== revision || ctx.sessions.get(id) || ctx.agents.get(id) ||
        (deferred && !ctx.workspaceRegistry.archivedSessionIds.includes(id))) throw new Error('The chat changed. Try again.')
    rmSync(dir, { recursive: true })
    deleted = true
  } finally {
    try { await handle.close() } catch (error) {
      if (!deleted) throw error
      warnings.push(error.message)
    }
  }
  const registry = ctx.workspaceRegistry
  try {
    await registry.unpinSession(id)
    await registry.unarchiveSession(id)
    for (const workspace of registry.list()) {
      if (workspace.sessionIds.includes(id)) await workspace.detachSession(id)
    }
  } catch (error) { warnings.push(error.message) }
  try { ctx.emit('api-session/removed', id) } catch (error) { warnings.push(error.message) }
  return { ok: true, warnings }
}

export async function apply(ctx) {
  const queue = join(ctx.get('profileContext').dir, 'pending-chat-deletions')
  mkdirSync(queue, { recursive: true, mode: 0o700 })
  const pending = new Set(readdirSync(queue).filter(id => /^session-[a-f0-9-]{36}$/.test(id)))
  async function finish(id) {
    if (!pending.has(id) || ctx.sessions.get(id) || ctx.agents.get(id)) return
    const marker = join(queue, id)
    try {
      const expected = readFileSync(marker, 'utf8')
      if (ctx.workspaceRegistry.archivedSessionIds.includes(id)) {
        const current = await check(ctx, id)
        if (expected === JSON.stringify(current)) await remove(ctx, id, current, true)
        else ctx.logger.warn(`Deletion cancelled: chat ${id} changed`)
      }
      unlinkSync(marker)
      pending.delete(id)
    } catch (error) { ctx.logger.warn(`Deferred deletion of ${id}: ${error.message}`) }
  }
  ctx.on('session/disposed', session => { void finish(session.id) }, { global: true })
  for (const id of pending) await finish(id)
  for (const action of ['preflight', 'delete']) {
    ctx.effect(() => ctx.connection.fetch.register({
      path: `/api/delete-chats/${action}`,
      methods: ['POST'],
      requestBody: 'buffered',
      async fetch(request) {
        if (request.headers.get('x-delete-chat') !== '1') return new Response(null, { status: 403 })
        try {
          const { sessionId } = await request.json()
          const target = await check(ctx, sessionId)
          const loaded = !!(ctx.agents.get(sessionId) || ctx.sessions.get(sessionId))
          if (action === 'preflight') return Response.json({ ok: true, loaded })
          if (!loaded) return Response.json(await remove(ctx, sessionId, target))
          if (!/^session-[a-f0-9-]{36}$/.test(sessionId) || !target.revision) throw new Error('Cannot verify this loaded chat.')
          await ctx.workspaceRegistry.archiveSession(sessionId)
          const current = await check(ctx, sessionId)
          if (current.revision !== target.revision) throw new Error('Chat changed during archival. Deletion cancelled.')
          writeFileSync(join(queue, sessionId), JSON.stringify(current), { flag: 'wx', mode: 0o600 })
          pending.add(sessionId)
          await finish(sessionId)
          return Response.json({ ok: true, deferred: pending.has(sessionId) })
        } catch (error) {
          return Response.json({ ok: false, reason: error.message })
        }
      },
    }))
  }
}
