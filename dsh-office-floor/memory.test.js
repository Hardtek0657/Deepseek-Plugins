import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { memory } from './memory.js';

const list = { action: 'list' };
const save = { action: 'save', title: ' Plan ', text: 'one\n二 ' };

function fixture(t) {
  const root = fs.mkdtempSync(path.join(import.meta.dirname, '.memory-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return path.join(root, '.office-hive');
}

test('lists without writing, creates and edits newest first, rejects stale saves', t => {
  const dir = fixture(t);
  assert.deepEqual(memory(dir, list), { ok: true, notes: [] });
  assert.equal(fs.existsSync(dir), false);
  const [first] = memory(dir, save).notes;
  assert.deepEqual(first, { id: first.id, title: 'Plan', text: save.text, revision: 1 });
  const [second] = memory(dir, save).notes;
  assert.notEqual(second.id, first.id);
  const edit = { ...save, ...first, text: '' };
  const expected = { ok: true, notes: [{ ...first, text: '', revision: 2 }, second] };
  assert.deepEqual(memory(dir, edit), expected);
  for (const bad of [edit, { ...edit, revision: undefined }, { ...edit, id: '../other' },
    { ...save, title: ' ' }, { ...save, text: 'x'.repeat(32769) }, null]) {
    assert.equal(memory(dir, bad).ok, false);
  }
  assert.deepEqual(memory(dir, list), expected);
  assert.deepEqual(fs.readdirSync(dir), ['memory.json']);
});

test('does not overwrite damaged notes or another writer’s temporary file', t => {
  const dir = fixture(t);
  fs.mkdirSync(dir);
  const file = path.join(dir, 'memory.json');
  for (const data of ['[', '[{}]', 'x'.repeat(2097153)]) {
    fs.writeFileSync(file, data);
    assert.equal(memory(dir, save).ok, false);
    assert.equal(fs.readFileSync(file, 'utf8'), data);
  }
  fs.writeFileSync(file, '[]');
  fs.writeFileSync(`${file}.tmp`, 'busy');
  assert.equal(memory(dir, save).ok, false);
  assert.equal(fs.readFileSync(`${file}.tmp`, 'utf8'), 'busy');
  assert.deepEqual(memory(dir, list), { ok: true, notes: [] });
});

test('refuses linked directories and hard-linked stores', t => {
  const dir = fixture(t);
  const other = path.join(path.dirname(dir), 'elsewhere');
  fs.mkdirSync(other);
  fs.symlinkSync(other, dir, 'junction');
  assert.equal(memory(dir, save).ok, false);
  assert.deepEqual(fs.readdirSync(other), []);
  const source = path.join(other, 'original');
  fs.writeFileSync(source, '[]');
  fs.linkSync(source, path.join(other, 'memory.json'));
  assert.equal(memory(other, list).ok, false);
  assert.equal(memory(other, save).ok, false);
});
