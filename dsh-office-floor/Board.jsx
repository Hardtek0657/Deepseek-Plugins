const columns = ['todo', 'doing', 'blocked', 'done'];
const labels = {
  title: ['Task title', '任务标题'], description: ['Description', '描述'], owner: ['Owner', '负责人'],
  status: ['Status', '状态'], add: ['Add task', '添加任务'], save: ['Save', '保存'], remove: ['Delete', '删除'],
  confirm: ['Delete this task?', '确定删除该任务？'], dispatch: ['Dispatch to owner', '派发给负责人'],
  history: ['History', '历史记录'], empty: ['Add a task to start the board.', '添加任务以开始使用看板。'],
  id: ['ID', '编号'], created: ['Created', '创建时间'], updated: ['Updated', '更新时间'], noOwner: ['Assign an agent to dispatch.', '请先分配代理再派发。'],
};

export function makeBoard(React) {
  const h = React.createElement;
  return function Board({ data, selected, submit, lang, busy }) {
    const zh = lang === 1;
    const text = key => labels[key][zh ? 1 : 0];
    const tasks = data?.tasks || [];
    const agents = data?.agents || [];
    const [draft, setDraft] = React.useState({ title: '', description: '', owner: selected?.name || 'lead', ownerId: selected?.id || null });
    const [editing, setEditing] = React.useState(null);
    const locked = task => ['sending','sent','uncertain'].includes(task.history.findLast(e=>['sending','sent','uncertain','refused'].includes(e.action))?.action);
    const fmt = value => value == null ? '' : new Date(value).toLocaleString(zh ? 'zh-CN' : 'en');

    function save(event) {
      event.preventDefault();
      if (!draft.title.trim()) return;
      submit('task', { ...draft, action: 'save', ...(editing ? { id: editing.id, revision: editing.revision } : {}) }, () => {
        setDraft({ title: '', description: '', owner: selected?.name || 'lead', ownerId: selected?.id || null });
        setEditing(null);
      });
    }
    function edit(task) {
      setEditing(task);
      setDraft({ title: task.title, description: task.description || '', owner: task.owner, ownerId: task.ownerId || null });
    }
    const coordinateLabel = zh ? '由主管协调' : 'Coordinate with lead';
    function dispatch(task,coordinate=false) {
      const agent = agents.find(a=>a.id===task.ownerId);
      const action = coordinate ? coordinateLabel + (zh?'（可能委派工作并消耗额外令牌）':' (may delegate work and use additional tokens)') : text('dispatch');
      if (!agent || !confirm(`${action}: ${agent.name} (${agent.id})\n${task.title}\n\n${task.description}`)) return;
      submit('task', { action: 'dispatch', coordinate, id: task.id, revision: task.revision, ownerId: agent.id, title:task.title, description:task.description });
    }

    return h('section', { className: 'of-stack' },
      h('form', { className: 'of-stack', onSubmit: save },
        h('input', { 'aria-label': text('title'), placeholder: text('title'), maxLength: 1000, disabled: busy, value: draft.title, onChange: e => setDraft({ ...draft, title: e.target.value }) }),
        h('textarea', { 'aria-label': text('description'), placeholder: text('description'), maxLength: 28000, rows: 3, disabled: busy, value: draft.description, onChange: e => setDraft({ ...draft, description: e.target.value }) }),
        h('div', { className: 'of-line' },
          h('select', { 'aria-label': text('owner'), disabled: busy, value: draft.ownerId || '', onChange: e => { const agent = agents.find(a => a.id === e.target.value); setDraft({ ...draft, ownerId: agent?.id || null, owner: agent?.name || 'lead' }); } },
            h('option', { value: '' }, zh ? '未分配' : 'Unassigned'),
            agents.map(agent => h('option', { key: agent.id, value: agent.id }, agent.name))),
          h('button', { disabled: busy || !draft.title.trim() }, text(editing ? 'save' : 'add')),
          editing && h('button', { type: 'button', disabled: busy, onClick: () => { setEditing(null); setDraft({ title: '', description: '', owner: selected?.name || 'lead', ownerId: selected?.id || null }); } }, zh ? '取消' : 'Cancel'))),
      !tasks.length && h('p', null, text('empty')),
      h('div', { className: 'of-board' }, columns.map(status => h('section', { className: 'of-stack', key: status },
        h('strong', null, ({ todo: ['To do', '待处理'], doing: ['Doing', '进行中'], blocked: ['Blocked', '受阻'], done: ['Done', '完成'] })[status][zh ? 1 : 0]),
        tasks.filter(task => task.status === status).map(task => h('article', { key: task.id },
          h('strong', null, task.title),
          task.description && h('p', null, task.description),
          task.history.findLast(entry=>entry.report)?.report && <p><strong>{zh?'最近报告':'Latest report'}: </strong>{task.history.findLast(entry=>entry.report).report}</p>,
          h('small', null, `${text('owner')}: ${task.owner}${task.ownerId ? ` (${task.ownerId})` : ''}`),
          h('small', null, `${text('id')}: ${task.id}`),
          h('small', null, `${text('created')}: ${fmt(task.createdAt)}`),
          h('small', null, `${text('updated')}: ${fmt(task.updatedAt)}`),
          h('select', { 'aria-label': `${text('status')}: ${task.title}`, disabled: busy, value: task.status, onChange: e => submit('task', { action: 'save', id: task.id, revision: task.revision, status: e.target.value }) }, columns.map(next => h('option', { key: next, value: next }, next))),
          h('div', { className: 'of-line' },
            h('button', { type: 'button', disabled: busy, onClick: () => edit(task) }, zh ? '编辑' : 'Edit'),
            h('button', { type: 'button', disabled: busy || locked(task) || !agents.some(a=>a.id===task.ownerId) || task.status === 'done', title: task.ownerId ? '' : text('noOwner'), onClick: () => dispatch(task) }, text('dispatch')),
            task.ownerId===data.sessionId && agents.some(a=>a.id===task.ownerId && a.role==='lead') && !locked(task) && task.status!=='done' && <button type="button" disabled={busy} onClick={()=>dispatch(task,true)}>{coordinateLabel}</button>,
            h('button', { type: 'button', disabled: busy, onClick: () => { if (confirm(text('confirm'))) submit('task/delete', { id: task.id, revision: task.revision }); } }, text('remove'))),
          task.history?.length > 0 && h('details', null, h('summary', null, `${text('history')} (${task.history.length})`),
            task.history.map((entry, i) => h('p', { key: `${entry.at}-${i}` }, `${fmt(entry.at)} · ${entry.action} · ${entry.owner} · ${entry.status}${entry.report ? `: ${entry.report}` : ''}${entry.changes?.length ? ` · ${entry.changes.join(', ')}` : ''}`)))))))));
  };
}
