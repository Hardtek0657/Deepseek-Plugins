// Ported from HarnessMD/munder-difflin, scene/office/framing.ts (MIT).
function fitRect(w, h, aw, ah) {
  if (!(w > 0 && h > 0 && aw > 0 && ah > 0)) return {x: 0, y: 0, w: 0, h: 0};
  const k = Math.min(w / aw, h / ah);
  const fw = Math.floor(aw * k), fh = Math.floor(ah * k);
  return {x: (w - fw) / 2, y: (h - fh) / 2, w: fw, h: fh};
}

// Search once from each desk. A visitor must clear the full height of seated sprites.
function breakRoutes(desks, stops, cols, blocked, tile) {
  const cell = ({x,y}) => y / tile * cols + x / tile;
  const goals = new Set(stops.map(cell));
  return desks.map(desk => {
    const start = cell(desk), queue = [start], previous = new Map([[start, null]]);
    const occupied = new Set(desks.filter(d => d !== desk).flatMap(d => [cell(d)-cols,cell(d),cell(d)+cols]));
    for (const pos of queue) {
      if (goals.has(pos)) {
        const path = [];
        for (let p = pos; p !== null; p = previous.get(p)) path.push({x:p%cols*tile,y:Math.floor(p/cols)*tile});
        return path.reverse();
      }
      for (const next of [pos+cols,pos+1,pos-1,pos-cols]) {
        if (blocked[next] !== 0 || occupied.has(next) || previous.has(next) || Math.abs(next%cols-pos%cols)>1) continue;
        previous.set(next, pos);
        queue.push(next);
      }
    }
    return null;
  });
}

export function createFallbackScene() {
  const floor = document.createElement('canvas');
  floor.width = 544;
  floor.height = 352;
  const map = floor.getContext('2d');
  const rect = (color, x, y, w, h) => {
    map.fillStyle = color;
    map.fillRect(x, y, w, h);
  };
  const trim = '#423849', wood = '#ac7251', light = '#f6d5a2';
  rect(trim, 0, 0, 544, 352);
  rect('#ebd2ae', 5, 5, 534, 38);
  rect(wood, 5, 42, 534, 5);
  rect('#d1b38d', 5, 47, 534, 300);
  for (let y = 48; y < 346; y += 12) {
    for (let x = y % 24 ? -32 : 6; x < 538; x += 76) {
      rect((x + y) % 3 ? '#e7c9a3' : '#efd4af', Math.max(x, 6), y, Math.min(x + 75, 538) - Math.max(x, 6), 11);
    }
  }
  for (let x = 28; x < 530; x += 86) {
    rect(trim, x, 8, 54, 29);
    rect('#9acbd6', x + 2, 10, 50, 25);
    rect('#d7eeee', x + 2, 24, 50, 11);
    rect('#fff4da', x + 26, 9, 2, 26);
    rect('#fff4da', x - 2, 36, 58, 3);
  }
  for (const x of [14, 270, 512]) {
    for (const y of [54, 332]) {
      rect(wood, x, y - 4, 16, 13);
      rect(light, x - 2, y - 6, 20, 4);
      rect('#346059', x + 6, y - 23, 5, 18);
      rect('#477d62', x - 4, y - 18, 12, 10);
      rect('#67995e', x + 9, y - 21, 11, 11);
    }
  }
  rect(trim, 435, 66, 74, 47);
  for (const y of [69, 91]) {
    for (let x = 439; x < 503; x += 8) {
      const height = 12 + (x + y) % 7;
      rect(['#69908c', '#be6952', light][x % 3], x, y + 18 - height, 7, height);
      rect('#fff4da', x, y + 14, 7, 1);
    }
  }
  const routes = [];
  for (const y of [96, 192, 288]) {
    for (const x of [48, 128, 208, 304, 384, 464]) {
      if (y === 96 && x === 464) continue;
      rect('#885e4544', x - 21, y - 4, 62, 19);
      rect(trim, x - 23, y - 22, 62, 28);
      rect(wood, x - 21, y - 20, 58, 24);
      rect(light, x - 21, y - 20, 58, 19);
      rect(trim, x - 5, y - 34, 26, 18);
      rect('#52516b', x - 3, y - 32, 22, 14);
      rect(trim, x + 6, y - 16, 4, 5);
      rect(trim, x, y - 12, 16, 2);
      rect('#f8f0d5', x - 16, y - 13, 7, 7);
      rect('#754c3e', x - 15, y - 13, 5, 2);
      rect(trim, x - 3, y - 3, 22, 19);
      rect('#53777e', x - 1, y - 1, 18, 15);
      const side = x < 272 ? 16 : -16;
      routes.push([{x, y}, {x, y: y + 16}, {x: x + side, y: y + 16}, {x: x + side, y: y + 32}]);
    }
  }
  const desks = routes.map(r => r[0]);
  const blocked = Array.from({length:34*22}, (_,i) => {
    const x = i%34 * 16, y = Math.floor(i/34)*16;
    return +(x < 32 || x > 496 || y < 64 || y > 320 || (x >= 432 && y < 112) ||
      desks.some(d => Math.abs(d.x-x)<=32 && y>=d.y-32 && y<=d.y));
  });
  const breaks = breakRoutes(desks, [{x:464,y:112}], 34, blocked, 16);
  return animateOffice(floor, routes, breaks, 16, (ctx, {x, y}) => {
    ctx.fillStyle = '#77f2bb';
    ctx.fillRect(x, y - 29, 12, 2);
    ctx.fillRect(x, y - 25, 7, 2);
  });
}

