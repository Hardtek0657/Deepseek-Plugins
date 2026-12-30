import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { apply } from './index.js';

function fixture(t, schedule) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office floor '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const other = path.join(root, 'other');
  fs.mkdirSync(other);
  const agents = new Map(), routes = new Map(), disposers = [], tools = new Map();
  function add(id, cwd, parentSession) {
    const events = [];
    const agent = {
      id, status: parentSession ? 'running' : 'idle', model: { current: () => ({ model: 'example' }) },
      session: { cwd, header: { origin: parentSession ? 'subagent' : undefined, parentSession }, inheritedEventCount: 0,
        get seq() { return events.length; }, readEvents: async from => events.slice(from) },
      steer(message) { events.push({ type: 'agent/inbox/spliced', data: { inserted: [message] }, time: 1 }); },
      events,
    };
    agents.set(id, agent);
    return agent;
  }
  const lead = add('root', root), child = add('child', root, 'root');
  add('other', other);
  const listeners = {};
  apply({
    on(name,fn) { listeners[name] = fn; },
    tools: { register(tool) { tools.set(tool.name,tool); return ()=>tools.delete(tool.name); } },
    agents: { list: () => [...agents.values()], get: id => agents.get(id) },
    workingDirectory: { get: session => session.cwd, host: session => session.host },
    get: key => ({ schedule, sessionTitle: { get: () => ({ title: 'Example' }) }, subagents: { namesOf: () => ({ self: 'review' }) } })[key],
    connection: { fetch: { register(route) {
      assert.equal(route.requestBody, 'buffered');
      assert.ok(!routes.has(route.path));
      routes.set(route.path, route);
      return async () => routes.delete(route.path);
    } } },
    effect(fn) { disposers.push(fn()); },
  });
  t.after(async () => { for (const dispose of disposers) await dispose(); assert.equal(routes.size, 0); });
  const request = (suffix, body, header = '1') => {
    const req = new Request(`http://localhost/api/office-floor/${suffix}`, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-office-floor': header }, body: JSON.stringify(body),
    });
    const route = routes.get(new URL(req.url).pathname);
    assert.deepEqual(route.methods, [req.method]);
    return route.fetch(req);
  };
  const api = async (...args) => (await request(...args)).json();
  return { root, other, agents, lead, child, request, api, tools, listeners };
}

test('workspace picker exposes local leads, never silently substitutes another session', async t=>{
  const {api,agents,root,other}=fixture(t);
  assert.deepEqual((await api('offices')).offices,[{id:'root',cwd:root,title:'Example'},{id:'other',cwd:other,title:'Example'}]);
  for (const url of ['state','state?sessionId=missing']) {
    const state=await api(url);
    assert.equal(state.sessionId,null);
    assert.deepEqual(state.agents,[]);
    assert.equal(state.hiveDir,null);
  }
  agents.get('other').session.host={id:'remote'};
  assert.deepEqual((await api('offices')).offices.map(o=>o.id),['root']);
  assert.equal((await api('state?sessionId=other')).sessionId,null);
});

test('guards stop only opted-in children at the next step, never replay work, and release explicitly', async t => {
  const {api,child,lead,listeners} = fixture(t);
  const change = body=>api('guard',{sessionId:'root',agentId:'child',...body});
  const step = agent=>listeners['agent/pre-step']({agent},()=>({kind:'enter'}));
  const usage = totalTokens=>listeners['session/event'](child.session,{type:'assistant/message',data:{usage:{totalTokens}}});
  const result = isError=>listeners['session/event'](child.session,{type:'tool/result',data:{message:{isError}}});
  const arm = {action:'arm',budget:100,maxErrors:2};
  assert.equal((await change({...arm,agentId:'root'})).ok,false);
  assert.equal((await change({...arm,sessionId:'other'})).ok,false);
  assert.equal((await change({...arm,budget:-1})).ok,false);
  usage(200);
  assert.equal((await step(child)).kind,'enter');
  assert.equal((await change(arm)).ok,true);
  usage(60); result(true); result(false); result(true);
  assert.equal((await step(child)).kind,'enter');
  usage(40);
  assert.equal((await step(child)).kind,'reject');
  assert.equal((await step(lead)).kind,'enter');
  assert.equal((await api('state?sessionId=root')).agents[1].guard.reason,'tokens');
  assert.equal((await api('send',{sessionId:'root',agentId:'child',text:'do work'})).ok,false);
  assert.equal((await change(arm)).ok,false);
  assert.equal((await change({action:'release'})).ok,true);
  assert.equal((await step(child)).kind,'enter');
  assert.equal(child.events.length,0);
  await change({...arm,budget:null}); result(true); result(true); result(false);
  assert.equal((await step(child)).kind,'reject');
  assert.equal((await api('state?sessionId=root')).agents[1].guard.reason,'errors');
});

