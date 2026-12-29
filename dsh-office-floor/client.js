window.__ModuleLoader__.load({
  id: '@local/dsh-office-floor',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback } = React;

    const PANEL_ID = 'office-floor';

    const CSS = `
      .of-root { display: flex; flex-direction: column; height: 100%; padding: 20px; gap: 16px; overflow: hidden; box-sizing: border-box; color: var(--fg, inherit); }
      .of-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .of-title { margin: 0; font-size: 18px; font-weight: 600; }
      .of-sub { margin: 2px 0 0; font-size: 12px; opacity: 0.7; }
      .of-btn { padding: 6px 12px; border-radius: 8px; border: 1px solid var(--border, rgba(128,128,128,0.28)); background: var(--surface, rgba(128,128,128,0.08)); color: inherit; cursor: pointer; font-size: 12px; }
      .of-btn:hover { background: var(--surface-hover, rgba(128,128,128,0.16)); }
      .of-body { display: grid; grid-template-columns: 1fr 300px; gap: 16px; flex: 1; min-height: 0; }
      .of-floor { position: relative; border-radius: 12px; border: 1px solid var(--border, rgba(128,128,128,0.25)); background: radial-gradient(circle at 1px 1px, rgba(128,128,128,0.14) 1px, transparent 0) 0 0 / 24px 24px, var(--bg-elevated, rgba(128,128,128,0.04)); padding: 20px; overflow: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); align-content: start; gap: 16px; }
      .of-desk { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 10px; border: 1px solid var(--border, rgba(128,128,128,0.25)); background: var(--bg, rgba(20,20,24,0.65)); cursor: pointer; text-align: left; transition: transform 120ms ease, border-color 120ms ease; }
      .of-desk:hover { transform: translateY(-2px); border-color: var(--accent, #4f8ff7); }
      .of-desk[data-selected="true"] { border-color: var(--accent, #4f8ff7); box-shadow: 0 0 0 1px var(--accent, #4f8ff7); }
      .of-desk-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .of-avatar { width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; background: rgba(79,143,247,0.18); color: #6ea8fe; }
      .of-desk[data-role="lead"] .of-avatar { background: rgba(244,211,94,0.2); color: #f4d35e; }
      .of-dot { width: 8px; height: 8px; border-radius: 999px; background: #6c757d; }
      .of-dot[data-status="running"] { background: #2ecc71; box-shadow: 0 0 8px #2ecc71; }
      .of-dot[data-status="waiting"] { background: #f1c40f; }
      .of-name { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .of-role { font-size: 11px; opacity: 0.65; }
      .of-inspector { display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 12px; border: 1px solid var(--border, rgba(128,128,128,0.25)); background: var(--surface, rgba(128,128,128,0.05)); min-height: 0; }
      .of-meta { font-size: 12px; opacity: 0.8; display: flex; flex-direction: column; gap: 4px; word-break: break-all; }
      .of-form { display: flex; flex-direction: column; gap: 8px; margin-top: auto; }
      .of-input { width: 100%; min-height: 72px; resize: vertical; padding: 8px; border-radius: 8px; border: 1px solid var(--border, rgba(128,128,128,0.3)); background: transparent; color: inherit; font: inherit; font-size: 12px; box-sizing: border-box; }
      .of-empty { opacity: 0.65; font-size: 13px; grid-column: 1 / -1; text-align: center; padding: 40px 16px; }
      .of-err { font-size: 11px; color: #ff6b6b; }
    `;

    function OfficeIcon() {
      return h('svg', { viewBox: '0 0 20 20', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 },
        h('rect', { x: 2.5, y: 3.5, width: 15, height: 13, rx: 2 }),
        h('path', { d: 'M2.5 8.5h15M8 8.5v8' })
      );
    }

    return {
      inject: ['slots', 'layout'],
      optional: ['locale'],
      apply(ctx, { host, styles }) {
        ctx.effect(() => styles.insert(CSS), 'office-floor-css');

        function OfficeFloorView() {
          const [agents, setAgents] = useState([]);
          const [selectedId, setSelectedId] = useState(null);
          const [draft, setDraft] = useState('');
          const [sending, setSending] = useState(false);
          const [error, setError] = useState('');

          const refresh = useCallback(async () => {
            try {
              const res = await host.call('getFloorState');
              const list = Array.isArray(res?.agents) ? res.agents : [];
              setAgents(list);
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
              const res = await host.call('sendMessage', { agentId: selected.id, text: draft.trim() });
              if (res?.ok === false) {
                setError(res.error || 'Send failed');
              } else {
                setDraft('');
                refresh();
              }
            } catch (err) {
              setError(err?.message || 'Send failed');
            } finally {
              setSending(false);
            }
          }

          return h('div', { className: 'of-root' },
            h('div', { className: 'of-header' },
              h('div', null,
                h('h2', { className: 'of-title' }, 'Office Floor'),
                h('p', { className: 'of-sub' }, 'Live agents & subagents at their desks')
              ),
              h('button', { className: 'of-btn', onClick: refresh, type: 'button' }, 'Refresh')
            ),
            h('div', { className: 'of-body' },
              h('div', { className: 'of-floor' },
                agents.length === 0
                  ? h('div', { className: 'of-empty' }, 'No active agents right now. Start a session or spawn a subagent to populate the floor.')
                  : agents.map((agent) =>
                      h('button', {
                        key: agent.id,
                        type: 'button',
                        className: 'of-desk',
                        'data-selected': String(agent.id === selectedId),
                        'data-role': agent.role,
                        onClick: () => setSelectedId(agent.id),
                      },
                        h('div', { className: 'of-desk-top' },
                          h('div', { className: 'of-avatar' }, (agent.name || 'A').slice(0, 2).toUpperCase()),
                          h('span', { className: 'of-dot', 'data-status': agent.status })
                        ),
                        h('div', { className: 'of-name' }, agent.title || agent.name),
                        h('div', { className: 'of-role' }, `${agent.role === 'lead' ? 'Manager (Lead)' : 'Subagent'} · ${agent.status}`)
                      )
                    )
              ),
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
        }, h(OfficeIcon), h('span', null, 'Office Floor'))));

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
        }, OfficeFloorView));
      },
    };
  },
});
