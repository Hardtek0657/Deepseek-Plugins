import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { memory } from './memory.js';
import { readTasks, runTask, assignedTo, reportTask } from './tasks.js';
import { summarize } from './activity.js';
import { hive, recordMessage } from './hive.js';
import { roster } from './roster.js';
import { installGuards, installLimits, readLimits } from './limits.js';

export const inject = ['agents', 'connection', 'workingDirectory', 'tools'];
const assets = new URL('./assets/', import.meta.url);
const mapFiles = ['maps/office.tmj', 'tilesets/a5-office-floors-walls.png', 'tilesets/office-tileset.png'];
const interiors = 'tilesets/interiors.png';
const hasAsset = file => fs.lstatSync(new URL(file, assets), { throwIfNoEntry: false })?.isFile() === true;
const failure = error => ({ ok: false, error });
const valid = (value, limit) => typeof value === 'string' && value.trim() && value.length <= limit;

function workspace(ctx, agent) {
  if (!agent || ctx.workingDirectory.host(agent.session)) return null;
  const cwd = ctx.workingDirectory.get(agent.session);
  return cwd && path.isAbsolute(cwd) ? path.normalize(cwd) : null;
}

function hiveDir(cwd) {
  const dir = path.join(cwd, '.office-hive');
  const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (stat && !stat.isDirectory()) throw new Error('Unsafe office data directory.');
  return dir;
}

export async function getFloorState(ctx, sessionId, guards) {
  const list = ctx.agents.list();
  const selected = sessionId == null ? null : ctx.agents.get(sessionId);
  const cwd = workspace(ctx, selected);
  const messages = [], handoffs = [];
  const agents = cwd ? await Promise.all(list.filter(a => workspace(ctx, a) === cwd).map(a => summarize(ctx, a, cwd, messages, handoffs))) : [];
  const local = new Set(agents.map(agent=>agent.id));
  if (guards) for (const row of agents) {
    const guard = guards.snapshot(ctx.agents.get(row.id)?.session);
    if (guard) row.guard = guard;
  }
  const dir = cwd && hiveDir(cwd);
  let alerts = [];
  if (dir) {
    try {
      const settings = readLimits(dir);
      alerts = agents.filter(a=>a.tokens != null && a.tokens >= settings[a.id]?.tokensPerTurn).map(a=>a.id);
    } catch { alerts = null; }
  }
  return { updatedAt: Date.now(), sessionId: cwd ? selected.id : null, hiveDir: dir, agents, alerts,
    handoffs: handoffs.filter(event=>local.has(event.from)).sort((a,b)=>a.ts-b.ts || a.id.localeCompare(b.id)).slice(-50),
    tasks: dir ? readTasks(dir) : [], messages: messages.sort((a, b) => a.ts - b.ts).slice(-50),
    hasMap: mapFiles.every(hasAsset), hasInteriors: hasAsset(interiors) };
}

export async function sendMessage(ctx, { agentId, text, sessionId }) {
  if (!valid(agentId, 512) || !valid(text, 32000)) return failure('Invalid agent or message.');
  const agent = ctx.agents.get(agentId);
  if (!agent || !workspace(ctx, agent) || workspace(ctx, ctx.agents.get(sessionId)) !== workspace(ctx, agent)) {
    return failure('Agent is no longer available in this workspace.');
  }
  const id = randomUUID();
  const message = Object.freeze({ id, role: 'user', source: Object.freeze({ kind: 'user', rpcId: `office-floor:${id}` }),
    content: Object.freeze([Object.freeze({ type: 'text', text: text.trim() })]) });
  await agent.steer(message);
  return { ok: true, message: { id, to: agent.id, from: 'user', text: text.trim(), ts: Date.now() } };
}

function taskTool(ctx) {
  return {
    name: 'office_task', host: 'independent',
    description: 'List your dispatched Office Floor tasks, or update the status of one assigned to this agent. Use only for Office Floor work.',
    parameters: { type: 'object', additionalProperties: false, properties: {
      id: {type:'string',description:'Task ID for a status update. Omit both parameters to list.'},
      status: {type:'string',enum:['doing','blocked','done']},
      report: {type:'string',maxLength:1000,description:'Optional short progress, blocker or result saved on this workspace task. Do not include secrets.'},
    } },
    output: {schema:{type:'string'},render:(_,text)=>[{type:'text',text}]},
    async execute(args, {agent}) {
      const cwd = workspace(ctx,agent);
      if (!cwd) return 'No local workspace.';
      const dir = hiveDir(cwd);
      if (!args || Object.keys(args).length===0) {
        const mine = readTasks(dir).filter(t=>assignedTo(t,agent.id));
        return JSON.stringify(mine.slice(-50).map(({id,title,status})=>({id,title:title.slice(0,180),status})));
      }
      const result = reportTask(dir,agent.id,args);
      return result.ok ? `${result.task.id}: ${result.task.status}` : result.error;
    },
  };
}

