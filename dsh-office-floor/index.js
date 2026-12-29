import fs from 'node:fs';
import path from 'node:path';

export const inject = ['agents', 'connection'];

function getHiveDir(ctx) {
  const list = typeof ctx.agents?.list === 'function' ? ctx.agents.list() : [];
  const cwd = list.find((a) => a.session?.cwd)?.session?.cwd || process.cwd();
  return path.join(cwd, '.office-hive');
}

function readJsonSafe(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonSafe(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

function summarizeAgent(agent) {
  const session = agent.session;
  const id = session?.id ?? agent.id ?? String(Math.random());
  const title = session?.title || agent.name || 'Agent';
  const status = agent.status || (agent.busy ? 'running' : 'idle');
  const parentId = agent.parentSessionId ?? session?.parentId ?? null;
  const cwd = session?.cwd ?? null;
  return {
    id,
    name: agent.name || title,
    title,
    role: parentId ? 'subagent' : 'lead',
    parentId,
    status,
    cwd,
  };
}

export function getFloorState(ctx) {
  const list = typeof ctx.agents?.list === 'function' ? ctx.agents.list() : [];
  const hiveDir = getHiveDir(ctx);
  const tasks = readJsonSafe(path.join(hiveDir, 'tasks.json'), []);
  const messages = readJsonSafe(path.join(hiveDir, 'messages.json'), []);
  return {
    updatedAt: Date.now(),
    hiveDir,
    agents: list.map(summarizeAgent),
    tasks,
    messages: messages.slice(-50),
  };
}

export async function sendMessage(ctx, { agentId, text } = {}) {
  if (!agentId || !text || typeof text !== 'string') {
    return { ok: false, error: 'Missing agentId or text' };
  }
  const hiveDir = getHiveDir(ctx);
  const messagesFile = path.join(hiveDir, 'messages.json');
  const messages = readJsonSafe(messagesFile, []);
  messages.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, to: agentId, from: 'user', text, ts: Date.now() });
  writeJsonSafe(messagesFile, messages.slice(-200));

  const target = ctx.agents?.get?.(agentId);
  if (!target) {
    return { ok: true, queued: true };
  }
  if (typeof target.send === 'function') {
    await target.send(text);
    return { ok: true };
  }
  if (typeof target.prompt === 'function') {
    await target.prompt(text);
    return { ok: true };
  }
  return { ok: true, queued: true };
}

export function saveTask(ctx, { id, title, status, owner } = {}) {
  if (!title || typeof title !== 'string') {
    return { ok: false, error: 'Missing task title' };
  }
  const hiveDir = getHiveDir(ctx);
  const tasksFile = path.join(hiveDir, 'tasks.json');
  const tasks = readJsonSafe(tasksFile, []);
  const now = Date.now();
  if (id) {
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx >= 0) {
      tasks[idx] = { ...tasks[idx], title, status: status || tasks[idx].status, owner: owner ?? tasks[idx].owner, updatedAt: now };
      writeJsonSafe(tasksFile, tasks);
      return { ok: true, task: tasks[idx] };
    }
  }
  const task = {
    id: `task-${now}-${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim(),
    status: status || 'todo',
    owner: owner || 'lead',
    createdAt: now,
    updatedAt: now,
  };
  tasks.push(task);
  writeJsonSafe(tasksFile, tasks);
  return { ok: true, task };
}

export function deleteTask(ctx, { id } = {}) {
  if (!id) return { ok: false, error: 'Missing task id' };
  const hiveDir = getHiveDir(ctx);
  const tasksFile = path.join(hiveDir, 'tasks.json');
  const tasks = readJsonSafe(tasksFile, []).filter((t) => t.id !== id);
  writeJsonSafe(tasksFile, tasks);
  return { ok: true };
}

export function apply(ctx) {
  const pluginDir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  ctx.effect(() => {
    const r1 = ctx.connection.fetch.register({
      methods: ['GET'],
      path: '/api/office-floor/state',
      fetch: () => Response.json(getFloorState(ctx)),
    });
    const r2 = ctx.connection.fetch.register({
      methods: ['POST'],
      path: '/api/office-floor/send',
      requestBody: 'buffered',
      fetch: async (req) => Response.json(await sendMessage(ctx, await req.json())),
    });
    const r3 = ctx.connection.fetch.register({
      methods: ['POST'],
      path: '/api/office-floor/task',
      requestBody: 'buffered',
      fetch: async (req) => Response.json(saveTask(ctx, await req.json())),
    });
    const r4 = ctx.connection.fetch.register({
      methods: ['POST'],
      path: '/api/office-floor/task/delete',
      requestBody: 'buffered',
      fetch: async (req) => Response.json(deleteTask(ctx, await req.json())),
    });
    const r5 = ctx.connection.fetch.register({
      methods: ['GET'],
      path: '/api/office-floor/assets/office.tmj',
      fetch: () => new Response(fs.readFileSync(path.join(pluginDir, 'assets/maps/office.tmj')), {
        headers: { 'Content-Type': 'application/json' },
      }),
    });
    const r6 = ctx.connection.fetch.register({
      methods: ['GET'],
      path: '/api/office-floor/assets/a5-office-floors-walls.png',
      fetch: () => new Response(fs.readFileSync(path.join(pluginDir, 'assets/tilesets/a5-office-floors-walls.png')), {
        headers: { 'Content-Type': 'image/png' },
      }),
    });
    const r7 = ctx.connection.fetch.register({
      methods: ['GET'],
      path: '/api/office-floor/assets/office-tileset.png',
      fetch: () => new Response(fs.readFileSync(path.join(pluginDir, 'assets/tilesets/office-tileset.png')), {
        headers: { 'Content-Type': 'image/png' },
      }),
    });
    return () => {
      r1?.(); r2?.(); r3?.(); r4?.(); r5?.(); r6?.(); r7?.();
    };
  }, 'office-floor-routes');
}