export function createOfficeScene(tmj, a5Img, officeImg, interiorsImg) {
  const {width: cols, height: rows, tilewidth: tile} = tmj;
  const layer = name => tmj.layers.find(l => l.name === name);
  const blocked = layer('collision').data;
  const desks = layer('spawn-points').objects.filter(o => /^(desk-|pc-|warroom-seat$)/.test(o.name));
  const floor = document.createElement('canvas');
  floor.width = cols * tile;
  floor.height = rows * tile;
  const map = floor.getContext('2d');
  const [office, a5, interiors] = tmj.tilesets.map(ts => ts.firstgid);
  for (const l of tmj.layers) {
    if (!l.visible || l.type !== 'tilelayer' || l.name === 'collision') continue;
    l.data.forEach((raw, i) => {
      let gid = raw & 0x0fffffff;
      if (!gid) return;
      const col = i % cols, row = Math.floor(i / cols);
      if (gid >= interiors && !interiorsImg) {
        // Restore the surrounding checkerboard where the missing café rug replaces floor tiles.
        if (l.name !== 'floor') return;
        gid = l.data[i - 4];
      }
      const image = gid >= interiors ? interiorsImg : gid >= a5 ? a5Img : officeImg;
      const index = gid - (gid >= interiors ? interiors : gid >= a5 ? a5 : office);
      const across = image.width / tile;
      const x = col * tile, y = row * tile;
      const sx = raw & 0x80000000 ? -1 : 1, sy = raw & 0x40000000 ? -1 : 1;
      // Tiled swaps the axes before applying horizontal and vertical flips.
      if (raw & 0xe0000000) {
        map.save();
        map.translate(x + tile / 2, y + tile / 2);
        map.scale(sx, sy);
        if (raw & 0x20000000) map.transform(0, 1, 1, 0, 0, 0);
        map.translate(-x - tile / 2, -y - tile / 2);
      }
      map.drawImage(image, index % across * tile, Math.floor(index / across) * tile, tile, tile, x, y, tile, tile);
      if (raw & 0xe0000000) map.restore();
    });
  }

  // Short out-and-back breaks keep idle agents near their assigned desk.
  const routes = desks.map(({x, y, name}) => {
    const path = [{x, y}];
    const direction = x < floor.width / 2 ? 1 : -1;
    function step(dx, dy) {
      const next = {x: x + tile * dx, y: y + tile * dy};
      if (blocked[next.y / tile * cols + next.x / tile] !== 0) return false;
      path.push(next);
      ({x, y} = next);
      return true;
    }
    if (name !== 'desk-ceo') step(0, 1);
    step(direction, 0);
    if (name === 'desk-ceo') step(direction, 0);
    else step(0, 1);
    return path;
  });
  const furniture = layer('furniture-above').data;
  const stops = layer('spawn-points').objects.filter(o => o.name.startsWith('cafe-'));
  return animateOffice(floor, routes, breakRoutes(desks, stops, cols, blocked, tile), tile, (ctx, {x, y}) => {
    if (furniture[(y / tile - 2) * cols + x / tile] === 365) {
      ctx.drawImage(officeImg, 14 * tile, 22 * tile, 32, 32, x, y - 32, 32, 32);
    }
  });
}

const ink = '#252339';
const faces = ['#ffd1a2','#bb7953','#ebac7f','#92583f'];
const hair = ['#443348','#804428','#543d37','#d29256'];
const shirts = ['#428eac','#b95c52','#6d679e','#398579','#cf8b40'];
function identity(id) {
  let seed = 0;
  for (const c of String(id)) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  return seed;
}