test('automation exposes only local targets and receipts without stored prompts or scheduler writes', async t => {
  const items = [];
  let reads=0;
  const {api,root,other}=fixture(t,{
    catalog:async()=>items,
    view:async({id})=>items.find(item=>item.id===id) ?? {code:'schedule_not_found'},
    history:async request=>{
      reads++;
      assert.deepEqual(request,{id:'live',limit:20});
      return {records:['root','other','inactive'].map(targetSessionId=>({targetSessionId,deliveredAt:'2026-11-01T00:00:00Z',prompt:'private'}))};
    },
  });
  items.push({id:'live',status:'active',title:'Daily check',prompt:'private',target:{kind:'session',sessionId:'root'}},
    {id:'remote',target:{kind:'session',sessionId:'other'}},
    {id:'here',status:'ended',scheduledAt:'old',target:{kind:'new',create:{cwd:root}}},
    {id:'away',target:{kind:'new_once',create:{cwd:other}}},
    {id:'implicit',target:{kind:'new',create:{}}});
  const query = id=>api('automation',{sessionId:'root',id});
  const list=await query();
  assert.deepEqual(list.items.map(item=>item.id),['live','here']);
  assert.equal(list.items[1].scheduledAt,null);
  assert.doesNotMatch(JSON.stringify(list),/private/);
  assert.equal((await query('remote')).ok,false);
  assert.equal((await query('missing')).ok,false);
  assert.equal(reads,0);
  const page=await query('live');
  assert.deepEqual(page.records,[{targetSessionId:'root',deliveredAt:'2026-11-01T00:00:00Z'}]);
  assert.equal(reads,1);
});

test('handoffs include only local routing metadata, distinguishing notices without writing to Hive', async t => {
  const {api,lead,root}=fixture(t);
  const relay = {id:'one',source:{kind:'agent-message',senderSessionId:'child'},content:[{type:'text',text:'private body'}]};
  const notice = {id:'two',source:{kind:'subagent-settled',senderSessionId:'child',summary:'private outcome'}};
  const elsewhere = {id:'three',source:{kind:'agent-message',senderSessionId:'other'}};
  lead.events.push({type:'agent/inbox/spliced',time:1,data:{inserted:[relay,elsewhere]}},
    {type:'user/message',time:2,data:relay},{type:'user/message',time:3,data:notice});
  const state=await api('state?sessionId=root');
  assert.deepEqual(state.handoffs,[{id:'one',from:'child',to:'root',kind:'agent-message',ts:1},{id:'two',from:'child',to:'root',kind:'subagent-settled',ts:3}]);
  assert.deepEqual(state.messages,[]);
  assert.doesNotMatch(JSON.stringify(state),/private body|private outcome|three/);
  assert.equal(fs.existsSync(path.join(root,'.office-hive')),false);
});

test('current workspace, identity, assistant text and real steering only', async t => {
  const { child, agents, request, api, root } = fixture(t);
  child.events.push({ type: 'assistant/message', data: { usage: { totalTokens: 12 }, message: { content: [
    { type: 'reasoning', text: 'private' }, { type: 'text', text: 'Review ready' },
  ] } } });
  const body = { sessionId:'root', agentId: 'child', text: ' hello ' };
  assert.equal((await request('send', body, '')).status, 403);
  assert.equal((await api('send', { ...body, sessionId: 'other' })).ok, false);
  assert.equal((await api('send', { ...body, text: ' ' })).ok, false);
  const sent = await api('send', body);
  assert.equal(sent.ok, true);
  const message = child.events[1].data.inserted[0];
  assert.equal(message.role, 'user');
  assert.equal(message.source.kind, 'user');
  assert.deepEqual(message.content, [{ type: 'text', text: 'hello' }]);
  const state = await api('state?sessionId=root');
  assert.equal(state.sessionId, 'root');
  assert.deepEqual(state.agents.map(a => a.id), ['root', 'child']);
  assert.partialDeepStrictEqual(state.agents[1], { id: 'child', name: 'review', title: 'Example', role: 'subagent', parentId: 'root', status: 'running', cwd: root, model: 'example', tokens: 12, reply: 'Review ready' });
  assert.equal((await api('hive',{sessionId:'root',action:'list'})).messages[0].id,sent.message.id);
  assert.deepEqual(state.messages, [{ ...sent.message, ts: 1 }]);
  child.steer = () => { throw Error('disposed'); };
  assert.equal((await api('send', body)).ok, false);
  agents.clear();
  assert.equal((await api('send', body)).ok, false);
  assert.equal((await api('state')).sessionId, null);
});

test('coordinated dispatch is lead-only; reports stay bounded, deduplicated and assigned', async t=>{
  const {api,tools,lead,child}=fixture(t);
  const post = body=>api('task',{sessionId:'root',...body});
  const {task}=await post({title:'Check build',owner:'lead',ownerId:'root'});
  const request={...task,action:'dispatch',coordinate:true};
  assert.equal((await post({...request,sessionId:'child'})).ok,false);
  assert.equal((await post({...request,ownerId:'child'})).ok,false);
  assert.equal(lead.events.length,0);
  assert.equal((await post(request)).ok,true);
  assert.match(lead.events[0].data.inserted[0].content[0].text,/Coordinate this task as lead/);
  assert.equal((await post(request)).ok,false);
  assert.equal(lead.events.length,1);
  const report = (agent,text)=>tools.get('office_task').execute({id:task.id,status:'blocked',report:text},{agent});
  assert.match(await report(child,'wrong agent'),/not assigned/);
  assert.match(await report(lead,'a'.repeat(1001)),/Invalid/);
  for(let i=0;i<2;i++) assert.match(await report(lead,'Waiting for review'),/: blocked/);
  const saved=(await api('state?sessionId=root')).tasks[0];
  assert.equal(saved.history.filter(e=>e.action==='reported').length,1);
  assert.equal(saved.history.at(-1).report,'Waiting for review');
  await post({id:task.id,ownerId:'child',owner:'review'});
  await post({id:task.id,ownerId:'root',owner:'lead'});
  assert.match(await report(lead,'stale'),/not assigned/);
});

