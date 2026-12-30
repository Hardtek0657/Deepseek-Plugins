/** Builds the localized per-agent usage-alert settings panel. */
export function makeLimits(React) {
  const h = React.createElement;
  return function Limits({ data, selected, lang, submit, api, busy }) {
    const [limit, setLimit] = React.useState(null);
    const [tokens, setTokens] = React.useState('');
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [budget,setBudget] = React.useState('');
    const [errors,setErrors] = React.useState('');
    const guard = selected?.guard;
    const labels = lang ? {
      title: '用量提醒', window: '当前代理最近一轮用量', threshold: '每轮令牌提醒阈值', save: '保存提醒', disable: '关闭提醒',
      on: '已启用提醒', off: '未启用提醒', failed: '无法读取提醒设置。请重试。',
    } : {
      title: 'Usage alerts', window: 'Latest reported request tokens', threshold: 'Alert at this many tokens per request (does not stop work)', save: 'Save alert', disable: 'Disable alert',
      on: 'Alert enabled', off: 'Alert disabled', failed: 'Could not load alert settings. Try again.',
    };
    const sessionId = data?.sessionId;
    const agentId = selected?.id;
    React.useEffect(() => {
      if (!sessionId || !agentId) { setLimit(null); setTokens(''); return; }
      let alive = true;
      setLoading(true); setError('');
      api('limits', { sessionId, agentId, action: 'list' }).then(result => {
        if (!alive) return;
        setLimit(result.limit ?? null);
        setTokens(result.limit ? String(result.limit.tokensPerTurn) : '');
      }).catch(() => { if (alive) setError(labels.failed); }).finally(() => { if (alive) setLoading(false); });
      return () => { alive = false; };
    }, [sessionId, agentId]);
    const save = event => {
      event.preventDefault();
      const amount = Number(tokens);
      if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100_000_000) {
        setError(lang ? '请输入有效的正整数令牌数。' : 'Enter a valid positive whole-number token count.');
        return;
      }
      submit('limits', { agentId, action: 'set', tokensPerTurn: amount }, () => setLimit({ enabled: true, tokensPerTurn: amount }));
    };
    const disable = () => submit('limits', { agentId, action: 'disable' }, () => { setLimit(null); setTokens(''); });
    if (!sessionId || !agentId) return h('section', { className: 'of-stack', 'aria-label': labels.title }, labels.title);
    return h('section', { className: 'of-stack', 'aria-label': labels.title },
      h('strong', null, labels.title),
      h('small', null, `${labels.window}: ${selected.tokens ?? '—'}`),
      h('p', { role: 'status' }, loading ? '…' : limit ? labels.on : labels.off),
      h('form', { className: 'of-line', onSubmit: save },
        h('label', null, labels.threshold,
          h('input', { type: 'number', min: 1, max: 100000000, step: 1, value: tokens, disabled: busy || loading, onChange: event => setTokens(event.target.value) })),
        h('button', { type: 'submit', disabled: busy || loading }, labels.save),
        limit && h('button', { type: 'button', disabled: busy || loading, onClick: disable }, labels.disable)),
      error && h('div', { role: 'alert' }, error),
      selected.parentId === sessionId ? <article>
        <strong>{lang?'临时运行限制':'Temporary step guard'} · {selected.name}</strong>
        <small>{lang?'仅统计启用后的用量。达到限制后阻止下一步，不中断当前请求。重新加载插件或会话后失效。':'Counts from activation. Stops the next step, not an in-flight request. Ends on plugin or session reload.'}</small>
        {guard ? <>
          <span role="status">{guard.reason ? (lang?'已触发限制':'Guard triggered') : (lang?'正在监控':'Monitoring')}</span>
          {guard.budget && <span>{lang?'已报告令牌':'Reported tokens'}: {guard.used} / {guard.budget}</span>}
          {guard.maxErrors && <span>{lang?'连续工具错误':'Consecutive tool errors'}: {guard.errors} / {guard.maxErrors}</span>}
          {guard.unmetered>0 && <small>{lang?'无用量数据的请求':'Attempts without usage data'}: {guard.unmetered}</small>}
          <button disabled={busy} onClick={()=>submit('guard',{agentId,action:'release'})}>{lang?'解除限制，不重发任务':'Release guard without resending'}</button>
        </> : <form className="of-stack" onSubmit={event=>{
          event.preventDefault();
          submit('guard',{agentId,action:'arm',budget:budget?Number(budget):null,maxErrors:errors?Number(errors):null});
        }}>
          <label>{lang?'累计令牌预算':'Reported token budget'}<input type="number" min={1} max={100000000} value={budget} onChange={e=>setBudget(e.target.value)}/></label>
          <label>{lang?'连续工具错误限制':'Consecutive tool error limit'}<input type="number" min={1} max={100} value={errors} onChange={e=>setErrors(e.target.value)}/></label>
          <button disabled={busy || (!budget && !errors)}>{lang?'启用限制':'Start guard'}</button>
        </form>}
      </article> : <small>{lang?'请在父会话中选择直属子代理以管理运行限制。':'Select a direct child from its parent session to manage step guards.'}</small>);
  };
}
