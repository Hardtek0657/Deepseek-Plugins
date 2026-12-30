import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { roster, rosterInternals } from './roster.js';

async function fixture(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-roster-'));
  try { await run(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('saved team uses only the current parent catalog and does not activate agents', () => fixture(async dir => {
  const service = {listDescendants:async id=>{
    assert.equal(id,'lead');
    return [
      {kind:'child',id:'a',mode:'continuable',parentId:'lead',path:'review',label:'Review',prompt:'private'},
      {kind:'child',id:'b',mode:'one-shot',parentId:'a',path:'review/qa',label:'QA'},
      {kind:'diagnostic',id:'bad',reason:'corrupt'},
    ];
  }};
  const result = await roster({get:key=>key==='subagents'?service:undefined},{id:'lead'},dir,{action:'team',sessionId:'other'});
  assert.deepEqual(result,{ok:true,unavailable:1,team:[
    {id:'a',parentId:'lead',mode:'continuable',name:'review',label:'Review'},
    {id:'b',parentId:'a',mode:'one-shot',name:'review/qa',label:'QA'},
  ]});
  assert.deepEqual(fs.readdirSync(dir),[]);
}));

test('saves and reads role, name, and brief templates', () => fixture(dir => {
  const saved = rosterInternals.writeTemplates(dir, [{ id: 'one', role: 'Research', name: 'researcher', brief: 'Find sources.' }]);
  assert.equal(saved.ok, true);
  assert.deepEqual(rosterInternals.readTemplates(dir), saved.templates);
}));

test('rejects malformed and unsafe template files', () => fixture(dir => {
  fs.writeFileSync(path.join(dir, 'roster.json'), JSON.stringify([{ id: 'one', role: 'Research', name: 'Bad Name', brief: 'Do work' }]));
  assert.throws(() => rosterInternals.readTemplates(dir), /Invalid roster file/);
}));

test('list returns only configured authorized routes', async () => fixture(async dir => {
  const ctx = { get: name => name === 'subagentModelSelection' ? { allowedRoutes: () => [{ provider: 'deepseek', model: 'reasoner' }] } : undefined };
  assert.deepEqual(await roster(ctx, {}, dir, { action: 'list' }), { ok: true, templates: [], routes: [{ provider: 'deepseek', model: 'reasoner' }] });
}));

test('hire refuses an unauthorized model route without starting a child', async () => fixture(async dir => {
  rosterInternals.writeTemplates(dir, [{ id: 'one', role: 'Research', name: 'researcher', brief: 'Find sources.' }]);
  let started = false;
  const service = { getProvider: () => ({}), startActivation: async () => { started = true; } };
  const ctx = { get: name => name === 'subagents' ? service : name === 'subagentModelSelection' ? { allowedRoutes: () => [{ provider: 'deepseek', model: 'reasoner' }] } : undefined };
  const result = await roster(ctx, { id: 'parent' }, dir, { ...rosterInternals.readTemplates(dir)[0], action: 'hire', templateId: 'one', route: { provider: 'other', model: 'nope' } });
  assert.equal(result.ok, false);
  assert.equal(started, false);
}));

test('hire passes the authorized route, depth limit and user brief to Harness', () => fixture(async dir => {
  const route = {provider:'9router',model:'cx/gpt-6-luna'};
  const parent = {id:'lead'};
  let request;
  const services = {subagentModelSelection:{allowedRoutes:()=>[route]},subagents:{
    getProvider:()=>({}), resolveMaxDepth:()=>2,
    startActivation:async spec=>{request=spec;return {childId:'child',name:spec.name};},
  }};
  const ctx = {get:key=>services[key]};
  const saved = await roster(ctx,parent,dir,{action:'save',role:'Review',name:'review',brief:'Check tests.'});
  const requestBody = {...saved.templates[0],action:'hire',templateId:saved.templates[0].id,route};
  assert.equal((await roster(ctx,parent,dir,{...requestBody,brief:'changed'})).ok,false);
  assert.equal(request,undefined);
  const result = await roster(ctx,parent,dir,requestBody);
  assert.equal(result.activation.childId,'child');
  assert.equal(request.parent,parent);
  assert.equal(request.maxDepth,2);
  assert.equal(request.agentOptions.model,route.model);
  assert.equal(request.prompt[0].text,'Check tests.');
}));

test('model preflight checks the live workspace, parent and current allowlist without starting work', () => fixture(async dir=>{
  const parent={id:'lead',session:{cwd:dir}};
  const child={id:'review',session:{cwd:dir,header:{origin:'subagent',parentSession:'lead'}}};
  const route={provider:'9router',model:'cx/gpt-6-luna'};
  const ctx={agents:{get:id=>id===child.id?child:null},workingDirectory:{host:s=>s.host,get:s=>s.cwd},
    get:key=>key==='subagentModelSelection'?{allowedRoutes:()=>[route]}:null};
  const request = (choice=route)=>roster(ctx,parent,dir,{action:'model',agentId:'review',route:choice});
  assert.deepEqual(await request({...route,extra:'drop'}),{ok:true,selection:{childSessionId:'review',...route}});
  assert.equal((await request({...route,provider:'other'})).ok,false);
  child.session.host='remote'; assert.equal((await request()).ok,false);
  child.session.host=null; child.session.cwd='another'; assert.equal((await request()).ok,false);
  child.session.cwd=dir; child.session.header.parentSession='other'; assert.equal((await request()).ok,false);
  assert.deepEqual(fs.readdirSync(dir),[]);
}));

test('stop refuses non-child sessions before interrupting', async () => fixture(async dir => {
  let interrupted = false;
  const child = { id: 'unrelated', session: { header: { origin: 'subagent', parentSession: 'other' } } };
  const ctx = { agents: { get: () => child }, get: () => ({ interrupt: () => { interrupted = true; } }) };
  const result = await roster(ctx, { id: 'parent' }, dir, { action: 'stop', agentId: 'unrelated' });
  assert.equal(result.ok, false);
  assert.equal(interrupted, false);
}));

 test('stop uses the exact live ancestor for an owned child', async () => fixture(async dir => {
  const parent = { id: 'parent' };
  const child = { id: 'child', session: { header: { origin: 'subagent', parentSession: 'parent' } } };
  let receipt;
  const ctx = { agents: { get: () => child }, get: () => ({ interrupt: (...args) => { receipt = args; } }) };
  assert.equal((await roster(ctx, parent, dir, { action: 'stop', agentId: 'child' })).ok, true);
  assert.deepEqual(receipt, ['child', { kind: 'ancestor', agent: parent }]);
}));