test('dispatch once, accept progress only from the assigned agent and show threshold alerts', async t => {
  const {api,tools,child,lead} = fixture(t);
  const post = (route,body)=>api(route,{sessionId:'root',...body});
  const {task} = await post('task',{title:'Review',ownerId:'child',owner:'review'});
  const dispatch = {action:'dispatch',id:task.id,ownerId:'child',revision:task.revision,title:task.title,description:task.description};
  assert.equal((await post('task',{...dispatch,description:'unreviewed'})).ok,false);
  assert.equal(child.events.length,0);
  assert.equal((await post('task',dispatch)).task.status,'doing');
  assert.equal((await post('task',dispatch)).ok,false);
  assert.equal(child.events.length,1);
  const update = agent => tools.get('office_task').execute({id:task.id,status:'done'},{agent});
  assert.match(await update(lead),/not assigned/);
  assert.match(await update(child),/: done/);
  assert.equal((await post('limits',{action:'set',agentId:'other',tokensPerTurn:10})).ok,false);
  assert.equal((await post('limits',{action:'set',agentId:'child',tokensPerTurn:10})).ok,true);
  child.events.push({type:'assistant/message',data:{usage:{totalTokens:11},message:{content:[]}}});
  const state = await api('state?sessionId=root');
  assert.deepEqual(state.alerts,['child']);
  assert.equal(state.tasks[0].status,'done');
});

test('task and memory routes bind only to a live local Session', async t => {
  const { api, root, other, lead } = fixture(t);
  const body = { sessionId: 'root', title: ' Check ', cwd: other };
  const { task } = await api('task', body);
  assert.equal(task.title, 'Check');
  assert.equal((await api('task', { ...body, id: task.id, status: 'done' })).task.status, 'done');
  assert.equal((await api('task', { ...body, status: 'unknown' })).ok, false);
  assert.equal((await api('task', { ...body, sessionId: 'missing' })).ok, false);
  assert.deepEqual((await api('state?sessionId=other')).tasks, []);
  assert.equal((await api('state?sessionId=root')).tasks.length, 1);
  assert.equal((await api('task/delete', { ...body, id: task.id })).ok, true);
  assert.equal((await api('task', { ...body, id: task.id })).ok, false);
  assert.deepEqual(await api('memory', { ...body, action: 'list' }), { ok: true, notes: [] });
  assert.equal(fs.existsSync(path.join(other, '.office-hive')), false);
  const file = path.join(root, '.office-hive', 'tasks.json');
  fs.writeFileSync(`${file}.tmp`, 'busy');
  assert.equal((await api('task', body)).ok, false);
  assert.equal(fs.readFileSync(`${file}.tmp`, 'utf8'), 'busy');
  fs.unlinkSync(`${file}.tmp`);
  fs.writeFileSync(file, '{');
  assert.equal((await api('task', body)).ok, false);
  assert.equal(fs.readFileSync(file, 'utf8'), '{');
  lead.session.host = { id: 'remote' };
  assert.equal((await api('task', body)).ok, false);
});

test('a workspace junction cannot redirect writes', async t => {
  const { api, root, other } = fixture(t);
  fs.symlinkSync(other, path.join(root, '.office-hive'), 'junction');
  assert.equal((await api('task', { sessionId: 'root', title: 'Test' })).ok, false);
  assert.deepEqual(fs.readdirSync(other), []);
});

test('optional map and atlases resolve locally or select the original floor', async t => {
  const { request, api } = fixture(t);
  const files = ['maps/office.tmj','tilesets/a5-office-floors-walls.png','tilesets/office-tileset.png'];
  const available = files.every(file=>fs.existsSync(new URL('./assets/'+file,import.meta.url)));
  assert.equal((await api('state')).hasMap,available);
  if (!available) {
    for (const file of files) if (!fs.existsSync(new URL('./assets/'+file,import.meta.url))) {
      assert.equal((await request('assets/'+path.basename(file))).status,404);
    }
    return;
  }
  assert.ok((await api('assets/office.tmj')).layers.length);
  for (const file of ['a5-office-floors-walls.png', 'office-tileset.png']) {
    const res = await request('assets/' + file);
    assert.equal(res.headers.get('content-type'), 'image/png');
    assert.equal(Buffer.from(await res.arrayBuffer()).toString('hex', 0, 4), '89504e47');
  }
  assert.equal((await request('assets/interiors.png')).status, (await api('state')).hasInteriors ? 200 : 404);
});
