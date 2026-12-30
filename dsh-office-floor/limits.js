import fs from 'node:fs';
import path from 'node:path';

const maxBytes = 64 * 1024;
const failure = error => ({ ok: false, error });
const validId = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 512;
const validLimit = value => Number.isSafeInteger(value) && value >= 1 && value <= 100_000_000;

export function readLimits(dir) {
  const folder = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (folder && !folder.isDirectory()) throw Error('Unsafe Office Floor directory.');
  const file = path.join(dir, 'limits.json');
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return {};
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > maxBytes) throw Error('Unsafe or oversized limits file.');
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)));
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid limits file.');
  for (const [id, row] of Object.entries(data)) {
    if (!validId(id) || !row || typeof row !== 'object' || row.enabled !== true || !validLimit(row.tokensPerTurn)) {
      throw Error('Invalid limits data.');
    }
  }
  return data;
}

function write(dir, data) {
  const folder = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (folder && !folder.isDirectory()) throw Error('Unsafe Office Floor directory.');
  if (!folder) fs.mkdirSync(dir, { mode: 0o700 });
  const file = path.join(dir, 'limits.json');
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const fd = fs.openSync(temp, 'wx', 0o600);
  let committed = false;
  try {
    const json = JSON.stringify(data);
    if (Buffer.byteLength(json) > maxBytes) throw Error('Limits file is full.');
    fs.writeFileSync(fd, json);
    fs.fsyncSync(fd);
    fs.renameSync(temp, file);
    committed = true;
  } finally {
    fs.closeSync(fd);
    if (!committed) fs.unlinkSync(temp);
  }
}

// Keep execution controls out of workspace files: a checkout must not be able to stop an agent.
export function installGuards(ctx) {
  const guards = new WeakMap();
  ctx.on('session/event', (session, event) => {
    const guard = guards.get(session);
    if (!guard) return;
    if (event.type === 'assistant/message' || event.type === 'assistant/attempt') {
      const usage = event.data.usage;
      const count = usage?.totalTokens ?? (usage?.inputTokens + usage?.outputTokens);
      if (Number.isSafeInteger(count) && count >= 0) guard.used += count;
      else guard.unmetered++;
      if (guard.budget && guard.used >= guard.budget) guard.reason ??= 'tokens';
    } else if (event.type === 'tool/result') {
      guard.errors = event.data.message?.isError ? guard.errors + 1 : 0;
      if (guard.maxErrors && guard.errors >= guard.maxErrors) guard.reason ??= 'errors';
    }
  });
  ctx.on('agent/pre-step', async ({agent}, next) => {
    if (guards.get(agent.session)?.reason) return {kind:'reject'};
    return next();
  });
  return {
    snapshot(session) {
      const value = guards.get(session);
      return value ? {...value} : null;
    },
    change(agent, {action, budget, maxErrors}) {
      if (agent.session.header.origin !== 'subagent') return failure('Choose a live subagent.');
      if (action === 'release') {
        guards.delete(agent.session);
        return {ok:true};
      }
      if (action !== 'arm' || (budget !== null && !validLimit(budget)) ||
          (maxErrors !== null && (!validLimit(maxErrors) || maxErrors > 100)) || (!budget && !maxErrors)) {
        return failure('Choose a positive token budget or a consecutive error limit from 1 to 100.');
      }
      if (guards.has(agent.session)) return failure('Release the current guard before starting another.');
      guards.set(agent.session,{budget,maxErrors,used:0,errors:0,unmetered:0,reason:null});
      return {ok:true};
    },
  };
}

/** Persistent alert settings are separate from temporary step guards. */
export function installLimits(ctx) {
  return function limits(sessionAgent, dir, body) {
    if (!sessionAgent || !validId(sessionAgent.id) || ctx.agents.get(sessionAgent.id) !== sessionAgent) {
      return failure('Select a live agent.');
    }
    if (!sessionAgent.session || ctx.workingDirectory.host(sessionAgent.session)) return failure('Select a local workspace.');
    const cwd = ctx.workingDirectory.get(sessionAgent.session);
    if (typeof cwd !== 'string' || !path.isAbsolute(cwd) || typeof dir !== 'string' || path.resolve(dir) !== path.resolve(cwd)) {
      return failure('Select the agent’s current local workspace.');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return failure('Invalid limits request.');
    try {
      dir = path.join(dir, '.office-hive');
      const all = readLimits(dir);
      const id = sessionAgent.id;
      if (body.action === 'list') return { ok: true, limit: all[id] ?? null };
      if (body.action === 'set') {
        if (!validLimit(body.tokensPerTurn)) return failure('Enter a whole-number token alert threshold.');
        all[id] = { enabled: true, tokensPerTurn: body.tokensPerTurn };
        write(dir, all);
        return { ok: true, limit: all[id] };
      }
      if (body.action === 'disable') {
        delete all[id];
        write(dir, all);
        return { ok: true, limit: null };
      }
      return failure('Unknown limits action.');
    } catch {
      return failure('Could not safely read or save workspace limits.');
    }
  };
}
