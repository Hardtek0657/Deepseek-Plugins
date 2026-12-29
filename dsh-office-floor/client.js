window.__ModuleLoader__.load({
  id: '@local/dsh-office-floor',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback, useRef } = React;

    const PANEL_ID = 'office-floor';
    const COLUMNS = [
      { id: 'todo', label: 'To Do' },
      { id: 'doing', label: 'Doing' },
      { id: 'blocked', label: 'Blocked' },
      { id: 'done', label: 'Done' },
    ];

    const CSS = `
      .of-root { display: flex; flex-direction: column; height: 100%; padding: 20px; gap: 16px; overflow: hidden; box-sizing: border-box; color: var(--fg, inherit); }
      .of-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
      .of-title { margin: 0; font-size: 18px; font-weight: 600; }
      .of-sub { margin: 2px 0 0; font-size: 12px; opacity: 0.7; }
      .of-tabs { display: flex; gap: 6px; }
      .of-btn { padding: 6px 12px; border-radius: 8px; border: 1px solid var(--border, rgba(128,128,128,0.28)); background: var(--surface, rgba(128,128,128,0.08)); color: inherit; cursor: pointer; font-size: 12px; }
      .of-btn:hover { background: var(--surface-hover, rgba(128,128,128,0.16)); }
      .of-btn[data-active="true"] { border-color: var(--accent, #4f8ff7); background: rgba(79,143,247,0.16); font-weight: 600; }
      .of-body { display: grid; grid-template-columns: 1fr 300px; gap: 16px; flex: 1; min-height: 0; }
      .of-canvas-wrap { position: relative; border-radius: 12px; border: 1px solid var(--border, rgba(128,128,128,0.25)); background: #161822; overflow: hidden; display: flex; align-items: stretch; justify-content: stretch; min-height: 0; }
      .of-canvas { width: 100%; height: 100%; display: block; cursor: pointer; image-rendering: pixelated; }
      .of-inspector { display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 12px; border: 1px solid var(--border, rgba(128,128,128,0.25)); background: var(--surface, rgba(128,128,128,0.05)); min-height: 0; }
      .of-meta { font-size: 12px; opacity: 0.8; display: flex; flex-direction: column; gap: 4px; word-break: break-all; }
      .of-form { display: flex; flex-direction: column; gap: 8px; margin-top: auto; }
      .of-input { width: 100%; min-height: 72px; resize: vertical; padding: 8px; border-radius: 8px; border: 1px solid var(--border, rgba(128,128,128,0.3)); background: transparent; color: inherit; font: inherit; font-size: 12px; box-sizing: border-box; }
      .of-line-input { padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border, rgba(128,128,128,0.3)); background: transparent; color: inherit; font: inherit; font-size: 12px; }
      .of-empty { opacity: 0.65; font-size: 13px; text-align: center; padding: 40px 16px; }
      .of-err { font-size: 11px; color: #ff6b6b; }
      .of-board { display: grid; grid-template-columns: repeat(4, minmax(180px, 1fr)); gap: 12px; flex: 1; min-height: 0; overflow: auto; }
      .of-col { display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 10px; border: 1px solid var(--border, rgba(128,128,128,0.22)); background: var(--surface, rgba(128,128,128,0.04)); min-height: 200px; }
      .of-col-title { font-size: 12px; font-weight: 600; opacity: 0.8; display: flex; justify-content: space-between; }
      .of-card { padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border, rgba(128,128,128,0.25)); background: var(--bg, rgba(20,20,24,0.55)); display: flex; flex-direction: column; gap: 6px; font-size: 12px; }
      .of-card-actions { display: flex; gap: 4px; flex-wrap: wrap; }
      .of-mini { padding: 2px 6px; font-size: 10px; border-radius: 5px; border: 1px solid var(--border, rgba(128,128,128,0.25)); background: transparent; color: inherit; cursor: pointer; }
      .of-hive { display: flex; flex-direction: column; gap: 8px; flex: 1; min-height: 0; overflow: auto; padding: 12px; border-radius: 12px; border: 1px solid var(--border, rgba(128,128,128,0.22)); }
      .of-msg { padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border, rgba(128,128,128,0.2)); font-size: 12px; display: flex; flex-direction: column; gap: 2px; }
    `;

    function OfficeIcon() {
      return h('svg', { viewBox: '0 0 20 20', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 },
        h('rect', { x: 2.5, y: 3.5, width: 15, height: 13, rx: 2 }),
        h('path', { d: 'M2.5 8.5h15M8 8.5v8' })
      );
    }

    function OfficeCanvas({ agents, selectedId, onSelect }) {
      const canvasRef = useRef(null);
      const hitboxesRef = useRef([]);

      useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx2d = canvas.getContext('2d');
        let rafId = 0;

        function draw(now) {
          const rect = canvas.getBoundingClientRect();
          const dpr = window.devicePixelRatio || 1;
          const w = Math.max(320, Math.floor(rect.width));
          const hPx = Math.max(240, Math.floor(rect.height));
          if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(hPx * dpr)) {
            canvas.width = Math.floor(w * dpr);
            canvas.height = Math.floor(hPx * dpr);
          }
          ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx2d.imageSmoothingEnabled = false;

          // Floor tiles
          const tile = 32;
          for (let y = 0; y < hPx; y += tile) {
            for (let x = 0; x < w; x += tile) {
              const alt = ((x / tile) + (y / tile)) % 2 === 0;
              ctx2d.fillStyle = y < 44 ? '#232638' : (alt ? '#1b1e2b' : '#1e2130');
              ctx2d.fillRect(x, y, tile, tile);
            }
          }
          // Top wall trim & office sign
          ctx2d.fillStyle = '#2d324a';
          ctx2d.fillRect(0, 40, w, 6);
          ctx2d.fillStyle = '#f4d35e';
          ctx2d.font = 'bold 12px monospace';
          ctx2d.fillText('MUNDER DIFFLIN · LIVE FLOOR', 16, 26);

          // Decorative plant in corner
          ctx2d.fillStyle = '#6b4226';
          ctx2d.fillRect(w - 44, 58, 20, 16);
          ctx2d.fillStyle = '#2ecc71';
          ctx2d.fillRect(w - 48, 44, 28, 16);
          ctx2d.fillStyle = '#27ae60';
          ctx2d.fillRect(w - 42, 38, 16, 10);

          const boxes = [];
          const cols = Math.max(1, Math.floor((w - 48) / 170));
          const startX = 28;
          const startY = 76;

          if (agents.length === 0) {
            ctx2d.fillStyle = 'rgba(255,255,255,0.55)';
            ctx2d.font = '13px sans-serif';
            ctx2d.fillText('No active agents right now. Start a session or spawn a subagent.', 28, 110);
          }

          agents.forEach((agent, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const dx = startX + col * 170;
            const dy = startY + row * 145;
            const isSel = agent.id === selectedId;
            const isRunning = agent.status === 'running';
            const bob = isRunning ? Math.sin(now / 140 + i) * 2.5 : Math.sin(now / 600 + i) * 1;

            // Selection ring
            if (isSel) {
              ctx2d.strokeStyle = '#4f8ff7';
              ctx2d.lineWidth = 2;
              ctx2d.strokeRect(dx - 6, dy - 6, 148, 124);
            }

            // Chair
            ctx2d.fillStyle = '#2c3044';
            ctx2d.fillRect(dx + 52, dy + 16, 32, 16);

            // Character (head + body)
            const shirt = agent.role === 'lead' ? '#f4d35e' : '#4f8ff7';
            ctx2d.fillStyle = shirt;
            ctx2d.fillRect(dx + 54, dy + 24 + bob, 28, 22);
            ctx2d.fillStyle = '#f2c9a0';
            ctx2d.fillRect(dx + 58, dy + 8 + bob, 20, 18);
            // Eyes
            ctx2d.fillStyle = '#14161f';
            ctx2d.fillRect(dx + 63, dy + 15 + bob, 3, 3);
            ctx2d.fillRect(dx + 71, dy + 15 + bob, 3, 3);

            // Desk
            ctx2d.fillStyle = '#8b5a2b';
            ctx2d.fillRect(dx + 12, dy + 44, 112, 34);
            ctx2d.fillStyle = '#a06b38';
            ctx2d.fillRect(dx + 12, dy + 44, 112, 6);

            // Monitor
            ctx2d.fillStyle = '#11131c';
            ctx2d.fillRect(dx + 48, dy + 32, 40, 22);
            ctx2d.fillStyle = isRunning ? '#2ecc71' : '#3a415c';
            ctx2d.fillRect(dx + 51, dy + 35, 34, 16);
            if (isRunning) {
              const barW = 10 + ((Math.floor(now / 120) + i * 7) % 20);
              ctx2d.fillStyle = '#a8f0c6';
              ctx2d.fillRect(dx + 53, dy + 39, barW, 3);
              ctx2d.fillRect(dx + 53, dy + 45, 22, 2);
            }

            // Status dot + nameplate
            ctx2d.fillStyle = isRunning ? '#2ecc71' : (agent.status === 'waiting' ? '#f1c40f' : '#7f8c8d');
            ctx2d.beginPath();
            ctx2d.arc(dx + 18, dy + 94, 4, 0, Math.PI * 2);
            ctx2d.fill();

            ctx2d.fillStyle = '#e6e8f0';
            ctx2d.font = 'bold 12px sans-serif';
            const label = (agent.title || agent.name || 'Agent').slice(0, 14);
            ctx2d.fillText(label, dx + 28, dy + 98);

            ctx2d.fillStyle = 'rgba(230,232,240,0.6)';
            ctx2d.font = '10px monospace';
            ctx2d.fillText(agent.role === 'lead' ? 'MANAGER' : 'SUBAGENT', dx + 28, dy + 111);

            boxes.push({ id: agent.id, x: dx - 6, y: dy - 6, w: 148, h: 124 });
          });

          hitboxesRef.current = boxes;
          rafId = requestAnimationFrame(draw);
        }

        rafId = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(rafId);
      }, [agents, selectedId]);

      function handleClick(e) {
        const rect = canvasRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const hit = hitboxesRef.current.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
        if (hit) onSelect(hit.id);
      }

      return h('div', { className: 'of-canvas-wrap' },
        h('canvas', { ref: canvasRef, className: 'of-canvas', onClick: handleClick })
      );
    }

    return {
      inject: ['slots', 'layout'],
      optional: ['locale'],
      apply(ctx) {
        async function api(path, body) {
          const res = await fetch(path, body ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          } : undefined);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        }

        function OfficeFloorView() {
          const [tab, setTab] = useState('floor');
          const [agents, setAgents] = useState([]);
          const [tasks, setTasks] = useState([]);
          const [messages, setMessages] = useState([]);
          const [hiveDir, setHiveDir] = useState('');
          const [selectedId, setSelectedId] = useState(null);
          const [draft, setDraft] = useState('');
          const [newTask, setNewTask] = useState('');
          const [sending, setSending] = useState(false);
          const [error, setError] = useState('');

          const refresh = useCallback(async () => {
            try {
              const res = await api('/api/office-floor/state');
              const list = Array.isArray(res?.agents) ? res.agents : [];
              setAgents(list);
              setTasks(Array.isArray(res?.tasks) ? res.tasks : []);
              setMessages(Array.isArray(res?.messages) ? res.messages : []);
              if (res?.hiveDir) setHiveDir(res.hiveDir);
              if (list.length && !list.some((a) => a.id === selectedId)) {
                setSelectedId(list[0].id);
              }
              setError('');
            } catch (err) {
              setError(err?.message || 'Failed to load floor state');
            }
          }, [selectedId]);

          useEffect(() => {
            refresh();
            const timer = setInterval(refresh, 3000);
            return () => clearInterval(timer);
          }, [refresh]);

          const selected = agents.find((a) => a.id === selectedId) || null;

          async function onSend(e) {
            e.preventDefault();
            if (!selected || !draft.trim() || sending) return;
            setSending(true);
            setError('');
            try {
              const res = await api('/api/office-floor/send', { agentId: selected.id, text: draft.trim() });
              if (res?.ok === false) setError(res.error || 'Send failed');
              else { setDraft(''); refresh(); }
            } catch (err) {
              setError(err?.message || 'Send failed');
            } finally {
              setSending(false);
            }
          }

          async function onAddTask(e) {
            e.preventDefault();
            if (!newTask.trim()) return;
            await api('/api/office-floor/task', { title: newTask.trim(), status: 'todo', owner: selected?.name || 'lead' });
            setNewTask('');
            refresh();
          }

          async function moveTask(task, status) {
            await api('/api/office-floor/task', { id: task.id, title: task.title, status, owner: task.owner });
            refresh();
          }

          async function removeTask(id) {
            await api('/api/office-floor/task/delete', { id });
            refresh();
          }

          return h('div', { className: 'of-root' },
            h('style', null, CSS),
            h('div', { className: 'of-header' },
              h('div', null,
                h('h2', { className: 'of-title' }, 'Office Floor'),
                h('p', { className: 'of-sub' }, `${agents.length} agent(s) · ${tasks.length} task(s)`)
              ),
              h('div', { className: 'of-tabs' },
                h('button', { className: 'of-btn', 'data-active': String(tab === 'floor'), onClick: () => setTab('floor'), type: 'button' }, 'Floor'),
                h('button', { className: 'of-btn', 'data-active': String(tab === 'kanban'), onClick: () => setTab('kanban'), type: 'button' }, 'Kanban'),
                h('button', { className: 'of-btn', 'data-active': String(tab === 'hive'), onClick: () => setTab('hive'), type: 'button' }, 'Hive'),
                h('button', { className: 'of-btn', onClick: refresh, type: 'button' }, 'Refresh')
              )
            ),
            tab === 'floor' && h('div', { className: 'of-body' },
              h(OfficeCanvas, { agents, selectedId, onSelect: setSelectedId }),
              h('div', { className: 'of-inspector' },
                selected
                  ? [
                      h('div', { key: 'h', style: { fontWeight: 600, fontSize: 14 } }, selected.title || selected.name),
                      h('div', { key: 'm', className: 'of-meta' },
                        h('div', null, `Role: ${selected.role}`),
                        h('div', null, `Status: ${selected.status}`),
                        h('div', null, `ID: ${selected.id}`),
                        selected.cwd ? h('div', null, `CWD: ${selected.cwd}`) : null
                      ),
                      h('form', { key: 'f', className: 'of-form', onSubmit: onSend },
                        h('textarea', {
                          className: 'of-input',
                          value: draft,
                          onChange: (e) => setDraft(e.target.value),
                          placeholder: 'Send a message to this agent...',
                        }),
                        error ? h('div', { className: 'of-err' }, error) : null,
                        h('button', { className: 'of-btn', type: 'submit', disabled: sending || !draft.trim() }, sending ? 'Sending...' : 'Send')
                      )
                    ]
                  : h('div', { className: 'of-empty' }, 'Select a desk to inspect')
              )
            ),
            tab === 'kanban' && [
              h('form', { key: 'add', onSubmit: onAddTask, style: { display: 'flex', gap: 8 } },
                h('input', { className: 'of-line-input', style: { flex: 1 }, value: newTask, onChange: (e) => setNewTask(e.target.value), placeholder: 'New task title...' }),
                h('button', { className: 'of-btn', type: 'submit', disabled: !newTask.trim() }, 'Add Task')
              ),
              h('div', { key: 'board', className: 'of-board' },
                COLUMNS.map((col) => {
                  const colTasks = tasks.filter((t) => t.status === col.id);
                  return h('div', { key: col.id, className: 'of-col' },
                    h('div', { className: 'of-col-title' }, h('span', null, col.label), h('span', null, colTasks.length)),
                    colTasks.map((t) => h('div', { key: t.id, className: 'of-card' },
                      h('div', { style: { fontWeight: 600 } }, t.title),
                      h('div', { style: { opacity: 0.65, fontSize: 11 } }, `Owner: ${t.owner || 'lead'}`),
                      h('div', { className: 'of-card-actions' },
                        COLUMNS.filter((c) => c.id !== col.id).map((c) =>
                          h('button', { key: c.id, type: 'button', className: 'of-mini', onClick: () => moveTask(t, c.id) }, `→ ${c.label}`)
                        ),
                        h('button', { type: 'button', className: 'of-mini', onClick: () => removeTask(t.id) }, '×')
                      )
                    ))
                  );
                })
              )
            ],
            tab === 'hive' && h('div', { className: 'of-hive' },
              h('div', { style: { fontSize: 12, opacity: 0.7 } }, `Hive folder: ${hiveDir || '.office-hive'}`),
              messages.length === 0
                ? h('div', { className: 'of-empty' }, 'No hive messages yet. Send a message from the Floor tab.')
                : messages.slice().reverse().map((m) => h('div', { key: m.id, className: 'of-msg' },
                    h('div', { style: { opacity: 0.7, fontSize: 11 } }, `${m.from} → ${m.to} · ${new Date(m.ts).toLocaleTimeString()}`),
                    h('div', null, m.text)
                  ))
            )
          );
        }

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 40,
          label: 'Office Floor',
        }, () => h('button', {
          type: 'button',
          onClick: () => ctx.layout.selectPanel(PANEL_ID),
          style: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: '6px 8px', font: 'inherit' },
        }, h(OfficeIcon))));

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
        }, OfficeFloorView));
      },
    };
  },
});
