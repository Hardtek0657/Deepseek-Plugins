export function makeRoster(React) {
  const h = React.createElement;
  return function Roster({ data, selected, submit, lang, busy, choose, api, openSession, changeModel }) {
    const [templates, setTemplates] = React.useState([]);
    const [routes, setRoutes] = React.useState([]);
    const [role, setRole] = React.useState('');
    const [name, setName] = React.useState('');
    const [brief, setBrief] = React.useState('');
    const [models, setModels] = React.useState({});
    const [choices,setChoices] = React.useState({});
    const [receipt,setReceipt] = React.useState('');
    const [error, setError] = React.useState('');
    const [catalog, setCatalog] = React.useState(null);
    const [loading, setLoading] = React.useState(false);
    const [filter, setFilter] = React.useState('');
    async function team() {
      setLoading(true);
      try {
        setCatalog(await api('roster',{sessionId:data.sessionId,action:'team'}));
      } catch (e) { setCatalog({error:e.message}); }
      finally { setLoading(false); }
    }
    const matches = catalog?.team?.filter(row=>`${row.name} ${row.label || ''} ${row.id}`.toLowerCase().includes(filter.trim().toLowerCase()));
    const words = lang ? {
      title: '花名册', role: '角色', name: '代理名称（小写）', brief: '任务简介', save: '保存模板', saved: '已保存模板', hire: '雇用代理', stop: '安全停止', pick: '选择模板', model: '授权模型（可选）', empty: '还没有模板。先保存一个角色与任务简介。', refresh: '刷新花名册',
    } : {
      title: 'Roster', role: 'Role', name: 'Agent name (lowercase)', brief: 'Brief', save: 'Save template', saved: 'Saved templates', hire: 'Hire agent', stop: 'Stop safely', pick: 'Choose a template', model: 'Authorized model (optional)', empty: 'No templates yet. Save a role and brief to begin.', refresh: 'Refresh roster',
    };
    async function load() {
      try {
        const result = await api('roster', { sessionId: data.sessionId, action: 'list' });
        setTemplates(result.templates);
        setRoutes(result.routes);
        setError('');
      } catch (failure) { setError(failure.message); }
    }
    React.useEffect(() => { if (data?.sessionId) load(); }, [data?.sessionId]);
    function hire(item) {
      const route = routes.find(r=>JSON.stringify(r)===models[item.id]);
      if (!confirm(`${words.hire}: ${item.name} · ${route?.model || (lang?'默认模型':'Harness default')}?\n${item.brief}`)) return;
      submit('roster', {action:'hire',templateId:item.id,brief:item.brief,name:item.name,role:item.role,route}, result=>choose(result.activation.childId));
    }
    function switchModel(agent,route) {
      if (!route || !confirm(`${agent.name} (${agent.id})\n${agent.model || '?'} → ${route.provider}/${route.model}?`)) return;
      setReceipt('');
      submit('roster',{action:'model',agentId:agent.id,route},async ({selection})=>{
        try { await changeModel(selection); }
        catch (e) { throw new Error(`${e.message} ${lang?'请先检查会话中的模型，再重试。':'Check the conversation model before retrying.'}`); }
        setReceipt(`${agent.name}: ${selection.provider}/${selection.model}`);
        setChoices(old=>({...old,[agent.id]:''}));
      });
    }
    return h('section', { className: 'of-stack', 'aria-label': words.title },
      h('h3', null, words.title),
      h('section',{className:'of-stack'},
        h('strong',null,lang?'本会话的团队':'This session’s team'),
        receipt && <p role="status">{lang?'已确认模型':'Model confirmed'}: {receipt}</p>,
        data.agents.filter(agent=>agent.parentId===data.sessionId).map(agent=>{
          const route = routes.find(r=>JSON.stringify(r)===choices[agent.id]);
          return <article key={agent.id}>
            <div className="of-line"><strong>{agent.name}</strong><span>{agent.status} · {agent.model}</span>
              <button onClick={()=>choose(agent.id)}>{lang?'在平面图中查看':'View on floor'}</button>
              <button onClick={()=>openSession(agent.id)}>{lang?'打开会话':'Open conversation'}</button>
              {agent.status!=='idle' && <button disabled={busy} onClick={()=>confirm(`${words.stop}: ${agent.name}?`) && submit('roster',{action:'stop',agentId:agent.id})}>{words.stop}</button>}
            </div>
            {changeModel && routes.length>0 && <div className="of-line">
              <select aria-label={`${words.model}: ${agent.name}`} disabled={busy} value={route?choices[agent.id]:''} onChange={e=>setChoices({...choices,[agent.id]:e.target.value})}>
                <option value="">{lang?'选择新模型':'Choose a new model'}</option>
                {routes.map(r=><option key={JSON.stringify(r)} value={JSON.stringify(r)}>{r.provider} · {r.model}</option>)}
              </select>
              <button disabled={busy || !route} onClick={()=>switchModel(agent,route)}>{lang?'切换模型':'Switch model'}</button>
            </div>}
          </article>;
        }),
        h('small',null,lang?'打开已保存的会话不会重发任务。可在原会话中继续支持恢复的代理。':'Opening history does not resend work. Continue eligible agents in their original conversation.'),
        h('button',{type:'button',disabled:loading || busy,onClick:team},loading ? (lang?'正在读取…':'Loading team…') : catalog ? (lang?'刷新团队':'Refresh team') : (lang?'查找已保存的代理':'Find saved agents')),
        catalog?.error && h('div',{role:'alert'},catalog.error),
        catalog?.unavailable>0 && h('small',null,`${lang?'无法读取的记录':'Unavailable records'}: ${catalog.unavailable}`),
        catalog?.team?.length>0 && h('input',{type:'search',value:filter,onChange:e=>setFilter(e.target.value),placeholder:lang?'搜索团队':'Search team','aria-label':lang?'搜索团队':'Search team'}),
        matches?.length===0 && h('small',null,lang?'没有匹配的代理。':'No matching agents.'),
        matches?.map(row=>{
          const live = data.agents.find(agent=>agent.id===row.id);
          return h('div',{className:'of-line',key:row.id},
            h('strong',null,row.name),row.label!==row.name && h('span',null,row.label),
            h('small',null,`${row.mode} · ${live?.status || (lang?'已保存':'saved')}`),
            live && h('button',{onClick:()=>choose(row.id)},lang?'在平面图中查看':'View on floor'),
            ['continuable','one-shot'].includes(row.mode) && h('button',{onClick:()=>openSession(row.id,{parentSessionId:row.parentId,childSessionId:row.id,mode:row.mode})},lang?'打开会话':'Open conversation'));
        })),
      error && h('div', { role: 'alert' }, error),
      h('button', { type: 'button', disabled: busy || !data?.sessionId, onClick: load }, words.refresh),
      h('form', { className: 'of-stack', onSubmit: event => {
        event.preventDefault();
        submit('roster', { action: 'save', role, name, brief }, load);
      } },
      h('label', null, words.role, h('input', { required: true, maxLength: 80, disabled: busy, value: role, onChange: event => setRole(event.target.value) })),
      h('label', null, words.name, h('input', { required: true, pattern: '[a-z][a-z0-9\\-]{0,31}', maxLength: 32, disabled: busy, value: name, onChange: event => setName(event.target.value) })),
      h('label', null, words.brief, h('textarea', { required: true, maxLength: 32000, rows: 4, disabled: busy, value: brief, onChange: event => setBrief(event.target.value) })),
      h('button', { disabled: busy || !data?.sessionId || !role.trim() || !name.trim() || !brief.trim() }, words.save)),
      !templates.length ? h('p', null, words.empty) : h('div', { className: 'of-stack' }, h('strong', null, words.saved), ...templates.map(item => h('article', { key: item.id },
        h('strong', null, `${item.role} · ${item.name}`), h('p', null, item.brief),
        h('label', null, words.model, h('select', { disabled: busy, value: models[item.id] || '', onChange: event => setModels({...models,[item.id]:event.target.value}) },
          h('option', { value: '' }, lang?'默认模型':'Harness default'), ...routes.map(option => h('option', { key: `${option.provider}/${option.model}`, value: JSON.stringify(option) }, `${option.provider} · ${option.model}`)))),
        h('button', { type: 'button', disabled: busy || !data?.sessionId, onClick: () => hire(item) }, words.hire)))),
      selected && h('button', { type: 'button', onClick: () => choose(selected.id) }, selected.name));
  };
}
