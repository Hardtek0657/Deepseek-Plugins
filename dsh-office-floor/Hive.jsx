export function makeHive(React) {
  const h = React.createElement;
  const copy = {
    en: { search: 'Search activity', broadcast: 'Send to selected agents', reply: 'Reply', send: 'Send', all: 'Select all', unread: 'Unread', empty: 'No office messages match this search.', recipient: 'Recipients', message: 'Office message', selected: 'selected', sent: 'Sent', failed: 'Failed', error: 'Could not load Hive messages.' },
    zh: { search: '搜索消息', broadcast: '发送给所选代理', reply: '回复', send: '发送', all: '全选', unread: '未读', empty: '没有匹配的办公室消息。', recipient: '收件人', message: '办公室消息', selected: '已选', sent: '已发送', failed: '发送失败', error: '无法加载 Hive 消息。' },
  };
  return function Hive({ data, selected, submit, lang, busy, api, openSession }) {
    const t = copy[lang ? 'zh' : 'en'];
    const [messages, setMessages] = React.useState(data?.messages || []);
    const [query, setQuery] = React.useState('');
    const [text, setText] = React.useState('');
    const [recipients, setRecipients] = React.useState(() => selected ? [selected.id] : []);
    const [replyTo, setReplyTo] = React.useState(null);
    const [revision, reload] = React.useState(0);
    const [error, setError] = React.useState('');
    React.useEffect(() => {
      let live = true;
      if (!data?.sessionId) { setMessages(data?.messages || []); return () => { live = false; }; }
      api('hive', { sessionId: data.sessionId, action: 'list' }).then(result => {
        if (live) setMessages(result.messages);
      })
        .catch(() => { if (live) setError(t.error); });
      return () => { live = false; };
    }, [data?.sessionId, data?.messages?.at(-1)?.id, api, lang, revision]);
    const agents = data?.agents || [];
    const names = new Map(agents.map(a=>[a.id,a.name]));
    const handoffs = (data.handoffs || []).filter(row=>`${names.get(row.from)} ${names.get(row.to)} ${row.kind}`.toLowerCase().includes(query.trim().toLowerCase()));
    const available = recipients.length>0 && recipients.every(id=>agents.some(a=>a.id===id));
    React.useEffect(()=>{
      if (!available && recipients.length) {
        setRecipients(recipients.filter(id=>agents.some(a=>a.id===id)));
        setReplyTo(null);
        setError(lang?'收件人已离线，请重新选择。':'A recipient left. Review the remaining recipients before sending.');
      }
    },[agents,recipients,available,lang]);
    const combined = new Map(data.messages.map(m=>[m.id,m]));
    for (const m of messages) combined.set(m.id,m);
    const filtered = [...combined.values()].sort((a,b)=>a.ts-b.ts).filter(m => `${m.text} ${m.from} ${m.to} ${agents.find(a=>a.id===m.to)?.name || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
    const threads = new Map();
    for (const message of filtered) {
      const list = threads.get(message.threadId || message.id) || [];
      list.push(message);
      threads.set(message.threadId || message.id, list);
    }
    function toggle(id) { setRecipients(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]); }
    function send(event) {
      event.preventDefault();
      if (!text.trim() || !available || busy || !data?.sessionId) return;
      const body = { action: 'send', recipients, text: text.trim(), ...(replyTo && { replyTo }) };
      if (recipients.length>1 && !confirm(`${t.broadcast} (${recipients.length})?`)) return;
      submit('hive', body, result => {
        setReplyTo(null);
        if (result.failed.length) {
          setRecipients(result.failed);
          setError(`${t.failed}: ${result.failed.join(', ')}`);
        } else { setText(''); setError(''); }
        reload(n=>n+1);
      });
    }
    return h('section', { className: 'of-stack' },
      error && h('div', { role: 'alert' }, error),
      h('input', { type: 'search', 'aria-label': t.search, placeholder: t.search, value: query, onChange: e => setQuery(e.target.value) }),
      h('form', { className: 'of-stack', onSubmit: send },
        h('strong', null, t.recipient),
        h('div', { className: 'of-line' }, agents.map(agent => h('label', { key: agent.id },
          h('input', { type: 'checkbox', checked: recipients.includes(agent.id), disabled: busy || !!replyTo, onChange: () => toggle(agent.id) }),agent.name))),
        replyTo && h('button',{type:'button',onClick:()=>setReplyTo(null)},lang?'取消回复':'Cancel reply'),
        h('textarea', { 'aria-label': t.message, rows: 3, maxLength: 32000, disabled: busy, value: text, onChange: e => setText(e.target.value) }),
        h('button', { disabled: busy || !text.trim() || !available || !data?.sessionId }, replyTo ? t.reply : recipients.length>1 ? t.broadcast : t.send)),
      handoffs.length>0 && <details open>
        <summary>{lang?'近期交接':'Recent handoffs'} ({handoffs.length})</summary>
        {handoffs.slice().reverse().map(row=><div className="of-line" key={row.id}>
          <time>{new Date(row.ts).toLocaleString()}</time>
          <span>{names.get(row.from)} → {names.get(row.to)}</span>
          <span>{row.kind==='agent-message' ? (lang?'代理消息':'Agent message') : (lang?'运行结束通知':'Run ended notice')}</span>
          <button onClick={()=>openSession(row.to)}>{lang?'打开收件人会话':'Open recipient conversation'}</button>
        </div>)}
      </details>,
      !threads.size && !handoffs.length && h('p', null, t.empty),
      [...threads.entries()].reverse().map(([id, thread]) => h('article', { key: id, className: 'of-stack' },
        thread.map(message => h('div', { key: message.id }, h('small', null, `${message.from === 'user' ? (lang ? '你' : 'You') : message.from} → ${agents.find(a => a.id === message.to)?.name || message.to} · ${new Date(message.ts).toLocaleString()}`), h('p', null, message.text))),
        [...new Set(thread.map(m=>m.to))].map(to=>{
          const last = thread.findLast(m=>m.to===to && m.threadId);
          const agent = agents.find(a=>a.id===to);
          return last && agent && h('button', { key:to,type:'button',disabled:busy,onClick:()=>{setReplyTo(last.id);setRecipients([to]);} }, `${t.reply}: ${agent.name}`);
        }))));
  };
}

export default makeHive;