function bust(pixel, seed, turn, lift, lead) {
  const skin = faces[(seed >>> 3)%faces.length];
  const cut = hair[seed%hair.length];
  const shirt = shirts[seed%shirts.length];
  const y = -lift;
  pixel(ink,-6,y-14,12,10);
  pixel(shirt,-5,y-13,10,8);
  pixel('#faf1db',-2+turn,y-13,4,2);
  pixel(lead ? '#ffda76' : '#faf1db',turn,y-11,lead ? 2 : 1,5);
  pixel('#fff8da',-4,y-9,2,2);
  pixel(ink,-7,y-23,14,10);
  pixel(ink,-5,y-25,10,13);
  pixel(skin,-5+turn,y-21,10,8);
  pixel(cut,-6,y-23,12,4);
  pixel(cut,-4,y-24,8,1);
  if (seed & 1) pixel(cut,-6,y-25,5,3);
  if (seed & 2) pixel(cut,3,y-24,3,4);
  pixel(cut,turn > 0 ? -6 : 4,y-20,2,seed%2 ? 7 : 4);
  pixel(cut,-3+turn,y-20,4,2);
  if (seed & 32) pixel(ink,-4+turn*2,y-17,9,1);
  for (const eye of [-3,2]) {
    const x = eye+turn*2;
    if (seed & 32) {
      pixel(ink,x-1,y-18,4,4);
      pixel('#c5f2f3',x,y-17,2,2);
    }
    pixel(ink,x,y-17,seed & 32 ? 1 : 2,2);
  }
  pixel('#733d40',turn,y-14,2,1);
  return skin;
}

export function drawPortrait(ctx, agent, size) {
  ctx.save();
  ctx.scale(size/24,size/24);
  ctx.fillStyle = '#e7d7b8';
  ctx.fillRect(0,0,24,24);
  bust((color,x,y,w,h) => {
    ctx.fillStyle = color;
    ctx.fillRect(12+x,28+y,w,h);
  }, identity(agent.id), 0, 0, agent.role === 'lead');
  ctx.restore();
}

