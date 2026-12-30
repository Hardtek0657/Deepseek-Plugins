// Generated from office.jsx and scene.js with npm run build.
(() => {
  // scene.js
  function fitRect(w, h, aw, ah) {
    if (!(w > 0 && h > 0 && aw > 0 && ah > 0)) return { x: 0, y: 0, w: 0, h: 0 };
    const k = Math.min(w / aw, h / ah);
    const fw = Math.floor(aw * k), fh = Math.floor(ah * k);
    return { x: (w - fw) / 2, y: (h - fh) / 2, w: fw, h: fh };
  }
  function breakRoutes(desks, stops, cols, blocked, tile) {
    const cell = ({ x, y }) => y / tile * cols + x / tile;
    const goals = new Set(stops.map(cell));
    return desks.map((desk) => {
      const start = cell(desk), queue = [start], previous = /* @__PURE__ */ new Map([[start, null]]);
      const occupied = new Set(desks.filter((d) => d !== desk).flatMap((d) => [cell(d) - cols, cell(d), cell(d) + cols]));
      for (const pos of queue) {
        if (goals.has(pos)) {
          const path = [];
          for (let p = pos; p !== null; p = previous.get(p)) path.push({ x: p % cols * tile, y: Math.floor(p / cols) * tile });
          return path.reverse();
        }
        for (const next of [pos + cols, pos + 1, pos - 1, pos - cols]) {
          if (blocked[next] !== 0 || occupied.has(next) || previous.has(next) || Math.abs(next % cols - pos % cols) > 1) continue;
          previous.set(next, pos);
          queue.push(next);
        }
      }
      return null;
    });
  }
  function createFallbackScene() {
    const floor = document.createElement("canvas");
    floor.width = 544;
    floor.height = 352;
    const map = floor.getContext("2d");
    const rect = (color, x, y, w, h) => {
      map.fillStyle = color;
      map.fillRect(x, y, w, h);
    };
    const trim = "#423849", wood = "#ac7251", light = "#f6d5a2";
    rect(trim, 0, 0, 544, 352);
    rect("#ebd2ae", 5, 5, 534, 38);
    rect(wood, 5, 42, 534, 5);
    rect("#d1b38d", 5, 47, 534, 300);
    for (let y = 48; y < 346; y += 12) {
      for (let x = y % 24 ? -32 : 6; x < 538; x += 76) {
        rect((x + y) % 3 ? "#e7c9a3" : "#efd4af", Math.max(x, 6), y, Math.min(x + 75, 538) - Math.max(x, 6), 11);
      }
    }
    for (let x = 28; x < 530; x += 86) {
      rect(trim, x, 8, 54, 29);
      rect("#9acbd6", x + 2, 10, 50, 25);
      rect("#d7eeee", x + 2, 24, 50, 11);
      rect("#fff4da", x + 26, 9, 2, 26);
      rect("#fff4da", x - 2, 36, 58, 3);
    }
    for (const x of [14, 270, 512]) {
      for (const y of [54, 332]) {
        rect(wood, x, y - 4, 16, 13);
        rect(light, x - 2, y - 6, 20, 4);
        rect("#346059", x + 6, y - 23, 5, 18);
        rect("#477d62", x - 4, y - 18, 12, 10);
        rect("#67995e", x + 9, y - 21, 11, 11);
      }
    }
    rect(trim, 435, 66, 74, 47);
    for (const y of [69, 91]) {
      for (let x = 439; x < 503; x += 8) {
        const height = 12 + (x + y) % 7;
        rect(["#69908c", "#be6952", light][x % 3], x, y + 18 - height, 7, height);
        rect("#fff4da", x, y + 14, 7, 1);
      }
    }
    const routes = [];
    for (const y of [96, 192, 288]) {
      for (const x of [48, 128, 208, 304, 384, 464]) {
        if (y === 96 && x === 464) continue;
        rect("#885e4544", x - 21, y - 4, 62, 19);
        rect(trim, x - 23, y - 22, 62, 28);
        rect(wood, x - 21, y - 20, 58, 24);
        rect(light, x - 21, y - 20, 58, 19);
        rect(trim, x - 5, y - 34, 26, 18);
        rect("#52516b", x - 3, y - 32, 22, 14);
        rect(trim, x + 6, y - 16, 4, 5);
        rect(trim, x, y - 12, 16, 2);
        rect("#f8f0d5", x - 16, y - 13, 7, 7);
        rect("#754c3e", x - 15, y - 13, 5, 2);
        rect(trim, x - 3, y - 3, 22, 19);
        rect("#53777e", x - 1, y - 1, 18, 15);
        const side = x < 272 ? 16 : -16;
        routes.push([{ x, y }, { x, y: y + 16 }, { x: x + side, y: y + 16 }, { x: x + side, y: y + 32 }]);
      }
    }
    const desks = routes.map((r) => r[0]);
    const blocked = Array.from({ length: 34 * 22 }, (_, i) => {
      const x = i % 34 * 16, y = Math.floor(i / 34) * 16;
      return +(x < 32 || x > 496 || y < 64 || y > 320 || x >= 432 && y < 112 || desks.some((d) => Math.abs(d.x - x) <= 32 && y >= d.y - 32 && y <= d.y));
    });
    const breaks = breakRoutes(desks, [{ x: 464, y: 112 }], 34, blocked, 16);
    return animateOffice(floor, routes, breaks, 16, (ctx, { x, y }) => {
      ctx.fillStyle = "#77f2bb";
      ctx.fillRect(x, y - 29, 12, 2);
      ctx.fillRect(x, y - 25, 7, 2);
    });
  }
  function createOfficeScene(tmj, a5Img, officeImg, interiorsImg) {
    const { width: cols, height: rows, tilewidth: tile } = tmj;
    const layer = (name) => tmj.layers.find((l) => l.name === name);
    const blocked = layer("collision").data;
    const desks = layer("spawn-points").objects.filter((o) => /^(desk-|pc-|warroom-seat$)/.test(o.name));
    const floor = document.createElement("canvas");
    floor.width = cols * tile;
    floor.height = rows * tile;
    const map = floor.getContext("2d");
    const [office, a5, interiors] = tmj.tilesets.map((ts) => ts.firstgid);
    for (const l of tmj.layers) {
      if (!l.visible || l.type !== "tilelayer" || l.name === "collision") continue;
      l.data.forEach((raw, i) => {
        let gid = raw & 268435455;
        if (!gid) return;
        const col = i % cols, row = Math.floor(i / cols);
        if (gid >= interiors && !interiorsImg) {
          if (l.name !== "floor") return;
          gid = l.data[i - 4];
        }
        const image2 = gid >= interiors ? interiorsImg : gid >= a5 ? a5Img : officeImg;
        const index = gid - (gid >= interiors ? interiors : gid >= a5 ? a5 : office);
        const across = image2.width / tile;
        const x = col * tile, y = row * tile;
        const sx = raw & 2147483648 ? -1 : 1, sy = raw & 1073741824 ? -1 : 1;
        if (raw & 3758096384) {
          map.save();
          map.translate(x + tile / 2, y + tile / 2);
          map.scale(sx, sy);
          if (raw & 536870912) map.transform(0, 1, 1, 0, 0, 0);
          map.translate(-x - tile / 2, -y - tile / 2);
        }
        map.drawImage(image2, index % across * tile, Math.floor(index / across) * tile, tile, tile, x, y, tile, tile);
        if (raw & 3758096384) map.restore();
      });
    }
    const routes = desks.map(({ x, y, name }) => {
      const path = [{ x, y }];
      const direction = x < floor.width / 2 ? 1 : -1;
      function step(dx, dy) {
        const next = { x: x + tile * dx, y: y + tile * dy };
        if (blocked[next.y / tile * cols + next.x / tile] !== 0) return false;
        path.push(next);
        ({ x, y } = next);
        return true;
      }
      if (name !== "desk-ceo") step(0, 1);
      step(direction, 0);
      if (name === "desk-ceo") step(direction, 0);
      else step(0, 1);
      return path;
    });
    const furniture = layer("furniture-above").data;
    const stops = layer("spawn-points").objects.filter((o) => o.name.startsWith("cafe-"));
    return animateOffice(floor, routes, breakRoutes(desks, stops, cols, blocked, tile), tile, (ctx, { x, y }) => {
      if (furniture[(y / tile - 2) * cols + x / tile] === 365) {
        ctx.drawImage(officeImg, 14 * tile, 22 * tile, 32, 32, x, y - 32, 32, 32);
      }
    });
  }
  var ink = "#252339";
  var faces = ["#ffd1a2", "#bb7953", "#ebac7f", "#92583f"];
  var hair = ["#443348", "#804428", "#543d37", "#d29256"];
  var shirts = ["#428eac", "#b95c52", "#6d679e", "#398579", "#cf8b40"];
  function identity(id) {
    let seed = 0;
    for (const c of String(id)) seed = seed * 31 + c.charCodeAt(0) >>> 0;
    return seed;
  }
  function bust(pixel, seed, turn, lift, lead) {
    const skin = faces[(seed >>> 3) % faces.length];
    const cut = hair[seed % hair.length];
    const shirt = shirts[seed % shirts.length];
    const y = -lift;
    pixel(ink, -6, y - 14, 12, 10);
    pixel(shirt, -5, y - 13, 10, 8);
    pixel("#faf1db", -2 + turn, y - 13, 4, 2);
    pixel(lead ? "#ffda76" : "#faf1db", turn, y - 11, lead ? 2 : 1, 5);
    pixel("#fff8da", -4, y - 9, 2, 2);
    pixel(ink, -7, y - 23, 14, 10);
    pixel(ink, -5, y - 25, 10, 13);
    pixel(skin, -5 + turn, y - 21, 10, 8);
    pixel(cut, -6, y - 23, 12, 4);
    pixel(cut, -4, y - 24, 8, 1);
    if (seed & 1) pixel(cut, -6, y - 25, 5, 3);
    if (seed & 2) pixel(cut, 3, y - 24, 3, 4);
    pixel(cut, turn > 0 ? -6 : 4, y - 20, 2, seed % 2 ? 7 : 4);
    pixel(cut, -3 + turn, y - 20, 4, 2);
    if (seed & 32) pixel(ink, -4 + turn * 2, y - 17, 9, 1);
    for (const eye of [-3, 2]) {
      const x = eye + turn * 2;
      if (seed & 32) {
        pixel(ink, x - 1, y - 18, 4, 4);
        pixel("#c5f2f3", x, y - 17, 2, 2);
      }
      pixel(ink, x, y - 17, seed & 32 ? 1 : 2, 2);
    }
    pixel("#733d40", turn, y - 14, 2, 1);
    return skin;
  }
  function drawPortrait(ctx, agent, size) {
    ctx.save();
    ctx.scale(size / 24, size / 24);
    ctx.fillStyle = "#e7d7b8";
    ctx.fillRect(0, 0, 24, 24);
    bust((color, x, y, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(12 + x, 28 + y, w, h);
    }, identity(agent.id), 0, 0, agent.role === "lead");
    ctx.restore();
  }
  function animateOffice(floor, routes, breaks, tile, lightMonitor) {
    const states = /* @__PURE__ */ new Map();
    let visitor, nextBreak, nextSeat = 0, knownMessages, knownTasks, flights = [];
    let lastMessages, lastTasks;
    const completed = /* @__PURE__ */ new Map();
    return function draw(ctx, w, h, now, agents, selectedId, reducedMotion, { messages = [], tasks = [] } = {}) {
      const { x: left, y: top, w: fw, h: fh } = fitRect(w, h, floor.width, floor.height);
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
          if (!knownMessages.has(message.id)) flights.push({ from: message.from, to: message.to, start: now });
        }
        knownMessages = new Set(messages.map((m) => m.id));
        lastMessages = messages;
      }
      if (tasks !== lastTasks) {
        if (knownTasks && !reducedMotion) for (const task of tasks) {
          if (task.ownerId && task.status === "done" && knownTasks.has(task.id) && knownTasks.get(task.id) !== "done") completed.set(task.ownerId, now);
        }
        knownTasks = new Map(tasks.map((t) => [t.id, t.status]));
        lastTasks = tasks;
      }
      for (const [id, start] of completed) if (reducedMotion || now - start >= 2200) completed.delete(id);
      if (reducedMotion) flights = [];
      if (reducedMotion || visitor && agents[visitor.seat]?.id !== visitor.id) visitor = null;
      if (nextBreak == null || reducedMotion) nextBreak = now + 24e3;
      const count = Math.min(agents.length, routes.length);
      if (!visitor && now >= nextBreak && count) {
        for (let n = 0; n < count; n++) {
          const seat = (nextSeat + n) % count, agent = agents[seat];
          if (agent.status !== "idle" || !breaks[seat]) continue;
          visitor = { id: agent.id, seat, start: now };
          nextSeat = seat + 1;
          break;
        }
        nextBreak = now + 24e3;
      }
      const people = agents.slice(0, routes.length).map((agent, i) => {
        let path = routes[i];
        const { id, status, tool } = agent;
        let state = states.get(id);
        if (!state || state.path !== path) {
          state = { path, seed: identity(id), distance: 0, last: now, start: now + 2500 + i * 850 };
          states.set(id, state);
        }
        const elapsed = Math.max(0, now - state.last);
        state.last = now;
        const visiting = visitor?.id === id;
        if (visiting) path = breaks[i];
        const phase = now - (visiting ? visitor.start : state.start);
        const away = status === "idle" && phase >= 0 && phase < (visiting ? (path.length - 1) * 220 + 2600 : 3200) && (!visitor || visiting);
        const old = state.distance;
        state.distance = reducedMotion ? 0 : Math.max(0, Math.min(path.length - 1, old + (away ? 1 : -1) * (visiting ? Math.min(elapsed, phase) / 220 : elapsed / 420)));
        if (visiting && !away && !state.distance) visitor = null;
        const k = Math.floor(state.distance), fraction = state.distance - k;
        const a = path[k], b = path[k + 1] || a;
        const x = Math.round(a.x + (b.x - a.x) * fraction) + tile / 2;
        const y = Math.round(a.y + (b.y - a.y) * fraction) + tile;
        const working = status === "running" && !state.distance;
        if (working) lightMonitor(ctx, a);
        return { agent, x, y, working, seed: state.seed, walking: old !== state.distance, facing: Math.sign((b.x - a.x) * (state.distance - old)) };
      });
      for (const id of states.keys()) if (!people.some((p) => p.agent.id === id)) states.delete(id);
      people.sort((a, b) => a.y - b.y);
      const boxes = [];
      let selected;
      for (const { agent, x, y, working, walking, facing, seed } of people) {
        const active = agent.id === selectedId;
        const skin = faces[(seed >>> 3) % faces.length];
        const frame = reducedMotion ? 0 : Math.floor(now / 155 + seed) % 4;
        const stride = walking ? [0, 2, 0, -2][frame] : 0;
        const turn = working ? 1 : facing;
        const lift = stride || working && frame === 1 ? 1 : 0;
        const pixel = (color2, dx, dy, width2, height2) => {
          ctx.fillStyle = color2;
          ctx.fillRect(x + dx, y + dy, width2, height2);
        };
        pixel("#24233855", -8, -1, 16, 3);
        for (const side of [-1, 1]) {
          pixel(ink, side * 3 - 2, -6 - Math.max(0, side * stride), 4, 7);
          pixel(ink, side * 6 - 2, -12 - lift, 4, 8);
          pixel(skin, side * 6 - 1, -8 - (working ? (frame + side + 1) % 4 : 0), 2, 3);
        }
        bust(pixel, seed, turn, lift, agent.role === "lead");
        if (completed.has(agent.id)) {
          pixel("#fff6b1", -11, -34, 2, 2);
          pixel("#fff6b1", 10, -35, 2, 2);
          pixel("#fff6b1", -1, -38, 2, 2);
        }
        const waiting = agent.status === "waiting", running = agent.status === "running";
        const color = waiting ? "#ffda76" : running ? "#77f2bb" : "#e5e7ed";
        pixel(ink, 6, -30, 11, 10);
        if (waiting) {
          pixel(color, 10, -29, 3, 5);
          pixel(color, 10, -23, 3, 2);
        } else if (running) {
          for (let j = 0; j < 3; j++) pixel(color, 8 + j * 3, -26 - (j + frame) % 3, 2, 4 + (j + frame) % 3);
        } else pixel(color, 8, -26, 7, 2);
        if (agent.tool && running) {
          pixel("#f1d8aa", -13, -35, 7, 6);
          pixel(ink, -12, -34, 5, 1);
          pixel("#bd7257", -11, -32, 3, 2);
        }
        if (active) {
          selected = { agent, x, y };
          pixel(ink, -10, 1, 20, 4);
          pixel("#fff6b1", -9, 2, 18, 2);
        }
        const width = Math.max(24, 34 * sx), height = Math.max(24, 36 * sy);
        boxes.push({ id: agent.id, x: left + x * sx - width / 2, y: top + (y - 13) * sy - height / 2, w: width, h: height });
      }
      flights = flights.filter((flight) => now - flight.start < 900 && people.some((p) => p.agent.id === flight.to));
      if (!reducedMotion) for (const flight of flights) {
        const from = flight.from === "user" ? { x: floor.width / 2, y: floor.height } : people.find((p) => p.agent.id === flight.from), to = people.find((p) => p.agent.id === flight.to);
        if (!from || !to) continue;
        const t = (now - flight.start) / 900;
        const x = from.x + (to.x - from.x) * t, y = from.y - 30 + (to.y - from.y) * t;
        ctx.fillStyle = "#fff3d5";
        ctx.fillRect(x - 4, y - 3, 8, 6);
        ctx.fillStyle = "#a8524b";
        ctx.fillRect(x - 3, y - 2, 6, 1);
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
      ctx.restore();
      if (selected && w >= 60) {
        ctx.save();
        ctx.font = "600 12px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const text = [selected.agent.name || selected.agent.id, selected.agent.tool].filter(Boolean).join(" \xB7 ");
        const width = Math.min(w - 4, 170, ctx.measureText(text).width + 14);
        const x = Math.max(width / 2 + 2, Math.min(w - width / 2 - 2, left + selected.x * sx));
        const y = Math.max(11, top + (selected.y - 31) * sy - 12);
        ctx.fillStyle = ink;
        ctx.fillRect(x - width / 2, y - 10, width, 20);
        ctx.fillStyle = "#fff6b1";
        ctx.fillText(text, x, y, width - 10);
        ctx.restore();
      }
      return boxes;
    };
  }

  // Board.jsx
  var columns = ["todo", "doing", "blocked", "done"];
  var labels = {
    title: ["Task title", "\u4EFB\u52A1\u6807\u9898"],
    description: ["Description", "\u63CF\u8FF0"],
    owner: ["Owner", "\u8D1F\u8D23\u4EBA"],
    status: ["Status", "\u72B6\u6001"],
    add: ["Add task", "\u6DFB\u52A0\u4EFB\u52A1"],
    save: ["Save", "\u4FDD\u5B58"],
    remove: ["Delete", "\u5220\u9664"],
    confirm: ["Delete this task?", "\u786E\u5B9A\u5220\u9664\u8BE5\u4EFB\u52A1\uFF1F"],
    dispatch: ["Dispatch to owner", "\u6D3E\u53D1\u7ED9\u8D1F\u8D23\u4EBA"],
    history: ["History", "\u5386\u53F2\u8BB0\u5F55"],
    empty: ["Add a task to start the board.", "\u6DFB\u52A0\u4EFB\u52A1\u4EE5\u5F00\u59CB\u4F7F\u7528\u770B\u677F\u3002"],
    id: ["ID", "\u7F16\u53F7"],
    created: ["Created", "\u521B\u5EFA\u65F6\u95F4"],
    updated: ["Updated", "\u66F4\u65B0\u65F6\u95F4"],
    noOwner: ["Assign an agent to dispatch.", "\u8BF7\u5148\u5206\u914D\u4EE3\u7406\u518D\u6D3E\u53D1\u3002"]
  };
  function makeBoard(React) {
    const h = React.createElement;
    return function Board({ data, selected, submit, lang, busy }) {
      const zh = lang === 1;
      const text = (key) => labels[key][zh ? 1 : 0];
      const tasks = data?.tasks || [];
      const agents = data?.agents || [];
      const [draft, setDraft] = React.useState({ title: "", description: "", owner: selected?.name || "lead", ownerId: selected?.id || null });
      const [editing, setEditing] = React.useState(null);
      const locked = (task) => ["sending", "sent", "uncertain"].includes(task.history.findLast((e) => ["sending", "sent", "uncertain", "refused"].includes(e.action))?.action);
      const fmt = (value) => value == null ? "" : new Date(value).toLocaleString(zh ? "zh-CN" : "en");
      function save(event) {
        event.preventDefault();
        if (!draft.title.trim()) return;
        submit("task", { ...draft, action: "save", ...editing ? { id: editing.id, revision: editing.revision } : {} }, () => {
          setDraft({ title: "", description: "", owner: selected?.name || "lead", ownerId: selected?.id || null });
          setEditing(null);
        });
      }
      function edit(task) {
        setEditing(task);
        setDraft({ title: task.title, description: task.description || "", owner: task.owner, ownerId: task.ownerId || null });
      }
      const coordinateLabel = zh ? "\u7531\u4E3B\u7BA1\u534F\u8C03" : "Coordinate with lead";
      function dispatch(task, coordinate = false) {
        const agent = agents.find((a) => a.id === task.ownerId);
        const action = coordinate ? coordinateLabel + (zh ? "\uFF08\u53EF\u80FD\u59D4\u6D3E\u5DE5\u4F5C\u5E76\u6D88\u8017\u989D\u5916\u4EE4\u724C\uFF09" : " (may delegate work and use additional tokens)") : text("dispatch");
        if (!agent || !confirm(`${action}: ${agent.name} (${agent.id})
${task.title}

${task.description}`)) return;
        submit("task", { action: "dispatch", coordinate, id: task.id, revision: task.revision, ownerId: agent.id, title: task.title, description: task.description });
      }
      return h(
        "section",
        { className: "of-stack" },
        h(
          "form",
          { className: "of-stack", onSubmit: save },
          h("input", { "aria-label": text("title"), placeholder: text("title"), maxLength: 1e3, disabled: busy, value: draft.title, onChange: (e) => setDraft({ ...draft, title: e.target.value }) }),
          h("textarea", { "aria-label": text("description"), placeholder: text("description"), maxLength: 28e3, rows: 3, disabled: busy, value: draft.description, onChange: (e) => setDraft({ ...draft, description: e.target.value }) }),
          h(
            "div",
            { className: "of-line" },
            h(
              "select",
              { "aria-label": text("owner"), disabled: busy, value: draft.ownerId || "", onChange: (e) => {
                const agent = agents.find((a) => a.id === e.target.value);
                setDraft({ ...draft, ownerId: agent?.id || null, owner: agent?.name || "lead" });
              } },
              h("option", { value: "" }, zh ? "\u672A\u5206\u914D" : "Unassigned"),
              agents.map((agent) => h("option", { key: agent.id, value: agent.id }, agent.name))
            ),
            h("button", { disabled: busy || !draft.title.trim() }, text(editing ? "save" : "add")),
            editing && h("button", { type: "button", disabled: busy, onClick: () => {
              setEditing(null);
              setDraft({ title: "", description: "", owner: selected?.name || "lead", ownerId: selected?.id || null });
            } }, zh ? "\u53D6\u6D88" : "Cancel")
          )
        ),
        !tasks.length && h("p", null, text("empty")),
        h("div", { className: "of-board" }, columns.map((status) => h(
          "section",
          { className: "of-stack", key: status },
          h("strong", null, { todo: ["To do", "\u5F85\u5904\u7406"], doing: ["Doing", "\u8FDB\u884C\u4E2D"], blocked: ["Blocked", "\u53D7\u963B"], done: ["Done", "\u5B8C\u6210"] }[status][zh ? 1 : 0]),
          tasks.filter((task) => task.status === status).map((task) => h(
            "article",
            { key: task.id },
            h("strong", null, task.title),
            task.description && h("p", null, task.description),
            task.history.findLast((entry) => entry.report)?.report && /* @__PURE__ */ h("p", null, /* @__PURE__ */ h("strong", null, zh ? "\u6700\u8FD1\u62A5\u544A" : "Latest report", ": "), task.history.findLast((entry) => entry.report).report),
            h("small", null, `${text("owner")}: ${task.owner}${task.ownerId ? ` (${task.ownerId})` : ""}`),
            h("small", null, `${text("id")}: ${task.id}`),
            h("small", null, `${text("created")}: ${fmt(task.createdAt)}`),
            h("small", null, `${text("updated")}: ${fmt(task.updatedAt)}`),
            h("select", { "aria-label": `${text("status")}: ${task.title}`, disabled: busy, value: task.status, onChange: (e) => submit("task", { action: "save", id: task.id, revision: task.revision, status: e.target.value }) }, columns.map((next) => h("option", { key: next, value: next }, next))),
            h(
              "div",
              { className: "of-line" },
              h("button", { type: "button", disabled: busy, onClick: () => edit(task) }, zh ? "\u7F16\u8F91" : "Edit"),
              h("button", { type: "button", disabled: busy || locked(task) || !agents.some((a) => a.id === task.ownerId) || task.status === "done", title: task.ownerId ? "" : text("noOwner"), onClick: () => dispatch(task) }, text("dispatch")),
              task.ownerId === data.sessionId && agents.some((a) => a.id === task.ownerId && a.role === "lead") && !locked(task) && task.status !== "done" && /* @__PURE__ */ h("button", { type: "button", disabled: busy, onClick: () => dispatch(task, true) }, coordinateLabel),
              h("button", { type: "button", disabled: busy, onClick: () => {
                if (confirm(text("confirm"))) submit("task/delete", { id: task.id, revision: task.revision });
              } }, text("remove"))
            ),
            task.history?.length > 0 && h(
              "details",
              null,
              h("summary", null, `${text("history")} (${task.history.length})`),
              task.history.map((entry, i) => h("p", { key: `${entry.at}-${i}` }, `${fmt(entry.at)} \xB7 ${entry.action} \xB7 ${entry.owner} \xB7 ${entry.status}${entry.report ? `: ${entry.report}` : ""}${entry.changes?.length ? ` \xB7 ${entry.changes.join(", ")}` : ""}`))
            )
          ))
        )))
      );
    };
  }

  // Monitor.jsx
  function makeMonitor(React) {
    const h = React.createElement;
    const labels3 = {
      en: { focus: "Agent detail", history: "Recent public turns", tools: "Tool activity", approvals: "Pending approvals", context: "Context", usage: "Usage \xB7 last 128 events", open: "Open conversation", empty: "No recent activity." },
      zh: { focus: "\u4EE3\u7406\u8BE6\u60C5", history: "\u6700\u8FD1\u516C\u5F00\u5BF9\u8BDD", tools: "\u5DE5\u5177\u6D3B\u52A8", approvals: "\u5F85\u5904\u7406\u5BA1\u6279", context: "\u4E0A\u4E0B\u6587", usage: "\u7528\u91CF \xB7 \u6700\u8FD1 128 \u4E2A\u4E8B\u4EF6", open: "\u6253\u5F00\u4F1A\u8BDD", empty: "\u6682\u65E0\u8FD1\u671F\u6D3B\u52A8\u3002" }
    };
    return function Monitor({ data, selected: initial, choose, lang = 0, openSession }) {
      const [focused, setFocused] = React.useState(initial?.id ?? null);
      const t = labels3[lang === 1 ? "zh" : "en"];
      const agents = data?.agents ?? [];
      const selected = agents.find((agent) => agent.id === focused) ?? agents[0];
      const time = (value) => value == null ? "" : new Date(value).toLocaleTimeString();
      return h(
        "section",
        { className: "of-grid of-monitor" },
        h("div", { className: "of-stack" }, agents.length ? agents.map((agent) => h("button", {
          className: "of-row",
          key: agent.id,
          "aria-pressed": selected?.id === agent.id,
          onClick: () => setFocused(agent.id)
        }, h("strong", null, agent.name), h("span", null, agent.title), h("span", null, agent.status), h("span", null, agent.model || ""))) : t.empty),
        selected ? h(
          "aside",
          { className: "of-stack" },
          h("h3", null, t.focus),
          h("strong", null, selected.title),
          h("span", null, `${selected.role} \xB7 ${selected.status}`),
          selected.usage && h("small", null, `${t.usage}: ${selected.usage.totalTokens} tokens`),
          selected.context?.contextWindow > 0 && h("small", null, `${t.context}: ${selected.context.inputTokens != null ? `${selected.context.inputTokens} / ` : ""}${selected.context.contextWindow}${selected.context.model ? ` \xB7 ${selected.context.model}` : ""}`),
          selected.context?.inputTokens != null && h("meter", { "aria-label": t.context, min: 0, max: selected.context.contextWindow, value: selected.context.inputTokens, style: { width: "100%" } }),
          selected.approvals?.length ? h("section", { className: "of-stack" }, h("strong", null, t.approvals), selected.approvals.map((item) => h("span", { key: item.id }, item.tool || item.id))) : null,
          h("section", { className: "of-stack" }, h("strong", null, t.tools), selected.timeline?.length ? selected.timeline.slice().reverse().map((item, index) => h("small", { key: `${item.ts}-${index}` }, `${time(item.ts)} \xB7 ${item.tool} \xB7 ${item.ok === null ? "pending" : item.ok ? "ok" : "error"}`)) : t.empty),
          h("details", null, h("summary", null, t.history), selected.turns?.length ? selected.turns.slice().reverse().map((turn, index) => h("article", { key: `${turn.ts}-${index}` }, h("small", null, `${turn.role} \xB7 ${time(turn.ts)}`), h("p", null, turn.text))) : h("p", null, t.empty)),
          h("button", { type: "button", onClick: () => choose(selected.id) }, lang === 1 ? "\u5728\u5E73\u9762\u56FE\u4E2D\u67E5\u770B" : "View on floor"),
          typeof openSession === "function" && h("button", { type: "button", onClick: () => openSession(selected.id) }, t.open)
        ) : null
      );
    };
  }

  // Roster.jsx
  function makeRoster(React) {
    const h = React.createElement;
    return function Roster({ data, selected, submit, lang, busy, choose, api: api2, openSession, changeModel }) {
      const [templates, setTemplates] = React.useState([]);
      const [routes, setRoutes] = React.useState([]);
      const [role, setRole] = React.useState("");
      const [name, setName] = React.useState("");
      const [brief, setBrief] = React.useState("");
      const [models, setModels] = React.useState({});
      const [choices, setChoices] = React.useState({});
      const [receipt, setReceipt] = React.useState("");
      const [error, setError] = React.useState("");
      const [catalog, setCatalog] = React.useState(null);
      const [loading, setLoading] = React.useState(false);
      const [filter, setFilter] = React.useState("");
      async function team() {
        setLoading(true);
        try {
          setCatalog(await api2("roster", { sessionId: data.sessionId, action: "team" }));
        } catch (e) {
          setCatalog({ error: e.message });
        } finally {
          setLoading(false);
        }
      }
      const matches = catalog?.team?.filter((row) => `${row.name} ${row.label || ""} ${row.id}`.toLowerCase().includes(filter.trim().toLowerCase()));
      const words = lang ? {
        title: "\u82B1\u540D\u518C",
        role: "\u89D2\u8272",
        name: "\u4EE3\u7406\u540D\u79F0\uFF08\u5C0F\u5199\uFF09",
        brief: "\u4EFB\u52A1\u7B80\u4ECB",
        save: "\u4FDD\u5B58\u6A21\u677F",
        saved: "\u5DF2\u4FDD\u5B58\u6A21\u677F",
        hire: "\u96C7\u7528\u4EE3\u7406",
        stop: "\u5B89\u5168\u505C\u6B62",
        pick: "\u9009\u62E9\u6A21\u677F",
        model: "\u6388\u6743\u6A21\u578B\uFF08\u53EF\u9009\uFF09",
        empty: "\u8FD8\u6CA1\u6709\u6A21\u677F\u3002\u5148\u4FDD\u5B58\u4E00\u4E2A\u89D2\u8272\u4E0E\u4EFB\u52A1\u7B80\u4ECB\u3002",
        refresh: "\u5237\u65B0\u82B1\u540D\u518C"
      } : {
        title: "Roster",
        role: "Role",
        name: "Agent name (lowercase)",
        brief: "Brief",
        save: "Save template",
        saved: "Saved templates",
        hire: "Hire agent",
        stop: "Stop safely",
        pick: "Choose a template",
        model: "Authorized model (optional)",
        empty: "No templates yet. Save a role and brief to begin.",
        refresh: "Refresh roster"
      };
      async function load() {
        try {
          const result = await api2("roster", { sessionId: data.sessionId, action: "list" });
          setTemplates(result.templates);
          setRoutes(result.routes);
          setError("");
        } catch (failure) {
          setError(failure.message);
        }
      }
      React.useEffect(() => {
        if (data?.sessionId) load();
      }, [data?.sessionId]);
      function hire(item) {
        const route = routes.find((r) => JSON.stringify(r) === models[item.id]);
        if (!confirm(`${words.hire}: ${item.name} \xB7 ${route?.model || (lang ? "\u9ED8\u8BA4\u6A21\u578B" : "Harness default")}?
${item.brief}`)) return;
        submit("roster", { action: "hire", templateId: item.id, brief: item.brief, name: item.name, role: item.role, route }, (result) => choose(result.activation.childId));
      }
      function switchModel(agent, route) {
        if (!route || !confirm(`${agent.name} (${agent.id})
${agent.model || "?"} \u2192 ${route.provider}/${route.model}?`)) return;
        setReceipt("");
        submit("roster", { action: "model", agentId: agent.id, route }, async ({ selection }) => {
          try {
            await changeModel(selection);
          } catch (e) {
            throw new Error(`${e.message} ${lang ? "\u8BF7\u5148\u68C0\u67E5\u4F1A\u8BDD\u4E2D\u7684\u6A21\u578B\uFF0C\u518D\u91CD\u8BD5\u3002" : "Check the conversation model before retrying."}`);
          }
          setReceipt(`${agent.name}: ${selection.provider}/${selection.model}`);
          setChoices((old) => ({ ...old, [agent.id]: "" }));
        });
      }
      return h(
        "section",
        { className: "of-stack", "aria-label": words.title },
        h("h3", null, words.title),
        h(
          "section",
          { className: "of-stack" },
          h("strong", null, lang ? "\u672C\u4F1A\u8BDD\u7684\u56E2\u961F" : "This session\u2019s team"),
          receipt && /* @__PURE__ */ h("p", { role: "status" }, lang ? "\u5DF2\u786E\u8BA4\u6A21\u578B" : "Model confirmed", ": ", receipt),
          data.agents.filter((agent) => agent.parentId === data.sessionId).map((agent) => {
            const route = routes.find((r) => JSON.stringify(r) === choices[agent.id]);
            return /* @__PURE__ */ h("article", { key: agent.id }, /* @__PURE__ */ h("div", { className: "of-line" }, /* @__PURE__ */ h("strong", null, agent.name), /* @__PURE__ */ h("span", null, agent.status, " \xB7 ", agent.model), /* @__PURE__ */ h("button", { onClick: () => choose(agent.id) }, lang ? "\u5728\u5E73\u9762\u56FE\u4E2D\u67E5\u770B" : "View on floor"), /* @__PURE__ */ h("button", { onClick: () => openSession(agent.id) }, lang ? "\u6253\u5F00\u4F1A\u8BDD" : "Open conversation"), agent.status !== "idle" && /* @__PURE__ */ h("button", { disabled: busy, onClick: () => confirm(`${words.stop}: ${agent.name}?`) && submit("roster", { action: "stop", agentId: agent.id }) }, words.stop)), changeModel && routes.length > 0 && /* @__PURE__ */ h("div", { className: "of-line" }, /* @__PURE__ */ h("select", { "aria-label": `${words.model}: ${agent.name}`, disabled: busy, value: route ? choices[agent.id] : "", onChange: (e) => setChoices({ ...choices, [agent.id]: e.target.value }) }, /* @__PURE__ */ h("option", { value: "" }, lang ? "\u9009\u62E9\u65B0\u6A21\u578B" : "Choose a new model"), routes.map((r) => /* @__PURE__ */ h("option", { key: JSON.stringify(r), value: JSON.stringify(r) }, r.provider, " \xB7 ", r.model))), /* @__PURE__ */ h("button", { disabled: busy || !route, onClick: () => switchModel(agent, route) }, lang ? "\u5207\u6362\u6A21\u578B" : "Switch model")));
          }),
          h("small", null, lang ? "\u6253\u5F00\u5DF2\u4FDD\u5B58\u7684\u4F1A\u8BDD\u4E0D\u4F1A\u91CD\u53D1\u4EFB\u52A1\u3002\u53EF\u5728\u539F\u4F1A\u8BDD\u4E2D\u7EE7\u7EED\u652F\u6301\u6062\u590D\u7684\u4EE3\u7406\u3002" : "Opening history does not resend work. Continue eligible agents in their original conversation."),
          h("button", { type: "button", disabled: loading || busy, onClick: team }, loading ? lang ? "\u6B63\u5728\u8BFB\u53D6\u2026" : "Loading team\u2026" : catalog ? lang ? "\u5237\u65B0\u56E2\u961F" : "Refresh team" : lang ? "\u67E5\u627E\u5DF2\u4FDD\u5B58\u7684\u4EE3\u7406" : "Find saved agents"),
          catalog?.error && h("div", { role: "alert" }, catalog.error),
          catalog?.unavailable > 0 && h("small", null, `${lang ? "\u65E0\u6CD5\u8BFB\u53D6\u7684\u8BB0\u5F55" : "Unavailable records"}: ${catalog.unavailable}`),
          catalog?.team?.length > 0 && h("input", { type: "search", value: filter, onChange: (e) => setFilter(e.target.value), placeholder: lang ? "\u641C\u7D22\u56E2\u961F" : "Search team", "aria-label": lang ? "\u641C\u7D22\u56E2\u961F" : "Search team" }),
          matches?.length === 0 && h("small", null, lang ? "\u6CA1\u6709\u5339\u914D\u7684\u4EE3\u7406\u3002" : "No matching agents."),
          matches?.map((row) => {
            const live = data.agents.find((agent) => agent.id === row.id);
            return h(
              "div",
              { className: "of-line", key: row.id },
              h("strong", null, row.name),
              row.label !== row.name && h("span", null, row.label),
              h("small", null, `${row.mode} \xB7 ${live?.status || (lang ? "\u5DF2\u4FDD\u5B58" : "saved")}`),
              live && h("button", { onClick: () => choose(row.id) }, lang ? "\u5728\u5E73\u9762\u56FE\u4E2D\u67E5\u770B" : "View on floor"),
              ["continuable", "one-shot"].includes(row.mode) && h("button", { onClick: () => openSession(row.id, { parentSessionId: row.parentId, childSessionId: row.id, mode: row.mode }) }, lang ? "\u6253\u5F00\u4F1A\u8BDD" : "Open conversation")
            );
          })
        ),
        error && h("div", { role: "alert" }, error),
        h("button", { type: "button", disabled: busy || !data?.sessionId, onClick: load }, words.refresh),
        h(
          "form",
          { className: "of-stack", onSubmit: (event) => {
            event.preventDefault();
            submit("roster", { action: "save", role, name, brief }, load);
          } },
          h("label", null, words.role, h("input", { required: true, maxLength: 80, disabled: busy, value: role, onChange: (event) => setRole(event.target.value) })),
          h("label", null, words.name, h("input", { required: true, pattern: "[a-z][a-z0-9\\-]{0,31}", maxLength: 32, disabled: busy, value: name, onChange: (event) => setName(event.target.value) })),
          h("label", null, words.brief, h("textarea", { required: true, maxLength: 32e3, rows: 4, disabled: busy, value: brief, onChange: (event) => setBrief(event.target.value) })),
          h("button", { disabled: busy || !data?.sessionId || !role.trim() || !name.trim() || !brief.trim() }, words.save)
        ),
        !templates.length ? h("p", null, words.empty) : h("div", { className: "of-stack" }, h("strong", null, words.saved), ...templates.map((item) => h(
          "article",
          { key: item.id },
          h("strong", null, `${item.role} \xB7 ${item.name}`),
          h("p", null, item.brief),
          h("label", null, words.model, h(
            "select",
            { disabled: busy, value: models[item.id] || "", onChange: (event) => setModels({ ...models, [item.id]: event.target.value }) },
            h("option", { value: "" }, lang ? "\u9ED8\u8BA4\u6A21\u578B" : "Harness default"),
            ...routes.map((option) => h("option", { key: `${option.provider}/${option.model}`, value: JSON.stringify(option) }, `${option.provider} \xB7 ${option.model}`))
          )),
          h("button", { type: "button", disabled: busy || !data?.sessionId, onClick: () => hire(item) }, words.hire)
        ))),
        selected && h("button", { type: "button", onClick: () => choose(selected.id) }, selected.name)
      );
    };
  }

  // Hive.jsx
  function makeHive(React) {
    const h = React.createElement;
    const copy = {
      en: { search: "Search activity", broadcast: "Send to selected agents", reply: "Reply", send: "Send", all: "Select all", unread: "Unread", empty: "No office messages match this search.", recipient: "Recipients", message: "Office message", selected: "selected", sent: "Sent", failed: "Failed", error: "Could not load Hive messages." },
      zh: { search: "\u641C\u7D22\u6D88\u606F", broadcast: "\u53D1\u9001\u7ED9\u6240\u9009\u4EE3\u7406", reply: "\u56DE\u590D", send: "\u53D1\u9001", all: "\u5168\u9009", unread: "\u672A\u8BFB", empty: "\u6CA1\u6709\u5339\u914D\u7684\u529E\u516C\u5BA4\u6D88\u606F\u3002", recipient: "\u6536\u4EF6\u4EBA", message: "\u529E\u516C\u5BA4\u6D88\u606F", selected: "\u5DF2\u9009", sent: "\u5DF2\u53D1\u9001", failed: "\u53D1\u9001\u5931\u8D25", error: "\u65E0\u6CD5\u52A0\u8F7D Hive \u6D88\u606F\u3002" }
    };
    return function Hive({ data, selected, submit, lang, busy, api: api2, openSession }) {
      const t = copy[lang ? "zh" : "en"];
      const [messages, setMessages] = React.useState(data?.messages || []);
      const [query, setQuery] = React.useState("");
      const [text, setText] = React.useState("");
      const [recipients, setRecipients] = React.useState(() => selected ? [selected.id] : []);
      const [replyTo, setReplyTo] = React.useState(null);
      const [revision, reload] = React.useState(0);
      const [error, setError] = React.useState("");
      React.useEffect(() => {
        let live = true;
        if (!data?.sessionId) {
          setMessages(data?.messages || []);
          return () => {
            live = false;
          };
        }
        api2("hive", { sessionId: data.sessionId, action: "list" }).then((result) => {
          if (live) setMessages(result.messages);
        }).catch(() => {
          if (live) setError(t.error);
        });
        return () => {
          live = false;
        };
      }, [data?.sessionId, data?.messages?.at(-1)?.id, api2, lang, revision]);
      const agents = data?.agents || [];
      const names = new Map(agents.map((a) => [a.id, a.name]));
      const handoffs = (data.handoffs || []).filter((row) => `${names.get(row.from)} ${names.get(row.to)} ${row.kind}`.toLowerCase().includes(query.trim().toLowerCase()));
      const available = recipients.length > 0 && recipients.every((id) => agents.some((a) => a.id === id));
      React.useEffect(() => {
        if (!available && recipients.length) {
          setRecipients(recipients.filter((id) => agents.some((a) => a.id === id)));
          setReplyTo(null);
          setError(lang ? "\u6536\u4EF6\u4EBA\u5DF2\u79BB\u7EBF\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002" : "A recipient left. Review the remaining recipients before sending.");
        }
      }, [agents, recipients, available, lang]);
      const combined = new Map(data.messages.map((m) => [m.id, m]));
      for (const m of messages) combined.set(m.id, m);
      const filtered = [...combined.values()].sort((a, b) => a.ts - b.ts).filter((m) => `${m.text} ${m.from} ${m.to} ${agents.find((a) => a.id === m.to)?.name || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
      const threads = /* @__PURE__ */ new Map();
      for (const message of filtered) {
        const list = threads.get(message.threadId || message.id) || [];
        list.push(message);
        threads.set(message.threadId || message.id, list);
      }
      function toggle(id) {
        setRecipients((old) => old.includes(id) ? old.filter((x) => x !== id) : [...old, id]);
      }
      function send(event) {
        event.preventDefault();
        if (!text.trim() || !available || busy || !data?.sessionId) return;
        const body = { action: "send", recipients, text: text.trim(), ...replyTo && { replyTo } };
        if (recipients.length > 1 && !confirm(`${t.broadcast} (${recipients.length})?`)) return;
        submit("hive", body, (result) => {
          setReplyTo(null);
          if (result.failed.length) {
            setRecipients(result.failed);
            setError(`${t.failed}: ${result.failed.join(", ")}`);
          } else {
            setText("");
            setError("");
          }
          reload((n) => n + 1);
        });
      }
      return h(
        "section",
        { className: "of-stack" },
        error && h("div", { role: "alert" }, error),
        h("input", { type: "search", "aria-label": t.search, placeholder: t.search, value: query, onChange: (e) => setQuery(e.target.value) }),
        h(
          "form",
          { className: "of-stack", onSubmit: send },
          h("strong", null, t.recipient),
          h("div", { className: "of-line" }, agents.map((agent) => h(
            "label",
            { key: agent.id },
            h("input", { type: "checkbox", checked: recipients.includes(agent.id), disabled: busy || !!replyTo, onChange: () => toggle(agent.id) }),
            agent.name
          ))),
          replyTo && h("button", { type: "button", onClick: () => setReplyTo(null) }, lang ? "\u53D6\u6D88\u56DE\u590D" : "Cancel reply"),
          h("textarea", { "aria-label": t.message, rows: 3, maxLength: 32e3, disabled: busy, value: text, onChange: (e) => setText(e.target.value) }),
          h("button", { disabled: busy || !text.trim() || !available || !data?.sessionId }, replyTo ? t.reply : recipients.length > 1 ? t.broadcast : t.send)
        ),
        handoffs.length > 0 && /* @__PURE__ */ h("details", { open: true }, /* @__PURE__ */ h("summary", null, lang ? "\u8FD1\u671F\u4EA4\u63A5" : "Recent handoffs", " (", handoffs.length, ")"), handoffs.slice().reverse().map((row) => /* @__PURE__ */ h("div", { className: "of-line", key: row.id }, /* @__PURE__ */ h("time", null, new Date(row.ts).toLocaleString()), /* @__PURE__ */ h("span", null, names.get(row.from), " \u2192 ", names.get(row.to)), /* @__PURE__ */ h("span", null, row.kind === "agent-message" ? lang ? "\u4EE3\u7406\u6D88\u606F" : "Agent message" : lang ? "\u8FD0\u884C\u7ED3\u675F\u901A\u77E5" : "Run ended notice"), /* @__PURE__ */ h("button", { onClick: () => openSession(row.to) }, lang ? "\u6253\u5F00\u6536\u4EF6\u4EBA\u4F1A\u8BDD" : "Open recipient conversation")))),
        !threads.size && !handoffs.length && h("p", null, t.empty),
        [...threads.entries()].reverse().map(([id, thread]) => h(
          "article",
          { key: id, className: "of-stack" },
          thread.map((message) => h("div", { key: message.id }, h("small", null, `${message.from === "user" ? lang ? "\u4F60" : "You" : message.from} \u2192 ${agents.find((a) => a.id === message.to)?.name || message.to} \xB7 ${new Date(message.ts).toLocaleString()}`), h("p", null, message.text))),
          [...new Set(thread.map((m) => m.to))].map((to) => {
            const last = thread.findLast((m) => m.to === to && m.threadId);
            const agent = agents.find((a) => a.id === to);
            return last && agent && h("button", { key: to, type: "button", disabled: busy, onClick: () => {
              setReplyTo(last.id);
              setRecipients([to]);
            } }, `${t.reply}: ${agent.name}`);
          })
        ))
      );
    };
  }

  // Limits.jsx
  function makeLimits(React) {
    const h = React.createElement;
    return function Limits({ data, selected, lang, submit, api: api2, busy }) {
      const [limit, setLimit] = React.useState(null);
      const [tokens, setTokens] = React.useState("");
      const [loading, setLoading] = React.useState(false);
      const [error, setError] = React.useState("");
      const [budget, setBudget] = React.useState("");
      const [errors, setErrors] = React.useState("");
      const guard = selected?.guard;
      const labels3 = lang ? {
        title: "\u7528\u91CF\u63D0\u9192",
        window: "\u5F53\u524D\u4EE3\u7406\u6700\u8FD1\u4E00\u8F6E\u7528\u91CF",
        threshold: "\u6BCF\u8F6E\u4EE4\u724C\u63D0\u9192\u9608\u503C",
        save: "\u4FDD\u5B58\u63D0\u9192",
        disable: "\u5173\u95ED\u63D0\u9192",
        on: "\u5DF2\u542F\u7528\u63D0\u9192",
        off: "\u672A\u542F\u7528\u63D0\u9192",
        failed: "\u65E0\u6CD5\u8BFB\u53D6\u63D0\u9192\u8BBE\u7F6E\u3002\u8BF7\u91CD\u8BD5\u3002"
      } : {
        title: "Usage alerts",
        window: "Latest reported request tokens",
        threshold: "Alert at this many tokens per request (does not stop work)",
        save: "Save alert",
        disable: "Disable alert",
        on: "Alert enabled",
        off: "Alert disabled",
        failed: "Could not load alert settings. Try again."
      };
      const sessionId = data?.sessionId;
      const agentId = selected?.id;
      React.useEffect(() => {
        if (!sessionId || !agentId) {
          setLimit(null);
          setTokens("");
          return;
        }
        let alive = true;
        setLoading(true);
        setError("");
        api2("limits", { sessionId, agentId, action: "list" }).then((result) => {
          if (!alive) return;
          setLimit(result.limit ?? null);
          setTokens(result.limit ? String(result.limit.tokensPerTurn) : "");
        }).catch(() => {
          if (alive) setError(labels3.failed);
        }).finally(() => {
          if (alive) setLoading(false);
        });
        return () => {
          alive = false;
        };
      }, [sessionId, agentId]);
      const save = (event) => {
        event.preventDefault();
        const amount = Number(tokens);
        if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1e8) {
          setError(lang ? "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u6B63\u6574\u6570\u4EE4\u724C\u6570\u3002" : "Enter a valid positive whole-number token count.");
          return;
        }
        submit("limits", { agentId, action: "set", tokensPerTurn: amount }, () => setLimit({ enabled: true, tokensPerTurn: amount }));
      };
      const disable = () => submit("limits", { agentId, action: "disable" }, () => {
        setLimit(null);
        setTokens("");
      });
      if (!sessionId || !agentId) return h("section", { className: "of-stack", "aria-label": labels3.title }, labels3.title);
      return h(
        "section",
        { className: "of-stack", "aria-label": labels3.title },
        h("strong", null, labels3.title),
        h("small", null, `${labels3.window}: ${selected.tokens ?? "\u2014"}`),
        h("p", { role: "status" }, loading ? "\u2026" : limit ? labels3.on : labels3.off),
        h(
          "form",
          { className: "of-line", onSubmit: save },
          h(
            "label",
            null,
            labels3.threshold,
            h("input", { type: "number", min: 1, max: 1e8, step: 1, value: tokens, disabled: busy || loading, onChange: (event) => setTokens(event.target.value) })
          ),
          h("button", { type: "submit", disabled: busy || loading }, labels3.save),
          limit && h("button", { type: "button", disabled: busy || loading, onClick: disable }, labels3.disable)
        ),
        error && h("div", { role: "alert" }, error),
        selected.parentId === sessionId ? /* @__PURE__ */ h("article", null, /* @__PURE__ */ h("strong", null, lang ? "\u4E34\u65F6\u8FD0\u884C\u9650\u5236" : "Temporary step guard", " \xB7 ", selected.name), /* @__PURE__ */ h("small", null, lang ? "\u4EC5\u7EDF\u8BA1\u542F\u7528\u540E\u7684\u7528\u91CF\u3002\u8FBE\u5230\u9650\u5236\u540E\u963B\u6B62\u4E0B\u4E00\u6B65\uFF0C\u4E0D\u4E2D\u65AD\u5F53\u524D\u8BF7\u6C42\u3002\u91CD\u65B0\u52A0\u8F7D\u63D2\u4EF6\u6216\u4F1A\u8BDD\u540E\u5931\u6548\u3002" : "Counts from activation. Stops the next step, not an in-flight request. Ends on plugin or session reload."), guard ? /* @__PURE__ */ h(React.Fragment, null, /* @__PURE__ */ h("span", { role: "status" }, guard.reason ? lang ? "\u5DF2\u89E6\u53D1\u9650\u5236" : "Guard triggered" : lang ? "\u6B63\u5728\u76D1\u63A7" : "Monitoring"), guard.budget && /* @__PURE__ */ h("span", null, lang ? "\u5DF2\u62A5\u544A\u4EE4\u724C" : "Reported tokens", ": ", guard.used, " / ", guard.budget), guard.maxErrors && /* @__PURE__ */ h("span", null, lang ? "\u8FDE\u7EED\u5DE5\u5177\u9519\u8BEF" : "Consecutive tool errors", ": ", guard.errors, " / ", guard.maxErrors), guard.unmetered > 0 && /* @__PURE__ */ h("small", null, lang ? "\u65E0\u7528\u91CF\u6570\u636E\u7684\u8BF7\u6C42" : "Attempts without usage data", ": ", guard.unmetered), /* @__PURE__ */ h("button", { disabled: busy, onClick: () => submit("guard", { agentId, action: "release" }) }, lang ? "\u89E3\u9664\u9650\u5236\uFF0C\u4E0D\u91CD\u53D1\u4EFB\u52A1" : "Release guard without resending")) : /* @__PURE__ */ h("form", { className: "of-stack", onSubmit: (event) => {
          event.preventDefault();
          submit("guard", { agentId, action: "arm", budget: budget ? Number(budget) : null, maxErrors: errors ? Number(errors) : null });
        } }, /* @__PURE__ */ h("label", null, lang ? "\u7D2F\u8BA1\u4EE4\u724C\u9884\u7B97" : "Reported token budget", /* @__PURE__ */ h("input", { type: "number", min: 1, max: 1e8, value: budget, onChange: (e) => setBudget(e.target.value) })), /* @__PURE__ */ h("label", null, lang ? "\u8FDE\u7EED\u5DE5\u5177\u9519\u8BEF\u9650\u5236" : "Consecutive tool error limit", /* @__PURE__ */ h("input", { type: "number", min: 1, max: 100, value: errors, onChange: (e) => setErrors(e.target.value) })), /* @__PURE__ */ h("button", { disabled: busy || !budget && !errors }, lang ? "\u542F\u7528\u9650\u5236" : "Start guard"))) : /* @__PURE__ */ h("small", null, lang ? "\u8BF7\u5728\u7236\u4F1A\u8BDD\u4E2D\u9009\u62E9\u76F4\u5C5E\u5B50\u4EE3\u7406\u4EE5\u7BA1\u7406\u8FD0\u884C\u9650\u5236\u3002" : "Select a direct child from its parent session to manage step guards.")
      );
    };
  }

  // links.js
  var normalize = (title) => title.trim().normalize("NFKC").toLowerCase();
  function noteLinks(notes, current) {
    const titles = /* @__PURE__ */ new Map();
    for (const note of notes) {
      const key2 = normalize(note.title);
      titles.set(key2, titles.has(key2) ? null : note);
    }
    const links = (text) => new Set(Array.from(text.matchAll(/\[\[([^\[\]\r\n]{1,120})\]\]/g), (match) => normalize(match[1])).filter(Boolean));
    const outgoing = [], unresolved = [];
    for (const key2 of links(current.text)) {
      const target = titles.get(key2);
      if (!target) unresolved.push(key2);
      else if (target.id !== current.id) outgoing.push(target);
    }
    const key = normalize(current.title);
    const incoming = current.id && titles.get(key)?.id === current.id ? notes.filter((note) => note.id !== current.id && links(note.text).has(key)) : [];
    return { outgoing, incoming, unresolved };
  }

  // locale/en.json
  var en_default = {
    meta: { title: "Office Floor", description: "Inspect live agents, send messages, move tasks and search workspace notes. The map uses separately licensed local artwork." },
    panelLabel: "Office Floor",
    title: "Office Floor",
    subtitle: "Live agents & subagents at their desks",
    refresh: "Refresh",
    empty: "No active agents right now. Start a session or spawn a subagent to populate the floor.",
    sendPlaceholder: "Send a message to this agent...",
    send: "Send",
    sending: "Sending...",
    statusRunning: "Working",
    statusIdle: "Idle",
    statusWaiting: "Waiting",
    roleLead: "Manager (Lead)",
    roleSubagent: "Subagent"
  };

  // locale/zh.json
  var zh_default = {
    meta: { title: "\u529E\u516C\u5BA4", description: "\u67E5\u770B\u4EE3\u7406\u72B6\u6001\u3001\u53D1\u9001\u6D88\u606F\u3001\u7BA1\u7406\u4EFB\u52A1\u5E76\u641C\u7D22\u5DE5\u4F5C\u533A\u7B14\u8BB0\u3002\u5730\u56FE\u4F7F\u7528\u5355\u72EC\u6388\u6743\u7684\u672C\u5730\u7D20\u6750\u3002" },
    panelLabel: "\u529E\u516C\u5BA4",
    title: "\u529E\u516C\u5BA4\u5E73\u9762\u56FE",
    subtitle: "\u5B9E\u65F6\u67E5\u770B\u4E3B\u4EE3\u7406\u4E0E\u5B50\u4EE3\u7406\u7684\u5DE5\u4F5C\u72B6\u6001",
    refresh: "\u5237\u65B0",
    empty: "\u5F53\u524D\u6CA1\u6709\u6D3B\u8DC3\u4EE3\u7406\u3002\u5F00\u59CB\u4F1A\u8BDD\u6216\u521B\u5EFA\u5B50\u4EE3\u7406\u540E\u5373\u53EF\u5728\u529E\u516C\u5BA4\u770B\u5230\u5B83\u4EEC\u3002",
    sendPlaceholder: "\u7ED9\u8BE5\u4EE3\u7406\u53D1\u9001\u6D88\u606F...",
    send: "\u53D1\u9001",
    sending: "\u53D1\u9001\u4E2D...",
    statusRunning: "\u5DE5\u4F5C\u4E2D",
    statusIdle: "\u7A7A\u95F2",
    statusWaiting: "\u7B49\u5F85\u4E2D",
    roleLead: "\u4E3B\u7BA1 (Lead)",
    roleSubagent: "\u5B50\u4EE3\u7406"
  };

  // office.css
  var office_default = ".of-root { container-type:inline-size; display:flex; flex-direction:column; gap:14px; padding:clamp(10px,2vw,24px); box-sizing:border-box; height:100%; min-width:0; overflow:auto; font:14px/1.5 var(--dsw-font-family); overflow-wrap:anywhere; --line:1px solid color-mix(in srgb,currentColor 24%,transparent); --wash:color-mix(in srgb,currentColor 7%,transparent) }\n.of-root * { min-width:0; box-sizing:border-box }\n.of-root > * { flex-shrink:0 }\n.of-root :is(header,nav,footer,.of-line) { display:flex; align-items:center; gap:6px; flex-wrap:wrap }\n.of-root h2 { font-size:19px; margin:0 auto 0 0 }\n.of-root :is(button,input,select,textarea) { background:transparent; color:inherit; font:inherit; border:var(--line); border-radius:var(--dsw-radius-sm); padding:7px 10px; max-width:100%; min-height:36px }\n.of-root option { background:Canvas; color:CanvasText }\n.of-root :is(button,select,summary) { cursor:pointer }\n.of-root button:hover,.of-root button[aria-pressed=true] { background:var(--wash) }\n.of-root button[aria-pressed=true] { border-color:currentColor; font-weight:600 }\n.of-root :focus-visible { outline:2px solid currentColor; outline-offset:2px }\n.of-root button:disabled { opacity:.5; cursor:not-allowed }\n.of-root textarea { resize:vertical }\n.of-root :is(small,footer) { font-size:13px }\n.of-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(250px,28%); gap:20px; flex:1 0 auto; align-items:start }\n.of-map { align-self:stretch; display:grid; grid-template-rows:minmax(240px,1fr) auto; gap:8px; align-items:center; min-height: min(60vh,65cqw) }\n.of-map canvas { width:100%; height:100%; min-height:0; max-height:78vh; image-rendering:pixelated }\n.of-notes { grid-template-columns:minmax(240px,28%) minmax(0,1fr) }\n.of-notes section { max-height:55vh; overflow:auto; padding:4px }\n.of-notes section > * { flex-shrink:0 }\n.of-map a { color:inherit; text-decoration:underline }\n.of-map button { margin-left:auto }\n.of-stack,.of-root article { display:flex; flex-direction:column; gap:10px }\n.of-root article { border:var(--line); border-radius:var(--dsw-radius-sm); padding:12px }\n.of-root p { white-space:pre-wrap; margin:0 }\n.of-root details p { max-height:28vh; overflow:auto; padding:8px 0 }\n.of-root .of-row { display:grid; grid-template-columns:1fr 2fr 1fr 1fr 1fr; align-items:center; gap:10px; text-align:start; padding:14px }\n.of-board { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px }\n.of-line input { flex:1 1 220px }\n.of-line select { max-width:min(100%,260px) }\n.of-workspace small { flex:1 1 240px }\n.of-root label { display:flex; align-items:center; flex-wrap:wrap; gap:8px }\n.of-root label :is(textarea,input:not([type=checkbox]),select) { flex:1 1 240px }\n.of-root input[type=checkbox] { min-height:0; width:18px; height:18px }\n.of-root .of-monitor { grid-template-columns:minmax(0,1fr) minmax(280px,40%) }\n.of-root .of-monitor .of-row { grid-template-columns:1fr 2fr 1fr 1fr }\n.of-root h3 { margin:0 }\n.of-root [role=alert] { border:var(--line); padding:10px; font-weight:600 }\n@container (max-width:800px) {\n  .of-grid,.of-root .of-monitor { grid-template-columns:1fr; align-content:start }\n  .of-root .of-monitor .of-row { grid-template-columns:1fr 1fr }\n  .of-notes section { max-height:30vh }\n  .of-map { min-height:0; grid-template-rows:auto auto }\n  .of-map canvas { height:auto; aspect-ratio:17/11 }\n  .of-board,.of-root .of-row { grid-template-columns:repeat(2,minmax(0,1fr)) }\n  .of-root :is(button,select,input) { min-height:44px }\n}\n@container (max-width:440px) { .of-board,.of-root .of-row { grid-template-columns:1fr } }\n";

  // office.jsx
  var base = "api/office-floor/";
  var tabs = ["floor", "roster", "monitor", "kanban", "hive", "memory", "automation", "limits"];
  var labels2 = {
    floor: ["Floor", "\u5E73\u9762\u56FE"],
    monitor: ["Monitor", "\u76D1\u63A7"],
    kanban: ["Kanban", "\u770B\u677F"],
    hive: ["Hive", "\u6D88\u606F"],
    memory: ["Memory", "\u8BB0\u5FC6"],
    roster: ["Roster", "\u82B1\u540D\u518C"],
    limits: ["Alerts", "\u63D0\u9192"],
    conversation: ["Open conversation", "\u6253\u5F00\u4F1A\u8BDD"],
    files: ["Files", "\u6587\u4EF6"],
    terminal: ["Terminal", "\u7EC8\u7AEF"],
    schedules: ["Schedules", "\u8BA1\u5212\u4EFB\u52A1"],
    plugins: ["Plugins", "\u63D2\u4EF6"],
    review: ["Review requests", "\u67E5\u770B\u8BF7\u6C42"],
    share: ["Copy note to agent draft", "\u590D\u5236\u7B14\u8BB0\u5230\u6D88\u606F\u8349\u7A3F"],
    manage: ["Brief the lead", "\u5411\u4E3B\u7BA1\u4EA4\u529E\u4EFB\u52A1"],
    delegate: ["Coordinate this request using the available Harness agents. Delegate only where useful and report the result.", "\u8BF7\u4F7F\u7528\u53EF\u7528\u7684\u4EE3\u7406\u534F\u8C03\u6B64\u8BF7\u6C42\uFF0C\u6309\u9700\u59D4\u6D3E\u5E76\u6C47\u62A5\u7ED3\u679C\u3002"],
    notes: ["Search notes", "\u641C\u7D22\u7B14\u8BB0"],
    create: ["New note", "\u65B0\u5EFA\u7B14\u8BB0"],
    save: ["Save note", "\u4FDD\u5B58\u7B14\u8BB0"],
    name: ["Title", "\u6807\u9898"],
    body: ["Note", "\u5185\u5BB9"],
    saved: ["Saved", "\u5DF2\u4FDD\u5B58"],
    discard: ["Discard unsaved changes?", "\u653E\u5F03\u672A\u4FDD\u5B58\u7684\u4FEE\u6539\uFF1F"],
    noNotes: ["No matches. Change the search or add a note.", "\u6CA1\u6709\u5339\u914D\u7684\u7B14\u8BB0\u3002\u8BF7\u66F4\u6539\u641C\u7D22\u6216\u6DFB\u52A0\u7B14\u8BB0\u3002"],
    loading: ["Loading office\u2026", "\u6B63\u5728\u52A0\u8F7D\u529E\u516C\u5BA4\u2026"],
    missing: ["Map unavailable. Check your local map and tilesets.", "\u5730\u56FE\u4E0D\u53EF\u7528\u3002\u8BF7\u68C0\u67E5\u672C\u5730\u5730\u56FE\u548C\u56FE\u5757\u3002"],
    agent: ["Agent", "\u4EE3\u7406"],
    usage: ["Last request tokens", "\u4E0A\u6B21\u8BF7\u6C42\u4EE4\u724C\u6570"],
    sent: ["Message accepted", "\u6D88\u606F\u5DF2\u63A5\u6536"],
    reply: ["Latest reply", "\u6700\u8FD1\u56DE\u590D"],
    art: ["Office art", "\u529E\u516C\u5BA4\u7F8E\u672F"],
    pause: ["Pause motion", "\u6682\u505C\u52A8\u753B"],
    play: ["Resume motion", "\u6062\u590D\u52A8\u753B"],
    retry: ["Retry", "\u91CD\u8BD5"],
    workspace: ["Open a session in a workspace first.", "\u8BF7\u5148\u6253\u5F00\u5DE5\u4F5C\u533A\u4E2D\u7684\u4F1A\u8BDD\u3002"],
    readError: ["Could not refresh the office", "\u65E0\u6CD5\u5237\u65B0\u529E\u516C\u5BA4"],
    pick: ["Select an agent here or in the roster", "\u5728\u56FE\u4E2D\u6216\u540D\u5355\u4E2D\u9009\u62E9\u4EE3\u7406"],
    standard: ["Standard floor", "\u6807\u51C6\u529E\u516C\u5BA4"],
    linkHelp: ["Type [[Note title]] to link notes. Links stay local and are not expanded in drafts.", "\u8F93\u5165 [[\u7B14\u8BB0\u6807\u9898]] \u521B\u5EFA\u672C\u5730\u94FE\u63A5\uFF0C\u8349\u7A3F\u4E0D\u4F1A\u81EA\u52A8\u5305\u542B\u94FE\u63A5\u5185\u5BB9\u3002"],
    outgoing: ["Linked notes", "\u94FE\u63A5\u7684\u7B14\u8BB0"],
    incoming: ["Referenced by", "\u5F15\u7528\u6B64\u7B14\u8BB0"],
    unresolved: ["Missing or duplicate titles", "\u6807\u9898\u4E0D\u5B58\u5728\u6216\u91CD\u590D"],
    recipient: ["Draft recipient", "\u8349\u7A3F\u6536\u4EF6\u4EBA"],
    automation: ["Automation", "\u81EA\u52A8\u5316"],
    deliveries: ["Recent deliveries", "\u6700\u8FD1\u6295\u9012"],
    next: ["Next delivery", "\u4E0B\u6B21\u6295\u9012"],
    scheduleScope: ["Schedules targeting a live session here or explicitly creating a session in this workspace. Manage them in Harness Schedules.", "\u663E\u793A\u76EE\u6807\u4E3A\u672C\u5DE5\u4F5C\u533A\u6D3B\u52A8\u4F1A\u8BDD\u6216\u5728\u8FD9\u91CC\u521B\u5EFA\u4F1A\u8BDD\u7684\u8BA1\u5212\u3002\u8BF7\u5728\u8BA1\u5212\u4EFB\u52A1\u4E2D\u7BA1\u7406\u3002"],
    noSchedules: ["No matching schedules. Open Schedules to create one.", "\u6CA1\u6709\u5339\u914D\u7684\u8BA1\u5212\u3002\u8BF7\u6253\u5F00\u8BA1\u5212\u4EFB\u52A1\u521B\u5EFA\u3002"],
    receipt: ["Delivered to the inbox, not necessarily completed. Only live local targets from the last 20 receipts are shown.", "\u4EC5\u663E\u793A\u6700\u8FD1 20 \u6761\u8BB0\u5F55\u4E2D\u672C\u5730\u6D3B\u52A8\u4F1A\u8BDD\u7684\u6536\u4EF6\u786E\u8BA4\uFF0C\u4E0D\u8868\u793A\u4EFB\u52A1\u5DF2\u5B8C\u6210\u3002"],
    noReceipts: ["No matching delivery receipts.", "\u6CA1\u6709\u5339\u914D\u7684\u6295\u9012\u8BB0\u5F55\u3002"],
    newSession: ["New session", "\u65B0\u4F1A\u8BDD"],
    active: ["Active", "\u542F\u7528"],
    paused: ["Paused", "\u5DF2\u6682\u505C"],
    ended: ["Ended", "\u5DF2\u7ED3\u675F"],
    queued: ["Queued or running", "\u5DF2\u6392\u961F\u6216\u8FD0\u884C\u4E2D"]
  };
  async function api(route, body, signal) {
    const response = await fetch(base + route, { signal, ...body && { method: "POST", headers: { "Content-Type": "application/json", "x-office-floor": "1" }, body: JSON.stringify(body) } });
    const result = response.headers.get("content-type")?.includes("application/json") && await response.json();
    if (!response.ok || !result || result.ok === false) throw new Error(result?.error || `HTTP ${response.status}`);
    return result;
  }
  function image(name) {
    const img = new Image();
    img.src = base + "assets/" + name + ".png";
    return img.decode().then(() => img);
  }
  window.__ModuleLoader__.load({
    id: "@local/dsh-office-floor",
    factory(require2) {
      const React = require2("react");
      const { createElement: h, useState, useEffect, useRef, useCallback } = React;
      const Board = makeBoard(React), Monitor = makeMonitor(React), Roster = makeRoster(React), Hive = makeHive(React), Limits = makeLimits(React);
      function Portrait({ agent }) {
        const ref = useRef(null);
        useEffect(() => drawPortrait(ref.current.getContext("2d"), agent, 96), [agent.id, agent.role]);
        return /* @__PURE__ */ h("canvas", { ref, width: 96, height: 96, "aria-hidden": "true", style: { width: 48, height: 48, imageRendering: "pixelated" } });
      }
      function Floor({ agents, selected, choose, interiors, hasMap, t, messages, tasks }) {
        const canvas = useRef(null), hits = useRef([]);
        const [paused, pause] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
        const [scene, setScene] = useState(null), [attempt, retry] = useState(0);
        const start = Math.floor(Math.max(0, agents.indexOf(selected)) / 17) * 17;
        useEffect(() => {
          if (!hasMap) {
            setScene(() => createFallbackScene());
            return;
          }
          const controller = new AbortController();
          setScene(null);
          Promise.all([api("assets/office.tmj", null, controller.signal), image("a5-office-floors-walls"), image("office-tileset"), interiors ? image("interiors") : null]).then((args) => {
            if (!controller.signal.aborted) {
              const draw = createOfficeScene(...args);
              setScene(() => draw);
            }
          }).catch(() => {
            if (!controller.signal.aborted) setScene(false);
          });
          return () => controller.abort();
        }, [hasMap, interiors, attempt]);
        useEffect(() => {
          if (!scene) return;
          const el = canvas.current, ctx = el.getContext("2d");
          const page = agents.slice(start, start + 17);
          let frame, last = -Infinity;
          function draw(now) {
            if (now - last >= 50) {
              last = now;
              const { width: w, height: h2 } = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
              if (el.width !== Math.round(w * dpr)) el.width = Math.round(w * dpr);
              if (el.height !== Math.round(h2 * dpr)) el.height = Math.round(h2 * dpr);
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              hits.current = scene(ctx, w, h2, now, page, selected?.id, paused, { messages, tasks }).reverse();
            }
            if (!paused && page.length) frame = requestAnimationFrame(draw);
          }
          const resize = new ResizeObserver(() => {
            cancelAnimationFrame(frame);
            last = -Infinity;
            draw(performance.now());
          });
          resize.observe(el);
          return () => {
            resize.disconnect();
            cancelAnimationFrame(frame);
          };
        }, [scene, agents, selected, paused, messages, tasks]);
        function pick(event) {
          const { left, top } = canvas.current.getBoundingClientRect();
          const hit = hits.current.find(({ x, y, w, h: h2 }) => event.clientX >= left + x && event.clientX <= left + x + w && event.clientY >= top + y && event.clientY <= top + y + h2);
          if (event.type === "pointermove") event.currentTarget.style.cursor = hit ? "pointer" : "default";
          else if (hit) choose(hit.id);
        }
        return /* @__PURE__ */ h("section", { className: "of-map" }, scene ? /* @__PURE__ */ h("canvas", { ref: canvas, "aria-label": t("floor"), onClick: pick, onPointerMove: pick }) : /* @__PURE__ */ h("div", { role: "status" }, scene === false ? /* @__PURE__ */ h(React.Fragment, null, t("missing"), " ", /* @__PURE__ */ h("button", { onClick: () => retry(attempt + 1) }, t("retry"))) : t("loading")), /* @__PURE__ */ h("footer", null, scene && agents.length > 0 && /* @__PURE__ */ h("span", null, t("pick"), " \xB7 ", start + 1, "\u2013", Math.min(start + 17, agents.length), " / ", agents.length), hasMap ? /* @__PURE__ */ h("span", null, t("art"), ": ", /* @__PURE__ */ h("a", { href: "https://limezu.itch.io/", target: "_blank", rel: "noreferrer" }, "LimeZu")) : t("standard"), scene && agents.length > 0 && /* @__PURE__ */ h("button", { onClick: () => pause(!paused) }, t(paused ? "play" : "pause"))));
      }
      function Automation({ data, t, openSession }) {
        const [items, list] = useState(null), [id, select] = useState(null), [records, history] = useState(null);
        const [error, fail] = useState(""), [retry, refresh] = useState(0);
        useEffect(() => {
          const controller = new AbortController();
          const { signal } = controller;
          const load = async () => {
            try {
              const sessionId = data.sessionId;
              const result = await api("automation", { sessionId }, signal);
              if (signal.aborted) return;
              list(result.items);
              if (id && result.items.some((item) => item.id === id)) {
                const page = await api("automation", { sessionId, id }, signal);
                if (!signal.aborted) history(page.records);
              } else if (id) select(null);
              if (!signal.aborted) fail("");
            } catch (e) {
              if (!signal.aborted) fail(e.message);
            }
          };
          load();
          return () => controller.abort();
        }, [data.sessionId, id, retry]);
        const name = (key) => data.agents.find((a) => a.id === key)?.name || key;
        const date = (time) => new Date(time).toLocaleString();
        return /* @__PURE__ */ h("section", { className: "of-stack" }, /* @__PURE__ */ h("div", { className: "of-line" }, /* @__PURE__ */ h("span", null, t("scheduleScope")), /* @__PURE__ */ h("button", { onClick: () => refresh(retry + 1) }, t(error ? "retry" : "refresh"))), error ? /* @__PURE__ */ h("p", { role: "alert" }, error) : !items ? /* @__PURE__ */ h("p", { role: "status" }, t("loading")) : !items.length ? /* @__PURE__ */ h("p", null, t("noSchedules")) : items.map((item) => /* @__PURE__ */ h("article", { key: item.id }, /* @__PURE__ */ h("strong", null, item.title), /* @__PURE__ */ h("span", null, item.agentId ? name(item.agentId) : t("newSession"), " \xB7 ", item.kind, " \xB7 ", t(item.status), item.active && ` \xB7 ${t("queued")}`), item.scheduledAt && /* @__PURE__ */ h("span", null, t("next"), ": ", date(item.scheduledAt)), /* @__PURE__ */ h("button", { "aria-expanded": item.id === id, onClick: () => {
          history(null);
          select(item.id === id ? null : item.id);
        } }, t("deliveries")), item.id === id && /* @__PURE__ */ h(React.Fragment, null, /* @__PURE__ */ h("small", null, t("receipt")), !records ? t("loading") : !records.length ? t("noReceipts") : records.map((r, i) => /* @__PURE__ */ h("div", { className: "of-line", key: i }, /* @__PURE__ */ h("time", { dateTime: r.deliveredAt }, date(r.deliveredAt)), /* @__PURE__ */ h("button", { onClick: () => openSession(r.targetSessionId) }, t("conversation"), ": ", name(r.targetSessionId))))))));
      }
      function Notes({ sessionId, t, visible, share, agents, selected }) {
        const [recipient, setRecipient] = useState("");
        const [notes, list] = useState(null), [query, search] = useState(""), [note, edit] = useState({ title: "", text: "" });
        const [error, fail] = useState(""), [busy, wait] = useState(false), [saved, mark] = useState(false);
        const original = notes?.find((n) => n.id === note.id);
        const dirty = note.title !== (original?.title ?? "") || note.text !== (original?.text ?? "");
        const found = notes?.filter((n) => (n.title + "\n" + n.text).toLowerCase().includes(query.trim().toLowerCase()));
        async function load() {
          fail("");
          try {
            list((await api("memory", { action: "list", sessionId })).notes);
          } catch (e) {
            fail(e.message);
          }
        }
        useEffect(() => {
          if (visible) {
            load();
            setRecipient(selected?.id || "");
          }
        }, [visible, sessionId]);
        function open(next) {
          if (!dirty || confirm(t("discard"))) {
            edit(next);
            mark(false);
          }
        }
        async function save(e) {
          e.preventDefault();
          wait(true);
          fail("");
          try {
            const result = await api("memory", { ...note, action: "save", sessionId });
            list(result.notes);
            edit(result.notes[0]);
            mark(true);
            search("");
          } catch (e2) {
            fail(e2.message);
          } finally {
            wait(false);
          }
        }
        if (!visible) return null;
        const target = agents.find((a) => a.id === recipient);
        const links = noteLinks(notes || [], note);
        return /* @__PURE__ */ h("div", { className: "of-grid of-notes" }, /* @__PURE__ */ h("section", { className: "of-stack" }, /* @__PURE__ */ h("input", { type: "search", "aria-label": t("notes"), placeholder: t("notes"), value: query, onChange: (e) => search(e.target.value) }), /* @__PURE__ */ h("button", { disabled: busy, onClick: () => open({ title: "", text: "" }) }, t("create")), found?.map((n) => /* @__PURE__ */ h("button", { key: n.id, disabled: busy, "aria-pressed": note.id === n.id, onClick: () => open(n) }, n.title)), !notes && !error && t("loading"), found?.length === 0 && t("noNotes")), /* @__PURE__ */ h("form", { className: "of-stack", onSubmit: save }, error && /* @__PURE__ */ h("div", { role: "alert" }, error, " ", /* @__PURE__ */ h("button", { type: "button", onClick: load }, t("refresh"))), /* @__PURE__ */ h("input", { "aria-label": t("name"), placeholder: t("name"), disabled: busy, maxLength: 120, value: note.title, onChange: (e) => {
          edit({ ...note, title: e.target.value });
          mark(false);
        } }), /* @__PURE__ */ h("textarea", { "aria-label": t("body"), disabled: busy, rows: 14, maxLength: 32768, value: note.text, onChange: (e) => {
          edit({ ...note, text: e.target.value });
          mark(false);
        } }), /* @__PURE__ */ h("button", { disabled: !notes || busy || !dirty || !note.title.trim() }, saved ? t("saved") : t("save")), /* @__PURE__ */ h("small", null, t("linkHelp")), ["outgoing", "incoming"].map((key) => links[key].length > 0 && /* @__PURE__ */ h("div", { key, className: "of-line" }, t(key), ": ", links[key].map((n) => /* @__PURE__ */ h("button", { key: n.id, type: "button", disabled: busy, onClick: () => open(n) }, n.title)))), links.unresolved.length > 0 && /* @__PURE__ */ h("small", null, t("unresolved"), ": ", links.unresolved.join(", ")), /* @__PURE__ */ h("label", null, t("recipient"), /* @__PURE__ */ h("select", { value: target?.id || "", onChange: (e) => setRecipient(e.target.value) }, !target && /* @__PURE__ */ h("option", { value: "" }, t("agent")), agents.map((a) => /* @__PURE__ */ h("option", { key: a.id, value: a.id }, a.name, " \xB7 ", a.id.slice(0, 8))))), /* @__PURE__ */ h("button", { type: "button", disabled: !target || !note.text.trim() || busy, onClick: () => share(target, `${note.title}
${note.text}`) }, t("share"))));
      }
      function Office({ sessionId, t, lang, openSession, navigate, openTab, pickOffice, offices, officeError, loadOffices, changeModel }) {
        const [data, setData] = useState(null), [tab, show] = useState("floor"), [id, select] = useState(null);
        const [drafts, draft] = useState({}), [busy, wait] = useState(false);
        const [error, fail] = useState(""), [offline, disconnect] = useState(""), [notice, notify] = useState("");
        const current = useRef(null);
        const refresh = useCallback(async () => {
          current.current?.abort();
          const request = current.current = new AbortController();
          try {
            const state = await api("state" + (sessionId ? "?sessionId=" + encodeURIComponent(sessionId) : ""), null, request.signal);
            if (!request.signal.aborted) {
              setData(state);
              disconnect("");
            }
          } catch (e) {
            if (!request.signal.aborted) disconnect(e.message);
          } finally {
            if (current.current === request) current.current = null;
          }
        }, [sessionId]);
        useEffect(() => {
          refresh();
          const timer = setInterval(() => {
            if (!document.hidden && !current.current) refresh();
          }, 3e3);
          return () => {
            clearInterval(timer);
            current.current?.abort();
          };
        }, [refresh]);
        const { agents = [], tasks = [], messages = [], handoffs = [] } = data || {};
        const [seen, setSeen] = useState(null);
        useEffect(() => {
          if (data && (tab === "hive" || seen?.sessionId !== data.sessionId)) {
            setSeen({ sessionId: data.sessionId, ids: new Set(handoffs.map((row) => row.id)) });
          }
        }, [tab, data]);
        const unread = seen?.sessionId === data?.sessionId && seen && tab !== "hive" ? handoffs.filter((row) => !seen.ids.has(row.id)).length : 0;
        const selected = agents.find((a) => a.id === (id ?? data.sessionId));
        const lead = agents.find((a) => a.id === data.sessionId && a.role === "lead") || agents.find((a) => a.id === selected?.parentId && a.role === "lead");
        const pending = agents.filter((a) => a.approvals?.length);
        const text = drafts[selected?.id] || "";
        const status = (a) => t({ running: "statusRunning", waiting: "statusWaiting", idle: "statusIdle" }[a.status]) || a.status;
        const choose = (key) => {
          select(key);
          notify("");
          show("floor");
        };
        async function submit(route, body, done) {
          if (busy) return;
          wait(true);
          fail("");
          notify("");
          try {
            const result = await api(route, { ...body, sessionId: data.sessionId });
            await done?.(result);
            if (result.warning) notify(result.warning);
            await refresh();
          } catch (e) {
            fail(e.message);
          } finally {
            wait(false);
          }
        }
        function append(agent, value) {
          draft((old) => ({ ...old, [agent.id]: [old[agent.id], value].filter(Boolean).join("\n\n") }));
          choose(agent.id);
        }
        const shared = { data, selected, submit, lang, busy, choose, api, openSession };
        const roster = /* @__PURE__ */ h("select", { "aria-label": t("agent"), value: selected?.id || "", onChange: (e) => select(e.target.value) }, !selected && /* @__PURE__ */ h("option", { value: "", disabled: true }, lang ? "\u8BF7\u9009\u62E9\u4EE3\u7406" : "Choose an agent"), agents.map((a) => /* @__PURE__ */ h("option", { key: a.id, value: a.id }, a.name, " \xB7 ", status(a), " \xB7 ", a.title)));
        return /* @__PURE__ */ h("div", { className: "of-root" }, /* @__PURE__ */ h("style", null, office_default), /* @__PURE__ */ h("header", null, /* @__PURE__ */ h("h2", null, t("title")), /* @__PURE__ */ h("nav", null, tabs.map((key) => /* @__PURE__ */ h("button", { key, disabled: busy || !data?.sessionId && key !== "floor", "aria-pressed": tab === key, onClick: () => show(key) }, t(key), key === "hive" && unread > 0 && ` (${unread})`))), /* @__PURE__ */ h("button", { onClick: () => {
          refresh();
          loadOffices();
        } }, t("refresh"))), /* @__PURE__ */ h("label", null, lang ? "\u5DE5\u4F5C\u533A\u548C\u4E3B\u4F1A\u8BDD" : "Workspace and lead", /* @__PURE__ */ h("select", { disabled: busy, value: sessionId || "", onChange: (e) => {
          if (confirm(lang ? "\u5207\u6362\u4F1A\u8BDD\u5C06\u5173\u95ED\u5F53\u524D\u9762\u677F\u5E76\u4E22\u5F03\u672A\u4FDD\u5B58\u7684\u8349\u7A3F\u3002\u7EE7\u7EED\uFF1F" : "Switch sessions and discard unsaved Office Floor drafts?")) pickOffice(e.target.value);
        } }, !offices.some((o) => o.id === sessionId) && /* @__PURE__ */ h("option", { value: sessionId || "", disabled: true }, sessionId || (lang ? "\u8BF7\u9009\u62E9\u4F1A\u8BDD" : "Choose a live session")), offices.map((o) => /* @__PURE__ */ h("option", { key: o.id, value: o.id }, o.cwd, " \xB7 ", o.title, " \xB7 ", o.id.slice(0, 8))))), officeError && /* @__PURE__ */ h("div", { role: "alert" }, officeError), offline && /* @__PURE__ */ h("div", { role: "alert" }, t("readError"), ": ", offline), error && /* @__PURE__ */ h("div", { role: "alert" }, error), notice && /* @__PURE__ */ h("div", { role: "status" }, notice), !data ? !offline && t("loading") : /* @__PURE__ */ h(React.Fragment, null, /* @__PURE__ */ h("div", { className: "of-line of-workspace" }, /* @__PURE__ */ h("small", null, data.hiveDir || t("workspace")), sessionId && openTab && ["files", "terminal"].map((kind) => /* @__PURE__ */ h("button", { key: kind, onClick: () => {
          try {
            openTab(kind);
          } catch (e) {
            fail(e.message);
          }
        } }, t(kind))), ["schedules", "plugins"].map((key) => /* @__PURE__ */ h("button", { key, onClick: () => {
          try {
            navigate(key);
          } catch (e) {
            fail(e.message);
          }
        } }, t(key)))), pending.length > 0 && /* @__PURE__ */ h("div", { className: "of-line" }, t("review"), ": ", pending.map((a) => /* @__PURE__ */ h("button", { key: a.id, onClick: () => openSession(a.id) }, a.name, " (", a.approvals.length, ")"))), agents.filter((a) => a.guard?.reason).map((a) => /* @__PURE__ */ h("div", { key: a.id, className: "of-line", role: "status" }, a.name, " \xB7 ", a.guard.reason === "tokens" ? lang ? "\u5DF2\u8FBE\u5230\u4EE4\u724C\u9884\u7B97" : "Token budget reached" : lang ? "\u5DF2\u8FBE\u5230\u5DE5\u5177\u9519\u8BEF\u9650\u5236" : "Tool error limit reached", a.parentId === data.sessionId ? /* @__PURE__ */ h("button", { onClick: () => {
          select(a.id);
          show("limits");
        } }, t("limits")) : /* @__PURE__ */ h("button", { onClick: () => openSession(a.parentId) }, lang ? "\u6253\u5F00\u7236\u4F1A\u8BDD" : "Open parent session"))), data.alerts === null && /* @__PURE__ */ h("div", { role: "alert" }, lang ? "\u65E0\u6CD5\u8BFB\u53D6\u7528\u91CF\u63D0\u9192\u3002" : "Cannot read usage alerts."), data.alerts?.length > 0 && /* @__PURE__ */ h("div", { className: "of-line", role: "status" }, lang ? "\u5DF2\u8FBE\u5230\u5355\u6B21\u8BF7\u6C42\u9608\u503C" : "Request token threshold reached", ": ", agents.filter((a) => data.alerts.includes(a.id)).map((a) => /* @__PURE__ */ h("button", { key: a.id, onClick: () => {
          select(a.id);
          show("limits");
        } }, a.name, " \xB7 ", a.tokens))), tab === "floor" && /* @__PURE__ */ h("div", { className: "of-grid" }, /* @__PURE__ */ h(Floor, { agents, selected, choose, hasMap: data.hasMap, interiors: data.hasInteriors, t, messages: [...messages, ...handoffs.filter((row) => row.kind === "agent-message")], tasks }), /* @__PURE__ */ h("aside", { className: "of-stack" }, agents.length > 0 && roster, selected ? /* @__PURE__ */ h(React.Fragment, null, /* @__PURE__ */ h("div", { className: "of-line" }, /* @__PURE__ */ h(Portrait, { agent: selected }), /* @__PURE__ */ h("strong", { style: { flex: 1 } }, selected.title)), /* @__PURE__ */ h("span", null, t(selected.role === "lead" ? "roleLead" : "roleSubagent"), " \xB7 ", status(selected)), /* @__PURE__ */ h("small", null, selected.model, " ", selected.tokens != null && `${t("usage")}: ${selected.tokens}`), selected.tool && /* @__PURE__ */ h("small", null, selected.tool), /* @__PURE__ */ h("button", { onClick: () => openSession(selected.id) }, t("conversation")), lead && /* @__PURE__ */ h("button", { onClick: () => append(lead, t("delegate") + "\n") }, t("manage"), ": ", lead.name), selected.reply && /* @__PURE__ */ h("details", { open: true }, /* @__PURE__ */ h("summary", null, t("reply")), /* @__PURE__ */ h("p", null, selected.reply)), /* @__PURE__ */ h("form", { className: "of-stack", onSubmit: (e) => {
          e.preventDefault();
          submit("send", { agentId: selected.id, text: text.trim() }, () => {
            draft((old) => ({ ...old, [selected.id]: "" }));
            notify(t("sent") + ": " + selected.name);
          });
        } }, /* @__PURE__ */ h("textarea", { "aria-label": t("sendPlaceholder"), rows: 4, disabled: busy, placeholder: t("sendPlaceholder"), value: text, onChange: (e) => draft({ ...drafts, [selected.id]: e.target.value }) }), text.length > 32e3 && /* @__PURE__ */ h("small", { role: "alert" }, text.length, " / 32000"), /* @__PURE__ */ h("button", { disabled: busy || !text.trim() || text.length > 32e3 || !!offline }, t("send")))) : agents.length ? lang ? "\u8BE5\u4EE3\u7406\u5DF2\u79BB\u7EBF\u3002\u8BF7\u9009\u62E9\u5176\u4ED6\u4EE3\u7406\u3002" : "That agent is no longer on this floor. Choose another agent." : t("empty"))), data.sessionId && /* @__PURE__ */ h(React.Fragment, { key: data.sessionId }, tab === "monitor" && /* @__PURE__ */ h(Monitor, { ...shared }), tab === "kanban" && /* @__PURE__ */ h(Board, { ...shared }), tab === "roster" && /* @__PURE__ */ h(Roster, { ...shared, changeModel }), tab === "hive" && /* @__PURE__ */ h(Hive, { ...shared }), tab === "automation" && /* @__PURE__ */ h(Automation, { data, t, openSession }), tab === "limits" && /* @__PURE__ */ h(React.Fragment, null, roster, /* @__PURE__ */ h(Limits, { key: selected?.id, ...shared })), /* @__PURE__ */ h(Notes, { sessionId: data.sessionId, t, visible: tab === "memory", share: append, agents, selected }))));
      }
      return { inject: ["slots", "locale", "uiWorkspace", "sessions", "layout"], apply(ctx) {
        const locale = ctx.locale;
        const subagents = ctx.get("remote.subagents");
        const changeModel = subagents && (async (selection) => {
          const result = await subagents.selectModelByUser(selection);
          if (!result.ok) throw new Error(result.error.message);
        });
        const openSession = (id, address) => ctx.uiWorkspace.openSession(address ?? ctx.sessions.subagentAddress(id) ?? id);
        const navigate = (id) => ctx.layout.selectPanel(id);
        const sidebar = ctx.get("sidebarRight");
        const openTab = sidebar && ((kind) => {
          sidebar.openTab(kind);
          navigate(null);
        });
        const language = () => locale.getLocale().active.startsWith("zh") ? 1 : 0;
        function Panel({ useSessions }) {
          const lang = React.useSyncExternalStore((fn) => locale.subscribe(fn), language);
          const active = useSessions((s) => Object.values(s.byId).find((a) => a.retainedBy.mainView)?.id);
          const [choice, pickOffice] = useState(null);
          const sessionId = choice ?? active;
          const [offices, setOffices] = useState([]), [officeError, setOfficeError] = useState("");
          const loadOffices = useCallback(async () => {
            try {
              setOffices((await api("offices")).offices);
              setOfficeError("");
            } catch (e) {
              setOfficeError(e.message);
            }
          }, []);
          useEffect(() => {
            loadOffices();
          }, [loadOffices, active]);
          const t = (key) => labels2[key]?.[lang] ?? (lang ? zh_default : en_default)[key];
          return /* @__PURE__ */ h(Office, { key: sessionId, sessionId, t, lang, openSession, navigate, openTab: active === sessionId ? openTab : null, pickOffice, offices, officeError, loadOffices, changeModel });
        }
        ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: "office-floor", order: 40, label: () => language() ? zh_default.panelLabel : en_default.panelLabel }, ({ size }) => /* @__PURE__ */ h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", "aria-hidden": "true" }, /* @__PURE__ */ h("rect", { x: "2", y: "3", width: "20", height: "18", rx: "2" }), /* @__PURE__ */ h("path", { d: "M2 11h6m4 0h10M13 3v8M9 11v10m6-4h4" }))));
        ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: "office-floor" }, Panel));
      } };
    }
  });
})();
