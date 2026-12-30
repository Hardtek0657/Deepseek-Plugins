import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { readTasks, runTask } from './tasks.js';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(import.meta.dirname, '.tasks-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return path.join(root, '.office-hive');
}

test('creates, edits, reassigns and deletes revisioned tasks', t => {
  const dir = fixture(t);
  const created = runTask(dir, { title: ' Plan ', description: 'steps', owner: 'Ada', ownerId: 'agent-a' });
  return created.then(async result => {
    assert.equal(result.ok, true);
    const task = result.task;
    assert.match(task.id, /^task-/);
    assert.equal(task.title, 'Plan');
    assert.equal(task.revision, 1);
    const edited = await runTask(dir, { id: task.id, revision: 1, owner: 'Lin', ownerId: 'agent-b', status: 'doing' });
    assert.equal(edited.task.ownerId, 'agent-b');
    assert.deepEqual(edited.task.history.at(-1).changes, ['owner', 'ownerId', 'status']);
    assert.equal((await runTask(dir, { id: task.id, revision: 1, title: 'stale' })).ok, false);
    assert.deepEqual(readTasks(dir), [edited.task]);
    assert.equal((await runTask(dir, { action: 'delete', id: task.id, revision: edited.task.revision })).ok, true);
    assert.deepEqual(readTasks(dir), []);
  });
});

test('reserves dispatch before send and never automatically double-dispatches', async t => {
  const dir = fixture(t);
  const { task } = await runTask(dir, { title: 'Review', owner: 'Ada', ownerId: 'agent-a' });
  let release;
  const pending = runTask(dir, { ...task, action: 'dispatch' }, () => new Promise(resolve => { release = resolve; }));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(readTasks(dir)[0].history.at(-1).action, 'sending');
  assert.equal((await runTask(dir, { ...task, action: 'dispatch' }, async () => ({ ok: true }))).ok, false);
  release({ ok: true });
  const result = await pending;
  assert.equal(result.ok, true);
  assert.equal(result.task.status, 'doing');
  assert.deepEqual(result.task.history.slice(-2).map(entry => entry.action), ['sending', 'sent']);
  assert.equal((await runTask(dir, { ...result.task, action: 'dispatch' }, async () => ({ ok: true }))).ok, false);
});

test('records refused, ambiguous and stale dispatch outcomes safely', async t => {
  const dir = fixture(t);
  const { task } = await runTask(dir, { title: 'Check', owner: 'Ada', ownerId: 'agent-a' });
  const refused = await runTask(dir, { ...task, action: 'dispatch' }, async () => ({ ok: false, error: 'no' }));
  assert.equal(refused.ok, false);
  assert.equal(readTasks(dir)[0].history.at(-1).action, 'refused');
  const uncertain = await runTask(dir, { ...readTasks(dir)[0], action: 'dispatch' }, async () => { throw Error('lost ack'); });
  assert.equal(uncertain.ok, false);
  assert.equal(readTasks(dir)[0].history.at(-1).action, 'uncertain');
  assert.equal((await runTask(dir, { ...readTasks(dir)[0], action: 'dispatch' }, async () => ({ ok: true }))).ok, false);
});

test('rejects invalid and damaged task stores without overwriting them', async t => {
  const dir = fixture(t);
  for (const body of [null, [], { title: ' ' }, { title: 'x', status: 'unknown' }, { action: 'unknown' }]) assert.equal((await runTask(dir, body)).ok, false);
  const file = path.join(dir, 'tasks.json');
  fs.writeFileSync(file, '[null]');
  assert.equal((await runTask(dir, { title: 'safe' })).ok, false);
  assert.equal(fs.readFileSync(file, 'utf8'), '[null]');
  assert.throws(() => readTasks(dir));
});
