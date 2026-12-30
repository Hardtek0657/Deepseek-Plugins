import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createFallbackScene, createOfficeScene, drawPortrait} from './scene.js';

const mapFile = new URL('./assets/maps/office.tmj', import.meta.url);
const tmj = existsSync(mapFile) ? JSON.parse(readFileSync(mapFile)) : null;
const mapTest = tmj ? test : test.skip;
const desks = tmj?.layers.find(l => l.name === 'spawn-points').objects.slice(0, 17) ?? [];
const agents = desks.map(({name}) => ({id: name, status: 'idle'}));
const a5 = {width: 256}, office = {width: 256}, interiors = {width: 256};
const noop = () => {};
function setup(atlas, create = () => createOfficeScene(tmj, a5, office, atlas)) {
  const tiles = [], flips = [], frames = [];
  const ctx = {
    save: noop, restore: noop, translate: noop, scale: noop, clearRect: noop,
    fillRect(...args) { assert.ok(args.every(Number.isFinite)); assert.equal(typeof this.fillStyle,'string'); }, fillText: noop, measureText: () => ({width: 80}),
    drawImage: (...args) => frames.push(args),
  };
  const cache = {...ctx, drawImage: (...args) => tiles.push(args), transform: (...args) => flips.push(args)};
  globalThis.document = {createElement: () => ({getContext: () => cache})};
  try {
    const draw = create();
    return {draw: (...args) => draw(ctx, ...args), tiles, flips, frames};
  } finally {
    delete globalThis.document;
  }
}

test('procedural scene uses no atlas and fits 17 agents into a whole-pixel frame', () => {
  const {draw, tiles, frames} = setup(undefined, createFallbackScene);
  const roster = Array.from({length: 17}, (_, id) => ({id, status: id ? 'idle' : 'running'}));
  assert.deepEqual(draw(0, 240, 0, roster), []);
  const home = draw(320, 240, 0, roster, 0, false);
  assert.equal(home.length, 17);
  assert.equal(home[0].x + home[0].w / 2, 56 * (320 / 544));
  assert.equal(home[0].y + home[0].h / 2, 16.5 + 99 * (207 / 352));
  const moving = draw(320, 240, 4000, roster, 0, false);
  assert.deepEqual(moving[0], home[0]);
  assert.notDeepEqual(moving.find(b => b.id === 1), home[1]);
  assert.deepEqual(draw(320, 240, 4500, roster, 0, true), home);
  assert.equal(tiles.length, 0);
  assert.equal(frames.length, 3);
  assert.ok(frames.every(([image]) => image === frames[0][0]));
});

mapTest('cache draws the four visible layers, not collision, and honors diagonal flips', () => {
  const {draw, tiles, flips, frames} = setup(interiors);
  assert.equal(tiles.length, 576 + 267 + 156 + 148);
  assert.equal(tiles.filter(([image]) => image === interiors).length, 21);
  assert.equal(flips.length, 13);
  assert.deepEqual(draw(544, 352, 0, []), []);
  draw(544, 352, 100, [{id: 'lead'}, {id: 'worker', status: 'running'}], 'worker');
  assert.equal(frames[0][0], frames[1][0]);
  assert.deepEqual(frames[2], [office, 224, 352, 32, 32, 32, 176, 32, 32]);
  assert.equal(tiles.length, 1147);
});

mapTest('two-atlas fallback fills missing rug, keeps all desks and scales CSS hit targets', () => {
  const {draw, tiles} = setup();
  assert.equal(tiles.length, 1147 - 17);
  assert.ok(tiles.every(([image]) => image === a5 || image === office));
  const boxes = draw(1200, 704, 0, agents, null, true);
  assert.equal(boxes.length, 17);
  for (const {name, x, y} of desks) {
    const box = boxes.find(b => b.id === name);
    assert.equal(box.x + box.w / 2, 56 + (x + 8) * 2);
    assert.equal(box.y + box.h / 2, (y + 3) * 2);
  }
  assert.deepEqual(draw(1200, 704, 8000, agents, null, true), boxes);
  assert.ok(draw(320, 240, 8000, agents, null, true).every(b => b.w >= 24 && b.h >= 24));
});

mapTest('idle trips stay on walkable cells and agents return to their desks', () => {
  const {draw} = setup();
  const blocked = tmj.layers.find(l => l.name === 'collision').data;
  const home = draw(544, 352, 0, agents);
  const moved = new Set();
  for (let t = 100; t <= 23000; t += 100) {
    const frame = draw(544, 352, t, agents);
    for (const box of frame) {
      assert.ok(frame.every(other => other === box || Math.abs(other.x - box.x) >= 16 || Math.abs(other.y - box.y) >= 25));
      const col = Math.floor((box.x + box.w / 2) / 16);
      const row = Math.floor((box.y + box.h / 2 + 5) / 16);
      assert.equal(blocked[row * tmj.width + col], 0);
      const start = home.find(b => b.id === box.id);
      if (box.x !== start.x || box.y !== start.y) moved.add(box.id);
    }
  }
  assert.equal(moved.size, agents.length);
  assert.deepEqual(draw(544, 352, 24000, agents), home);
  assert.deepEqual(draw(544, 352, 28000, agents.map(a => ({...a, status: 'waiting'}))), home);
});

test('portrait export paints a complete agent portrait at the requested size', () => {
  const paints = [];
  const ctx = {save: noop, restore: noop, scale: (...args) => paints.push(['scale', ...args]), fillRect: (...args) => paints.push(['rect', ...args])};
  drawPortrait(ctx, {id: 'portrait-agent', role: 'lead'}, 48);
  assert.deepEqual(paints[0], ['scale', 2, 2]);
  assert.ok(paints.length > 10);
});

test('scene accepts optional message and task data and keeps reduced-motion frames fixed', () => {
  const {draw} = setup(undefined, createFallbackScene);
  const roster = [{id: 'sender', status: 'running', tool: 'search'}, {id: 'receiver', status: 'idle', parentId: 'sender'}];
  const base = draw(544, 352, 0, roster, null, true, {messages: [], tasks: []});
  const changed = draw(544, 352, 500, roster, null, true, {
    messages: [{id: 'm1', from: 'sender', to: 'receiver', ts: 10}],
    tasks: [{id: 't1', ownerId: 'sender', status: 'done'}],
  });
  assert.deepEqual(changed, base);
});
