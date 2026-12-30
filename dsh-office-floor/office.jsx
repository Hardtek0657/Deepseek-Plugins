import { createOfficeScene, createFallbackScene, drawPortrait } from './scene.js'
import { makeBoard } from './Board.jsx'
import { makeMonitor } from './Monitor.jsx'
import { makeRoster } from './Roster.jsx'
import { makeHive } from './Hive.jsx'
import { makeLimits } from './Limits.jsx'
import { noteLinks } from './links.js'
import en from './locale/en.json'
import zh from './locale/zh.json'
import css from './office.css' with { type: 'text' }

const base = 'api/office-floor/'
const tabs = ['floor', 'roster', 'monitor', 'kanban', 'hive', 'memory', 'automation', 'limits']
const labels = {
  floor: ['Floor','平面图'], monitor: ['Monitor','监控'], kanban: ['Kanban','看板'], hive: ['Hive','消息'], memory: ['Memory','记忆'],
  roster:['Roster','花名册'], limits:['Alerts','提醒'], conversation:['Open conversation','打开会话'],
  files:['Files','文件'], terminal:['Terminal','终端'], schedules:['Schedules','计划任务'], plugins:['Plugins','插件'],
  review:['Review requests','查看请求'], share:['Copy note to agent draft','复制笔记到消息草稿'],
  manage:['Brief the lead','向主管交办任务'], delegate:['Coordinate this request using the available Harness agents. Delegate only where useful and report the result.','请使用可用的代理协调此请求，按需委派并汇报结果。'],
  notes: ['Search notes','搜索笔记'], create: ['New note','新建笔记'], save: ['Save note','保存笔记'], name: ['Title','标题'], body: ['Note','内容'], saved: ['Saved','已保存'],
  discard: ['Discard unsaved changes?','放弃未保存的修改？'], noNotes: ['No matches. Change the search or add a note.','没有匹配的笔记。请更改搜索或添加笔记。'],
  loading: ['Loading office…','正在加载办公室…'], missing: ['Map unavailable. Check your local map and tilesets.','地图不可用。请检查本地地图和图块。'],
  agent: ['Agent','代理'], usage: ['Last request tokens','上次请求令牌数'], sent: ['Message accepted','消息已接收'],
  reply: ['Latest reply','最近回复'], art: ['Office art','办公室美术'], pause: ['Pause motion','暂停动画'], play: ['Resume motion','恢复动画'],
  retry: ['Retry','重试'],
  workspace: ['Open a session in a workspace first.','请先打开工作区中的会话。'], readError: ['Could not refresh the office','无法刷新办公室'],
  pick: ['Select an agent here or in the roster','在图中或名单中选择代理'],
  standard: ['Standard floor','标准办公室'],
  linkHelp:['Type [[Note title]] to link notes. Links stay local and are not expanded in drafts.','输入 [[笔记标题]] 创建本地链接，草稿不会自动包含链接内容。'],
  outgoing:['Linked notes','链接的笔记'],incoming:['Referenced by','引用此笔记'],unresolved:['Missing or duplicate titles','标题不存在或重复'],recipient:['Draft recipient','草稿收件人'],
  automation:['Automation','自动化'], deliveries:['Recent deliveries','最近投递'], next:['Next delivery','下次投递'],
  scheduleScope:['Schedules targeting a live session here or explicitly creating a session in this workspace. Manage them in Harness Schedules.','显示目标为本工作区活动会话或在这里创建会话的计划。请在计划任务中管理。'],
  noSchedules:['No matching schedules. Open Schedules to create one.','没有匹配的计划。请打开计划任务创建。'],
  receipt:['Delivered to the inbox, not necessarily completed. Only live local targets from the last 20 receipts are shown.','仅显示最近 20 条记录中本地活动会话的收件确认，不表示任务已完成。'],
  noReceipts:['No matching delivery receipts.','没有匹配的投递记录。'],newSession:['New session','新会话'],
  active:['Active','启用'],paused:['Paused','已暂停'],ended:['Ended','已结束'],queued:['Queued or running','已排队或运行中'],
}
async function api(route, body, signal) {
  const response = await fetch(base + route, {signal, ...(body && {method:'POST', headers:{'Content-Type':'application/json','x-office-floor':'1'}, body:JSON.stringify(body)})})
  const result = response.headers.get('content-type')?.includes('application/json') && await response.json()
  if (!response.ok || !result || result.ok === false) throw new Error(result?.error || `HTTP ${response.status}`)
  return result
}
function image(name) {
  const img = new Image()
  img.src = base + 'assets/' + name + '.png'
  return img.decode().then(() => img)
}
window.__ModuleLoader__.load({
  id:'@local/dsh-office-floor',
  factory(require) {
    const React = require('react')
    const {createElement:h, useState, useEffect, useRef, useCallback} = React
    const Board = makeBoard(React), Monitor = makeMonitor(React), Roster = makeRoster(React), Hive = makeHive(React), Limits = makeLimits(React)

    function Portrait({agent}) {
      const ref = useRef(null)
      useEffect(()=>drawPortrait(ref.current.getContext('2d'),agent,96),[agent.id,agent.role])
      return <canvas ref={ref} width={96} height={96} aria-hidden="true" style={{width:48,height:48,imageRendering:'pixelated'}}/>
    }

    function Floor({agents, selected, choose, interiors, hasMap, t, messages, tasks}) {
      const canvas = useRef(null), hits = useRef([])
      const [paused, pause] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
      const [scene, setScene] = useState(null), [attempt, retry] = useState(0)
      const start = Math.floor(Math.max(0,agents.indexOf(selected)) / 17) * 17
      useEffect(() => {
        if (!hasMap) { setScene(() => createFallbackScene()); return }
        const controller = new AbortController()
        setScene(null)
        Promise.all([api('assets/office.tmj', null, controller.signal), image('a5-office-floors-walls'), image('office-tileset'), interiors ? image('interiors') : null])
          .then(args => { if (!controller.signal.aborted) { const draw = createOfficeScene(...args); setScene(() => draw) } })
          .catch(() => { if (!controller.signal.aborted) setScene(false) })
        return () => controller.abort()
      }, [hasMap, interiors, attempt])
      useEffect(() => {
        if (!scene) return
        const el = canvas.current, ctx = el.getContext('2d')
        const page = agents.slice(start, start+17)
        let frame, last = -Infinity
        function draw(now) {
          if (now - last >= 50) {
            last = now
            const {width:w,height:h} = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1
            if (el.width !== Math.round(w*dpr)) el.width = Math.round(w*dpr)
            if (el.height !== Math.round(h*dpr)) el.height = Math.round(h*dpr)
            ctx.setTransform(dpr,0,0,dpr,0,0)
            hits.current = scene(ctx,w,h,now,page,selected?.id,paused,{messages,tasks}).reverse()
          }
          if (!paused && page.length) frame = requestAnimationFrame(draw)
        }
        const resize = new ResizeObserver(() => { cancelAnimationFrame(frame); last = -Infinity; draw(performance.now()) })
        resize.observe(el)
        return () => { resize.disconnect(); cancelAnimationFrame(frame) }
      }, [scene,agents,selected,paused,messages,tasks])
      function pick(event) {
        const {left,top} = canvas.current.getBoundingClientRect()
        const hit = hits.current.find(({x,y,w,h}) => event.clientX >= left+x && event.clientX <= left+x+w && event.clientY >= top+y && event.clientY <= top+y+h)
        if (event.type === 'pointermove') event.currentTarget.style.cursor = hit ? 'pointer' : 'default'
        else if (hit) choose(hit.id)
      }
      return <section className="of-map">
        {scene ? <canvas ref={canvas} aria-label={t('floor')} onClick={pick} onPointerMove={pick}/> : <div role="status">{scene === false ? <>{t('missing')} <button onClick={() => retry(attempt+1)}>{t('retry')}</button></> : t('loading')}</div>}
        <footer>{scene && agents.length > 0 && <span>{t('pick')} · {start+1}–{Math.min(start+17,agents.length)} / {agents.length}</span>}
          {hasMap ? <span>{t('art')}: <a href="https://limezu.itch.io/" target="_blank" rel="noreferrer">LimeZu</a></span> : t('standard')}
          {scene && agents.length > 0 && <button onClick={() => pause(!paused)}>{t(paused?'play':'pause')}</button>}
        </footer>
      </section>
    }

    function Automation({data,t,openSession}) {
      const [items,list] = useState(null), [id,select] = useState(null), [records,history] = useState(null)
      const [error,fail] = useState(''), [retry,refresh] = useState(0)
      useEffect(()=>{
        const controller = new AbortController()
        const {signal} = controller
        const load = async () => {
          try {
            const sessionId=data.sessionId
            const result = await api('automation',{sessionId},signal)
            if (signal.aborted) return
            list(result.items)
            if (id && result.items.some(item=>item.id===id)) {
              const page = await api('automation',{sessionId,id},signal)
              if (!signal.aborted) history(page.records)
            } else if (id) select(null)
            if (!signal.aborted) fail('')
          } catch(e) { if (!signal.aborted) fail(e.message) }
        }
        load()
        return ()=>controller.abort()
      },[data.sessionId,id,retry])
      const name = key => data.agents.find(a=>a.id===key)?.name || key
      const date = time => new Date(time).toLocaleString()
      return <section className="of-stack">
        <div className="of-line"><span>{t('scheduleScope')}</span><button onClick={()=>refresh(retry+1)}>{t(error?'retry':'refresh')}</button></div>
        {error ? <p role="alert">{error}</p> : !items ? <p role="status">{t('loading')}</p> : !items.length ? <p>{t('noSchedules')}</p> : items.map(item=><article key={item.id}>
          <strong>{item.title}</strong>
          <span>{item.agentId?name(item.agentId):t('newSession')} · {item.kind} · {t(item.status)}{item.active && ` · ${t('queued')}`}</span>
          {item.scheduledAt && <span>{t('next')}: {date(item.scheduledAt)}</span>}
          <button aria-expanded={item.id===id} onClick={()=>{history(null);select(item.id===id?null:item.id)}}>{t('deliveries')}</button>
          {item.id===id && <><small>{t('receipt')}</small>{!records ? t('loading') : !records.length ? t('noReceipts') : records.map((r,i)=><div className="of-line" key={i}>
            <time dateTime={r.deliveredAt}>{date(r.deliveredAt)}</time><button onClick={()=>openSession(r.targetSessionId)}>{t('conversation')}: {name(r.targetSessionId)}</button>
          </div>)}</>}
        </article>)}
      </section>
    }

    function Notes({sessionId,t,visible,share,agents,selected}) {
      const [recipient,setRecipient] = useState('')
      const [notes,list] = useState(null), [query,search] = useState(''), [note,edit] = useState({title:'',text:''})
      const [error,fail] = useState(''), [busy,wait] = useState(false), [saved,mark] = useState(false)
      const original = notes?.find(n => n.id === note.id)
      const dirty = note.title !== (original?.title ?? '') || note.text !== (original?.text ?? '')
      const found = notes?.filter(n => (n.title+'\n'+n.text).toLowerCase().includes(query.trim().toLowerCase()))
      async function load() {
        fail('')
        try { list((await api('memory',{action:'list',sessionId})).notes) } catch(e) { fail(e.message) }
      }
      useEffect(() => { if (visible) { load(); setRecipient(selected?.id || '') } }, [visible,sessionId])
      function open(next) { if (!dirty || confirm(t('discard'))) { edit(next); mark(false) } }
      async function save(e) {
        e.preventDefault(); wait(true); fail('')
        try {
          const result = await api('memory',{...note,action:'save',sessionId})
          list(result.notes); edit(result.notes[0]); mark(true); search('')
        } catch(e) { fail(e.message) } finally { wait(false) }
      }
      if (!visible) return null
      const target = agents.find(a=>a.id===recipient)
      const links = noteLinks(notes || [],note)
      return <div className="of-grid of-notes">
        <section className="of-stack"><input type="search" aria-label={t('notes')} placeholder={t('notes')} value={query} onChange={e=>search(e.target.value)}/>
          <button disabled={busy} onClick={()=>open({title:'',text:''})}>{t('create')}</button>
          {found?.map(n=><button key={n.id} disabled={busy} aria-pressed={note.id===n.id} onClick={()=>open(n)}>{n.title}</button>)}
          {!notes && !error && t('loading')}{found?.length===0 && t('noNotes')}
        </section>
        <form className="of-stack" onSubmit={save}>
          {error && <div role="alert">{error} <button type="button" onClick={load}>{t('refresh')}</button></div>}
          <input aria-label={t('name')} placeholder={t('name')} disabled={busy} maxLength={120} value={note.title} onChange={e=>{edit({...note,title:e.target.value}); mark(false)}}/>
          <textarea aria-label={t('body')} disabled={busy} rows={14} maxLength={32768} value={note.text} onChange={e=>{edit({...note,text:e.target.value}); mark(false)}}/>
          <button disabled={!notes || busy || !dirty || !note.title.trim()}>{saved?t('saved'):t('save')}</button>
          <small>{t('linkHelp')}</small>
          {['outgoing','incoming'].map(key=>links[key].length>0 && <div key={key} className="of-line">{t(key)}: {links[key].map(n=><button key={n.id} type="button" disabled={busy} onClick={()=>open(n)}>{n.title}</button>)}</div>)}
          {links.unresolved.length>0 && <small>{t('unresolved')}: {links.unresolved.join(', ')}</small>}
          <label>{t('recipient')}<select value={target?.id || ''} onChange={e=>setRecipient(e.target.value)}>
            {!target && <option value="">{t('agent')}</option>}
            {agents.map(a=><option key={a.id} value={a.id}>{a.name} · {a.id.slice(0,8)}</option>)}
          </select></label>
          <button type="button" disabled={!target || !note.text.trim() || busy} onClick={()=>share(target,`${note.title}\n${note.text}`)}>{t('share')}</button>
        </form>
      </div>
    }

    function Office({sessionId,t,lang,openSession,navigate,openTab,pickOffice,offices,officeError,loadOffices,changeModel}) {
      const [data,setData] = useState(null), [tab,show] = useState('floor'), [id,select] = useState(null)
      const [drafts,draft] = useState({}), [busy,wait] = useState(false)
      const [error,fail] = useState(''), [offline,disconnect] = useState(''), [notice,notify] = useState('')
      const current = useRef(null)
      const refresh = useCallback(async () => {
        current.current?.abort()
        const request = current.current = new AbortController()
        try {
          const state = await api('state'+(sessionId?'?sessionId='+encodeURIComponent(sessionId):''),null,request.signal)
          if (!request.signal.aborted) { setData(state); disconnect('') }
        } catch(e) { if (!request.signal.aborted) disconnect(e.message) }
        finally { if (current.current === request) current.current = null }
      },[sessionId])
      useEffect(() => {
        refresh()
        const timer = setInterval(()=>{ if (!document.hidden && !current.current) refresh() },3000)
        return () => { clearInterval(timer); current.current?.abort() }
      },[refresh])
      const {agents=[],tasks=[],messages=[],handoffs=[]} = data || {}
      const [seen,setSeen] = useState(null)
      useEffect(()=>{
        if (data && (tab==='hive' || seen?.sessionId!==data.sessionId)) {
          setSeen({sessionId:data.sessionId,ids:new Set(handoffs.map(row=>row.id))})
        }
      },[tab,data])
      const unread = seen?.sessionId===data?.sessionId && seen && tab!=='hive' ? handoffs.filter(row=>!seen.ids.has(row.id)).length : 0
      const selected = agents.find(a=>a.id===(id ?? data.sessionId))
      const lead = agents.find(a=>a.id===data.sessionId && a.role==='lead') || agents.find(a=>a.id===selected?.parentId && a.role==='lead')
      const pending = agents.filter(a=>a.approvals?.length)
      const text = drafts[selected?.id] || ''
      const status = a => t(({running:'statusRunning',waiting:'statusWaiting',idle:'statusIdle'})[a.status]) || a.status
      const choose = key => { select(key); notify(''); show('floor') }
      async function submit(route,body,done) {
        if (busy) return
        wait(true); fail(''); notify('')
        try {
          const result = await api(route,{...body,sessionId:data.sessionId})
          await done?.(result)
          if (result.warning) notify(result.warning)
          await refresh()
        }
        catch(e) { fail(e.message) } finally { wait(false) }
      }
      function append(agent,value) {
        draft(old=>({...old,[agent.id]:[old[agent.id],value].filter(Boolean).join('\n\n')}))
        choose(agent.id)
      }
      const shared = {data,selected,submit,lang,busy,choose,api,openSession}
      const roster = <select aria-label={t('agent')} value={selected?.id || ''} onChange={e=>select(e.target.value)}>
        {!selected && <option value="" disabled>{lang?'请选择代理':'Choose an agent'}</option>}
        {agents.map(a=><option key={a.id} value={a.id}>{a.name} · {status(a)} · {a.title}</option>)}
      </select>
      return <div className="of-root"><style>{css}</style>
        <header><h2>{t('title')}</h2><nav>{tabs.map(key=><button key={key} disabled={busy || (!data?.sessionId && key!=='floor')} aria-pressed={tab===key} onClick={()=>show(key)}>{t(key)}{key==='hive' && unread>0 && ` (${unread})`}</button>)}</nav>
          <button onClick={()=>{refresh();loadOffices()}}>{t('refresh')}</button></header>
        <label>{lang?'工作区和主会话':'Workspace and lead'}
          <select disabled={busy} value={sessionId || ''} onChange={e=>{
            if (confirm(lang?'切换会话将关闭当前面板并丢弃未保存的草稿。继续？':'Switch sessions and discard unsaved Office Floor drafts?')) pickOffice(e.target.value)
          }}>
            {!offices.some(o=>o.id===sessionId) && <option value={sessionId || ''} disabled>{sessionId || (lang?'请选择会话':'Choose a live session')}</option>}
            {offices.map(o=><option key={o.id} value={o.id}>{o.cwd} · {o.title} · {o.id.slice(0,8)}</option>)}
          </select>
        </label>
        {officeError && <div role="alert">{officeError}</div>}
        {offline && <div role="alert">{t('readError')}: {offline}</div>}
        {error && <div role="alert">{error}</div>}{notice && <div role="status">{notice}</div>}
        {!data ? !offline && t('loading') : <>
          <div className="of-line of-workspace"><small>{data.hiveDir || t('workspace')}</small>
            {sessionId && openTab && ['files','terminal'].map(kind=><button key={kind} onClick={()=>{try {openTab(kind)} catch(e){fail(e.message)}}}>{t(kind)}</button>)}
            {['schedules','plugins'].map(key=><button key={key} onClick={()=>{try {navigate(key)} catch(e){fail(e.message)}}}>{t(key)}</button>)}
          </div>
          {pending.length>0 && <div className="of-line">{t('review')}: {pending.map(a=><button key={a.id} onClick={()=>openSession(a.id)}>{a.name} ({a.approvals.length})</button>)}</div>}
          {agents.filter(a=>a.guard?.reason).map(a=><div key={a.id} className="of-line" role="status">
            {a.name} · {a.guard.reason==='tokens' ? (lang?'已达到令牌预算':'Token budget reached') : (lang?'已达到工具错误限制':'Tool error limit reached')}
            {a.parentId===data.sessionId ? <button onClick={()=>{select(a.id);show('limits')}}>{t('limits')}</button> : <button onClick={()=>openSession(a.parentId)}>{lang?'打开父会话':'Open parent session'}</button>}
          </div>)}
          {data.alerts===null && <div role="alert">{lang?'无法读取用量提醒。':'Cannot read usage alerts.'}</div>}
          {data.alerts?.length>0 && <div className="of-line" role="status">{lang?'已达到单次请求阈值':'Request token threshold reached'}: {agents.filter(a=>data.alerts.includes(a.id)).map(a=><button key={a.id} onClick={()=>{select(a.id);show('limits')}}>{a.name} · {a.tokens}</button>)}</div>}
          {tab==='floor' && <div className="of-grid">
            <Floor agents={agents} selected={selected} choose={choose} hasMap={data.hasMap} interiors={data.hasInteriors} t={t} messages={[...messages,...handoffs.filter(row=>row.kind==='agent-message')]} tasks={tasks}/>
            <aside className="of-stack">{agents.length>0 && roster}{selected ? <>
              <div className="of-line"><Portrait agent={selected}/><strong style={{flex:1}}>{selected.title}</strong></div>
              <span>{t(selected.role==='lead'?'roleLead':'roleSubagent')} · {status(selected)}</span>
              <small>{selected.model} {selected.tokens != null && `${t('usage')}: ${selected.tokens}`}</small>
              {selected.tool && <small>{selected.tool}</small>}
              <button onClick={()=>openSession(selected.id)}>{t('conversation')}</button>
              {lead && <button onClick={()=>append(lead,t('delegate')+'\n')}>{t('manage')}: {lead.name}</button>}
              {selected.reply && <details open><summary>{t('reply')}</summary><p>{selected.reply}</p></details>}
              <form className="of-stack" onSubmit={e=>{e.preventDefault();submit('send',{agentId:selected.id,text:text.trim()},()=>{draft(old=>({...old,[selected.id]:''})); notify(t('sent')+': '+selected.name)})}}>
                <textarea aria-label={t('sendPlaceholder')} rows={4} disabled={busy} placeholder={t('sendPlaceholder')} value={text} onChange={e=>draft({...drafts,[selected.id]:e.target.value})}/>
                {text.length>32000 && <small role="alert">{text.length} / 32000</small>}
                <button disabled={busy || !text.trim() || text.length>32000 || !!offline}>{t('send')}</button>
              </form></> : agents.length ? (lang?'该代理已离线。请选择其他代理。':'That agent is no longer on this floor. Choose another agent.') : t('empty')}</aside>
          </div>}
          {data.sessionId && <React.Fragment key={data.sessionId}>
            {tab==='monitor' && <Monitor {...shared}/>}
            {tab==='kanban' && <Board {...shared}/>}
            {tab==='roster' && <Roster {...shared} changeModel={changeModel}/>}
            {tab==='hive' && <Hive {...shared}/>}
            {tab==='automation' && <Automation data={data} t={t} openSession={openSession}/>}
            {tab==='limits' && <>{roster}<Limits key={selected?.id} {...shared}/></>}
            <Notes sessionId={data.sessionId} t={t} visible={tab==='memory'} share={append} agents={agents} selected={selected}/>
          </React.Fragment>}
        </>}
      </div>
    }
    return {inject:['slots','locale','uiWorkspace','sessions','layout'],apply(ctx) {
      const locale = ctx.locale
      const subagents = ctx.get('remote.subagents')
      const changeModel = subagents && (async selection=>{
        const result = await subagents.selectModelByUser(selection)
        if (!result.ok) throw new Error(result.error.message)
      })
      const openSession = (id,address) => ctx.uiWorkspace.openSession(address ?? ctx.sessions.subagentAddress(id) ?? id)
      const navigate = id => ctx.layout.selectPanel(id)
      const sidebar = ctx.get('sidebarRight')
      const openTab = sidebar && (kind => {sidebar.openTab(kind); navigate(null)})
      const language = () => locale.getLocale().active.startsWith('zh') ? 1 : 0
      function Panel({useSessions}) {
        const lang = React.useSyncExternalStore(fn=>locale.subscribe(fn),language)
        const active = useSessions(s=>Object.values(s.byId).find(a=>a.retainedBy.mainView)?.id)
        const [choice,pickOffice] = useState(null)
        const sessionId = choice ?? active
        const [offices,setOffices] = useState([]), [officeError,setOfficeError] = useState('')
        const loadOffices = useCallback(async ()=>{
          try { setOffices((await api('offices')).offices); setOfficeError('') }
          catch(e) { setOfficeError(e.message) }
        },[])
        useEffect(()=>{loadOffices()},[loadOffices,active])
        const t = key => labels[key]?.[lang] ?? (lang?zh:en)[key]
        return <Office key={sessionId} sessionId={sessionId} t={t} lang={lang} openSession={openSession} navigate={navigate} openTab={active===sessionId ? openTab : null} pickOffice={pickOffice} offices={offices} officeError={officeError} loadOffices={loadOffices} changeModel={changeModel}/>
      }
      ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:'office-floor',order:40,label:()=>language()?zh.panelLabel:en.panelLabel},({size})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="2" y="3" width="20" height="18" rx="2"/><path d="M2 11h6m4 0h10M13 3v8M9 11v10m6-4h4"/></svg>))
      ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:'office-floor'},Panel))
    }}
  },
})