function animateOffice(floor, routes, breaks, tile, lightMonitor) {
  const states = new Map();
  let visitor, nextBreak, nextSeat = 0, knownMessages, knownTasks, flights = [];
  let lastMessages, lastTasks;
  const completed = new Map();

  return function draw(ctx, w, h, now, agents, selectedId, reducedMotion, {messages = [], tasks = []} = {}) {
    const {x: left, y: top, w: fw, h: fh} = fitRect(w, h, floor.width, floor.height);
    if (!fw || !fh) return [];
    const sx = fw / floor.width, sy = fh / floor.height;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.translate(left, top);
    ctx.scale(sx, sy);
    ctx.drawImage(floor, 0, 0);
    if (messages !== lastMessages) {
      if (knownMessages && !reducedMotion) for (const message of messages) {
        if (!knownMessages.has(message.id)) flights.push({from:message.from,to:message.to,start:now});
      }
      knownMessages = new Set(messages.map(m => m.id));
      lastMessages = messages;
    }
    if (tasks !== lastTasks) {
      if (knownTasks && !reducedMotion) for (const task of tasks) {
        if (task.ownerId && task.status === 'done' && knownTasks.has(task.id) && knownTasks.get(task.id) !== 'done') completed.set(task.ownerId, now);
      }
      knownTasks = new Map(tasks.map(t => [t.id,t.status]));
      lastTasks = tasks;
    }
    for (const [id, start] of completed) if (reducedMotion || now-start >= 2200) completed.delete(id);
    if (reducedMotion) flights = [];
    if (reducedMotion || (visitor && agents[visitor.seat]?.id !== visitor.id)) visitor = null;
    if (nextBreak == null || reducedMotion) nextBreak = now + 24000;
    const count = Math.min(agents.length, routes.length);
    if (!visitor && now >= nextBreak && count) {
      for (let n=0; n<count; n++) {
        const seat = (nextSeat+n)%count, agent = agents[seat];
        if (agent.status !== 'idle' || !breaks[seat]) continue;
        visitor = {id:agent.id,seat,start:now};
        nextSeat = seat+1;
        break;
      }
      nextBreak = now+24000;
    }
    const people = agents.slice(0, routes.length).map((agent, i) => {
      let path = routes[i];
      const {id, status, tool} = agent;
      let state = states.get(id);
      if (!state || state.path !== path) {
        state = {path, seed:identity(id), distance: 0, last: now, start: now + 2500 + i * 850};
        states.set(id, state);
      }
      const elapsed = Math.max(0, now - state.last);
      state.last = now;
      const visiting = visitor?.id === id;
      if (visiting) path = breaks[i];
      const phase = now - (visiting ? visitor.start : state.start);
      const away = status === 'idle' && phase >= 0 && phase < (visiting ? (path.length-1)*220+2600 : 3200) && (!visitor || visiting);
      const old = state.distance;
      state.distance = reducedMotion ? 0 : Math.max(0, Math.min(path.length - 1, old + (away ? 1 : -1) * (visiting ? Math.min(elapsed,phase)/220 : elapsed/420)));
      if (visiting && !away && !state.distance) visitor = null;
      const k = Math.floor(state.distance), fraction = state.distance - k;
      const a = path[k], b = path[k + 1] || a;
      const x = Math.round(a.x + (b.x - a.x) * fraction) + tile / 2;
      const y = Math.round(a.y + (b.y - a.y) * fraction) + tile;
      const working = status === 'running' && !state.distance;
      if (working) lightMonitor(ctx, a);
      return {agent, x, y, working, seed:state.seed, walking: old !== state.distance, facing: Math.sign((b.x - a.x) * (state.distance - old))};
    });
    for (const id of states.keys()) if (!people.some(p => p.agent.id === id)) states.delete(id);
    people.sort((a, b) => a.y - b.y);
    const boxes = [];
    let selected;
    for (const {agent, x, y, working, walking, facing, seed} of people) {
      const active = agent.id === selectedId;
      const skin = faces[(seed >>> 3) % faces.length];
      const frame = reducedMotion ? 0 : Math.floor(now / 155 + seed) % 4;
      const stride = walking ? [0, 2, 0, -2][frame] : 0;
      const turn = working ? 1 : facing;
      const lift = stride || (working && frame === 1) ? 1 : 0;
      const pixel = (color, dx, dy, width, height) => {
        ctx.fillStyle = color;
        ctx.fillRect(x + dx, y + dy, width, height);
      };
      pixel('#24233855', -8, -1, 16, 3);
      for (const side of [-1, 1]) {
        pixel(ink, side * 3 - 2, -6 - Math.max(0, side * stride), 4, 7);
        pixel(ink, side * 6 - 2, -12 - lift, 4, 8);
        pixel(skin, side * 6 - 1, -8 - (working ? (frame + side + 1) % 4 : 0), 2, 3);
      }
      bust(pixel,seed,turn,lift,agent.role === 'lead');
      if (completed.has(agent.id)) {
        pixel('#fff6b1', -11, -34, 2, 2);
        pixel('#fff6b1', 10, -35, 2, 2);
        pixel('#fff6b1', -1, -38, 2, 2);
      }

      const waiting = agent.status === 'waiting', running = agent.status === 'running';
      const color = waiting ? '#ffda76' : running ? '#77f2bb' : '#e5e7ed';
      pixel(ink, 6, -30, 11, 10);
      if (waiting) {
        pixel(color, 10, -29, 3, 5);
        pixel(color, 10, -23, 3, 2);
      } else if (running) {
        for (let j = 0; j < 3; j++) pixel(color, 8 + j * 3, -26 - ((j + frame) % 3), 2, 4 + ((j + frame) % 3));
      } else pixel(color, 8, -26, 7, 2);
      if (agent.tool && running) {
        pixel('#f1d8aa', -13, -35, 7, 6);
        pixel(ink, -12, -34, 5, 1);
        pixel('#bd7257', -11, -32, 3, 2);
      }
      if (active) {
        selected = {agent, x, y};
        pixel(ink, -10, 1, 20, 4);
        pixel('#fff6b1', -9, 2, 18, 2);
      }
      const width = Math.max(24, 34 * sx), height = Math.max(24, 36 * sy);
      boxes.push({id: agent.id, x: left + x * sx - width / 2, y: top + (y - 13) * sy - height / 2, w: width, h: height});
    }
    flights = flights.filter(flight => now - flight.start < 900 && people.some(p => p.agent.id === flight.to));
    if (!reducedMotion) for (const flight of flights) {
      const from = flight.from === 'user' ? {x:floor.width/2,y:floor.height} : people.find(p => p.agent.id === flight.from), to = people.find(p => p.agent.id === flight.to);
      if (!from || !to) continue;
      const t = (now - flight.start) / 900;
      const x = from.x + (to.x - from.x) * t, y = from.y - 30 + (to.y - from.y) * t;
      ctx.fillStyle = '#fff3d5'; ctx.fillRect(x - 4, y - 3, 8, 6);
      ctx.fillStyle = '#a8524b'; ctx.fillRect(x - 3, y - 2, 6, 1);
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    ctx.restore();
    if (selected && w >= 60) {
      ctx.save();
      ctx.font = '600 12px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const text = [selected.agent.name || selected.agent.id, selected.agent.tool].filter(Boolean).join(' · ');
      const width = Math.min(w - 4, 170, ctx.measureText(text).width + 14);
      const x = Math.max(width / 2 + 2, Math.min(w - width / 2 - 2, left + selected.x * sx));
      const y = Math.max(11, top + (selected.y - 31) * sy - 12);
      ctx.fillStyle = ink;
      ctx.fillRect(x - width / 2, y - 10, width, 20);
      ctx.fillStyle = '#fff6b1';
      ctx.fillText(text, x, y, width - 10);
      ctx.restore();
    }
    return boxes;
  };
}
