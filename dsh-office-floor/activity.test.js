import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from './activity.js';

test('summarize exposes bounded safe activity and usage totals', async () => {
  const events = [
    { type: 'assistant/message', time: 1, data: { message: { content: [{ type: 'text', text: 'Answer' }, { type: 'image', data: 'secret' }] }, usage: { inputTokens: 2, outputTokens: 3, totalTokens: 5 } } },
    { type: 'tool/call', time: 2, data: { callId: 'c', name: 'lookup', arguments: { secret: 'never' } } },
    { type: 'tool/result', time: 3, data: { message: { toolCallId: 'c', isError: false, content: 'hidden payload' } } },
    { type: 'approval/asked', time: 4, data: { id: 'a', toolName: 'shell', payload: 'secret' } },
    { type: 'request/context', time: 5, data: { contextWindow: 8192, model: 'model-a', prompt: 'hidden' } },
  ];
  const session = { header: { origin: 'main' }, inheritedEventCount: 0, seq: events.length,
    readEvents(from, to) { assert.equal(to, events.length); return events.slice(from, to); } };
  const agent = { session, id: 'agent-12345678', status: 'running', model: { current: () => ({ model: 'model-a' }) } };
  const result = await summarize({ get: () => null }, agent, 'C:/workspace', []);
  assert.equal(result.reply, 'Answer');
  assert.deepEqual(result.usage, { inputTokens: 2, outputTokens: 3, totalTokens: 5, window: 128 });
  assert.deepEqual(result.timeline, [{ type: 'tool', tool: 'lookup', ok: true, ts: 3 }]);
  assert.deepEqual(result.approvals.map(item => item.tool), ['shell']);
  assert.equal(result.context.contextWindow, 8192);
  assert.doesNotMatch(JSON.stringify(result), /secret|hidden payload/);
});

test('direct and spliced user messages appear once and context shows reported input only', async () => {
  const user = {id:'a',role:'user',source:{kind:'user',rpcId:'office-floor:a'},content:[{type:'text',text:'hello'}]};
  const events = [
    {type:'user/message',data:user,time:1},
    {type:'agent/inbox/spliced',data:{inserted:[user,{...user,id:'b',source:{kind:'internal'}}]},time:2},
    {type:'request/context',data:{contextWindow:8192}},
    {type:'assistant/message',data:{usage:{inputTokens:1200,outputTokens:10}}},
  ];
  const messages=[];
  const result = await summarize({get:()=>null},{session:{header:{},seq:4,readEvents:()=>events},id:'lead',model:{current:()=>null}},'cwd',messages);
  assert.deepEqual(result.turns,[{role:'user',text:'hello',ts:1}]);
  assert.equal(messages.length,1);
  assert.equal(result.context.inputTokens,1200);
  assert.equal(result.tokens,1210);
});

test('summarize clamps read range to inherited and current sequence bounds', async () => {
  const session = { header: { origin: 'main' }, inheritedEventCount: 10, seq: 10,
    readEvents(from, to) { assert.equal(from, 10); assert.equal(to, 10); return []; } };
  const result = await summarize({ get: () => null }, { session, id: 'x', status: 'idle', model: { current: () => null } }, 'cwd', []);
  assert.equal(result.tokens, null);
});
