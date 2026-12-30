import { mkdir, mkdtemp } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const inject = ['connection']

export function apply(ctx) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/no-workspace/new',
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      if (request.headers.get('x-new-chat') !== '1') return new Response(null, { status: 403 })
      const root = join(homedir(), '.dsh-general-chats')
      await mkdir(root, { recursive: true, mode: 0o700 })
      return Response.json({ path: await mkdtemp(join(root, 'Chat-')) })
    },
  }))
}
