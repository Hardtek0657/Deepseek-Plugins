export function makeMonitor(React) {
  const h = React.createElement;
  const labels = {
    en: { focus: 'Agent detail', history: 'Recent public turns', tools: 'Tool activity', approvals: 'Pending approvals', context: 'Context', usage: 'Usage · last 128 events', open: 'Open conversation', empty: 'No recent activity.' },
    zh: { focus: '代理详情', history: '最近公开对话', tools: '工具活动', approvals: '待处理审批', context: '上下文', usage: '用量 · 最近 128 个事件', open: '打开会话', empty: '暂无近期活动。' },
  };
  return function Monitor({ data, selected:initial, choose, lang = 0, openSession }) {
    const [focused, setFocused] = React.useState(initial?.id ?? null);
    const t = labels[lang === 1 ? 'zh' : 'en'];
    const agents = data?.agents ?? [];
    const selected = agents.find(agent => agent.id === focused) ?? agents[0];
    const time = value => value == null ? '' : new Date(value).toLocaleTimeString();
    return h('section', { className: 'of-grid of-monitor' },
      h('div', { className: 'of-stack' }, agents.length ? agents.map(agent => h('button', {
        className: 'of-row', key: agent.id, 'aria-pressed': selected?.id === agent.id,
        onClick: () => setFocused(agent.id),
      }, h('strong', null, agent.name), h('span', null, agent.title), h('span', null, agent.status), h('span', null, agent.model || ''))) : t.empty),
      selected ? h('aside', { className: 'of-stack' },
        h('h3', null, t.focus), h('strong', null, selected.title),
        h('span', null, `${selected.role} · ${selected.status}`),
        selected.usage && h('small', null, `${t.usage}: ${selected.usage.totalTokens} tokens`),
        selected.context?.contextWindow > 0 && h('small', null, `${t.context}: ${selected.context.inputTokens != null ? `${selected.context.inputTokens} / ` : ''}${selected.context.contextWindow}${selected.context.model ? ` · ${selected.context.model}` : ''}`),
        selected.context?.inputTokens != null && h('meter', { 'aria-label':t.context, min:0,max:selected.context.contextWindow,value:selected.context.inputTokens,style:{width:'100%'} }),
        selected.approvals?.length ? h('section', { className: 'of-stack' }, h('strong', null, t.approvals), selected.approvals.map(item => h('span', { key: item.id }, item.tool || item.id))) : null,
        h('section', { className: 'of-stack' }, h('strong', null, t.tools), selected.timeline?.length ? selected.timeline.slice().reverse().map((item, index) => h('small', { key: `${item.ts}-${index}` }, `${time(item.ts)} · ${item.tool} · ${item.ok === null ? 'pending' : item.ok ? 'ok' : 'error'}`)) : t.empty),
        h('details', null, h('summary', null, t.history), selected.turns?.length ? selected.turns.slice().reverse().map((turn, index) => h('article', { key: `${turn.ts}-${index}` }, h('small', null, `${turn.role} · ${time(turn.ts)}`), h('p', null, turn.text))) : h('p', null, t.empty)),
        h('button', { type: 'button', onClick: () => choose(selected.id) }, lang === 1 ? '在平面图中查看' : 'View on floor'),
        typeof openSession === 'function' && h('button', { type: 'button', onClick: () => openSession(selected.id) }, t.open),
      ) : null,
    );
  };
}
