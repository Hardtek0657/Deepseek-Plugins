import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { hive, recordMessage } from './hive.js';

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-hive-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('broadcasts persist once per accepted agent and retain one thread', async t => {
  const dir = fixture(t), delivered = [];
  const result = await hive(dir, { action: 'send', recipients: ['a', 'b'], text: ' Status ' }, async (agentId, text) => {
    delivered.push([agentId, text]); return { ok: true, message: { id: `m-${agentId}`, ts: 7 } };
  });
  assert.equal(result.ok, true);
  assert.deepEqual(delivered, [['a', 'Status'], ['b', 'Status']]);
  assert.equal(result.messages.length, 2);
  assert.equal(result.messages[0].threadId, result.messages[1].threadId);
  assert.deepEqual((await hive(dir, { action: 'list' })).messages, result.messages);
  assert.deepEqual(recordMessage(dir, result.messages[0]), { ok: true });
  assert.equal((await hive(dir, { action: 'list' })).messages.length, 2);
});

test('replies stay on the original recipient thread and reject mismatches', async t => {
  const dir = fixture(t), send = async (agentId, text) => ({ ok: true, message: { id: 'reply-1', ts: 8 } });
  const original = { id: 'root-1', to: 'a', from: 'user', text: 'Hello', ts: 4 };
  assert.deepEqual(recordMessage(dir, original), { ok: true });
  const reply = await hive(dir, { action: 'send', recipients: ['a'], text: 'Again', replyTo: 'root-1' }, send);
  assert.equal(reply.messages[0].threadId, 'root-1');
  assert.equal(reply.messages[0].replyTo, 'root-1');
  assert.equal((await hive(dir, { action: 'send', recipients: ['b'], text: 'No', replyTo: 'root-1' }, send)).ok, false);
  assert.equal((await hive(dir, { action: 'send', recipients: ['a', 'b'], text: 'No', replyTo: 'root-1' }, send)).ok, false);
});

test('list and validation do not invoke send; partial failure is reported', async t => {
  const dir = fixture(t);
  let calls = 0;
  const send = async id => { calls++; return id === 'a' ? { ok: true, message: { id: 'accepted', ts: 10 } } : { ok: false }; };
  assert.deepEqual(await hive(dir, { action: 'list' }, send), { ok: true, messages: [] });
  assert.equal((await hive(dir, { action: 'send', recipients: ['a', 'a'], text: 'x' }, send)).ok, false);
  const result = await hive(dir, { action: 'send', recipients: ['a', 'b'], text: 'x' }, send);
  assert.equal(calls, 2);
  assert.deepEqual(result.failed, ['b']);
  assert.deepEqual((await hive(dir, { action: 'list' })).messages.map(m => m.id), ['accepted']);
});

test('only explicitly supplied office text is logged', async t => {
  const dir = fixture(t);
  assert.deepEqual(recordMessage(dir, { id: 'office', to: 'a', from: 'user', text: 'shared', ts: 1 }), { ok: true });
  const saved = fs.readFileSync(path.join(dir, 'hive.json'), 'utf8');
  assert.equal(saved.includes('private session'), false);
  assert.equal(saved.includes('reasoning'), false);
});

test('refuses an unsafe hive file without replacing it', async t => {
  const dir = fixture(t);
  fs.writeFileSync(path.join(dir, 'hive.json'), '{');
  assert.equal((await hive(dir, { action: 'list' })).ok, false);
  assert.equal(recordMessage(dir, { id: 'x', to: 'a', text: 'shared', ts: 1 }).ok, false);
  assert.equal(fs.readFileSync(path.join(dir, 'hive.json'), 'utf8'), '{');
});

// Run from this plugin directory: node --test hive.test.js
// The React component is wired by the owner into the existing Office tab.
