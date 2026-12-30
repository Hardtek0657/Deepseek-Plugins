import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { installLimits } from './limits.js';

test('limits save, list and disable an alert for only the live agent', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-limits-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const agent = { id: 'agent-a', session: {} };
  const other = { id: 'agent-b', session: {} };
  const live = new Map([[agent.id, agent], [other.id, other]]);
  const ctx = { agents: { get: id => live.get(id) }, workingDirectory: { host: () => false, get: () => dir } };
  const limits = installLimits(ctx);

  assert.deepEqual(limits(agent, dir, { action: 'list' }), { ok: true, limit: null });
  assert.deepEqual(limits(agent, dir, { action: 'set', tokensPerTurn: 12000 }), {
    ok: true, limit: { enabled: true, tokensPerTurn: 12000 },
  });
  assert.deepEqual(limits(agent, dir, { action: 'list' }), {
    ok: true, limit: { enabled: true, tokensPerTurn: 12000 },
  });
  assert.deepEqual(limits(other, dir, { action: 'list' }), { ok: true, limit: null });
  assert.deepEqual(limits(agent, dir, { action: 'disable' }), { ok: true, limit: null });
  assert.deepEqual(limits(agent, dir, { action: 'list' }), { ok: true, limit: null });
});

test('limits rejects invalid requests, non-live agents and non-local directories', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-limits-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const agent = { id: 'agent-a', session: {} };
  const ctx = { agents: { get: id => id === agent.id ? agent : undefined }, workingDirectory: { host: () => false, get: () => dir } };
  const limits = installLimits(ctx);

  assert.equal(limits(agent, dir, { action: 'set', tokensPerTurn: 0 }).ok, false);
  assert.equal(limits(agent, dir, { action: 'set', tokensPerTurn: 1.2 }).ok, false);
  assert.equal(limits(agent, dir, { action: 'unknown' }).ok, false);
  assert.equal(limits({ id: agent.id }, dir, { action: 'list' }).ok, false);
  assert.equal(limits(agent, 'relative/path', { action: 'list' }).ok, false);
});

test('limits rejects malformed existing data without overwriting it', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-limits-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir,'.office-hive'));
  const file = path.join(dir, '.office-hive', 'limits.json');
  fs.writeFileSync(file, '{"agent-a":{"enabled":true,"tokensPerTurn":0}}');
  const agent = { id: 'agent-a', session: {} };
  const ctx = { agents: { get: () => agent }, workingDirectory: { host: () => false, get: () => dir } };
  const limits = installLimits(ctx);
  assert.equal(limits(agent, dir, { action: 'list' }).ok, false);
  assert.equal(fs.readFileSync(file, 'utf8'), '{"agent-a":{"enabled":true,"tokensPerTurn":0}}');
});
