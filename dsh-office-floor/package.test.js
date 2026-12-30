import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { Script } from 'node:vm';

test('runtime file list loads independently of the checkout and selects original artwork', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office floor runtime '));
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  const source = import.meta.dirname;
  const manifest = JSON.parse(fs.readFileSync(path.join(source,'package.json'),'utf8'));
  for (const file of fs.globSync(['package.json',...manifest.files],{cwd:source})) {
    assert.ok(!/^assets[\\/]/.test(file));
    fs.cpSync(path.join(source,file),path.join(dir,file));
  }
  const read = file => fs.readFileSync(path.join(dir,file),'utf8');
  assert.ok(read(manifest.dsh.bundle.patch).includes(manifest.name));
  assert.match(read(manifest.exports['./icon']), /<svg\b/);
  for (const lang of ['en','zh']) assert.ok(JSON.parse(read(`locale/${lang}.json`)).meta.title);
  const host = await import(pathToFileURL(path.join(dir,manifest.exports['.'])).href);
  const state = await host.getFloorState({agents:{list:()=>[]}});
  assert.equal(state.hasMap,false);
  assert.equal(state.hasInteriors,false);
  const modules = [];
  new Script(read(manifest.exports['./client'])).runInNewContext({window:{__ModuleLoader__:{load:entry=>modules.push(entry)}}},{timeout:1000});
  assert.deepEqual(modules.map(entry=>entry.id),[manifest.name]);
  assert.equal(typeof modules[0].factory,'function');
});