export function apply(ctx) {
  const limits = installLimits(ctx);
  const guards = installGuards(ctx);
  ctx.effect(() => ctx.tools.register(taskTool(ctx)), 'office-floor:tasks');
  const route = (method, suffix, fetch) => ctx.effect(() => ctx.connection.fetch.register({
    methods: [method], path: `/api/office-floor/${suffix}`, requestBody: 'buffered', fetch,
  }), `office-floor:${suffix}`);
  const json = (result, status = result.ok === false ? 400 : 200) => Response.json(result, { status, headers: { 'Cache-Control': 'no-store' } });
  route('GET', 'offices', async () => {
    const offices = [];
    for (const agent of ctx.agents.list()) {
      const cwd = workspace(ctx,agent);
      if (!cwd || agent.session.header.origin==='subagent') continue;
      offices.push({id:agent.id,cwd,title:ctx.get('sessionTitle')?.get(agent.session)?.title || agent.id});
    }
    return json({offices});
  });
  route('GET', 'state', async req => {
    try { return json(await getFloorState(ctx, new URL(req.url).searchParams.get('sessionId'), guards)); }
    catch { return json(failure('Cannot load the office. Check the workspace and task file.'), 500); }
  });
  const post = (suffix, action) => route('POST', suffix, async req => {
    if (req.headers.get('x-office-floor') !== '1') return json(failure('Missing office request header.'), 403);
    if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return json(failure('Expected JSON.'), 415);
    const bytes = await req.arrayBuffer();
    if (bytes.byteLength > 256 * 1024) return json(failure('Request too large.'), 413);
    let body;
    try { body = JSON.parse(new TextDecoder().decode(bytes)); }
    catch { return json(failure('Invalid JSON.')); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json(failure('Expected an object.'));
    try {
      const session = valid(body.sessionId,512) && ctx.agents.get(body.sessionId);
      const cwd = workspace(ctx,session);
      if (!cwd) return json(failure('Select a live local session.'));
      const send = (agentId,text) => {
        const target = ctx.agents.get(agentId);
        if (target && workspace(ctx,target)===cwd && guards.snapshot(target.session)?.reason) return failure('Release the agent guard before sending work.');
        return sendMessage(ctx,{sessionId:session.id,agentId,text});
      };
      return json(await action(hiveDir(cwd),body,send,session));
    } catch { return json(failure(suffix === 'send' ? 'Delivery unconfirmed. Check the conversation before resending.' : 'Check the workspace and office data files.'), 500); }
  });
  post('send', async (dir,body,send) => {
    const result = await send(body.agentId,body.text);
    if (result.ok) {
      const saved = recordMessage(dir,result.message);
      if (!saved.ok) result.warning = saved.error;
    }
    return result;
  });
  post('task', (dir,body,send,session) => {
    if (body.coordinate===true && (body.action!=='dispatch' || body.ownerId!==session.id || session.session.header.origin==='subagent')) return failure('Assign the task to the current lead before coordinating.');
    if (body.action === 'dispatch' && (!valid(body.title,1000) || typeof body.description !== 'string')) return failure('Review the task before dispatch.');
    return runTask(dir,body,send);
  });
  post('task/delete', (dir,body) => runTask(dir,{...body,action:'delete'}));
  post('memory', memory);
  post('automation', async (dir,{id}) => {
    const schedule = ctx.get('schedule');
    if (!schedule) return failure('Harness Schedules is not enabled.');
    const cwd = path.dirname(dir);
    const local = sessionId => workspace(ctx,ctx.agents.get(sessionId)) === cwd;
    const belongs = ({target}) => target.kind === 'session' ? local(target.sessionId)
      : !!target.create?.cwd && path.isAbsolute(target.create.cwd) && path.resolve(target.create.cwd) === cwd;
    if (id !== undefined) {
      if (!valid(id,512)) return failure('Invalid schedule ID.');
      const item = await schedule.view({id});
      if (!item.target || !belongs(item)) return failure('Schedule not available in this workspace.');
      const page = await schedule.history({id,limit:20});
      if (!page.records) return failure('Delivery history unavailable.');
      return {ok:true, records:page.records.filter(r=>local(r.targetSessionId)).map(({scheduledAt,deliveredAt,targetSessionId})=>({scheduledAt,deliveredAt,targetSessionId}))};
    }
    const items = (await schedule.catalog()).filter(belongs).map(({id,title,status,scheduledAt,kind,target,executionActive})=>({
      id,title,status,kind,scheduledAt:status==='active'?scheduledAt:null,active:!!executionActive,
      agentId:target.kind==='session'?target.sessionId:null,
    }));
    return {ok:true,items};
  });
  post('hive', hive);
  post('roster', (dir,body,_,session) => roster(ctx,session,dir,body));
  post('limits', (dir,body) => limits(valid(body.agentId,512) && ctx.agents.get(body.agentId),path.dirname(dir),body));
  post('guard', (dir,body,_,parent) => {
    const target = valid(body.agentId,512) && ctx.agents.get(body.agentId);
    if (!target || workspace(ctx,target)!==workspace(ctx,parent) || target.session.header.parentSession !== parent.id) return failure('Choose a direct child in this workspace.');
    return guards.change(target,body);
  });
  for (const file of [...mapFiles, interiors]) {
    route('GET', `assets/${path.basename(file)}`, async () => {
      try {
        if (!hasAsset(file)) return new Response(null, { status: 404 });
        return new Response(await fs.promises.readFile(new URL(file, assets)), {
          headers: { 'Content-Type': file.endsWith('.png') ? 'image/png' : 'application/json' },
        });
      } catch (error) { return new Response(null, { status: error.code === 'ENOENT' ? 404 : 500 }); }
    });
  }
}
