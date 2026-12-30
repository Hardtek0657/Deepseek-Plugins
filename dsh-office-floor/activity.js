const WINDOW = 128;
const plainText = message => (Array.isArray(message?.content) ? message.content : [])
  .filter(block => block?.type === 'text' && typeof block.text === 'string')
  .map(block => block.text).join('').slice(0, 2000);

const safeName = value => typeof value === 'string' ? value.slice(0, 200) : null;
const number = value => Number.isFinite(value) && value >= 0 ? value : 0;

export async function summarize(ctx, agent, cwd, messages, handoffs = []) {
  const { session, id, status } = agent;
  const child = session.header.origin === 'subagent';
  const title = ctx.get('sessionTitle')?.get(session)?.title;
  let name = title || `${child ? 'Agent' : 'Lead'} ${id.slice(0, 8)}`;
  if (child) {
    try { name = ctx.get('subagents')?.namesOf(agent).self ?? name; }
    catch { /* A retiring subagent can outlive its tree registration. */ }
  }
  const end = Math.max(session.inheritedEventCount ?? 0, session.seq ?? 0);
  const from = Math.max(session.inheritedEventCount ?? 0, end - WINDOW);
  const events = await session.readEvents(from, end);
  let reply = null, tokens = null, context = null;
  const usage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  const toolCalls = new Map(), approvals = new Map();
  const timeline = [], turns = [];
  const seen = new Set();
  function addUser(message, ts) {
    if (!message?.id || seen.has(message.id)) return;
    const source = message.source;
    if (source?.kind === 'agent-message' || source?.kind === 'subagent-settled') {
      seen.add(message.id);
      handoffs.push({id:message.id,from:source.senderSessionId,to:id,kind:source.kind,ts});
      return;
    }
    if (source?.kind !== 'user') return;
    seen.add(message.id);
    const text = plainText(message);
    if (!text) return;
    turns.push({role:'user',text,ts});
    if (message.source.rpcId?.startsWith('office-floor:')) messages.push({id:message.id,to:id,from:'user',text,ts});
  }
  for (const { type, data = {}, time } of events) {
    if (type === 'assistant/message' && !data.interrupted) {
      const text = plainText(data.message);
      if (text) {
        reply = text;
        turns.push({ role: 'assistant', text, ts: time });
      }
      const u = data.usage ?? {};
      if (context?.contextWindow && Number.isFinite(u.inputTokens)) context.inputTokens = number(u.inputTokens);
      usage.inputTokens += number(u.inputTokens);
      usage.outputTokens += number(u.outputTokens);
      const total = u.totalTokens ?? (Number.isFinite(u.inputTokens) ? u.inputTokens + number(u.outputTokens) : null);
      usage.totalTokens += number(total);
      if (Number.isFinite(total)) tokens = total;
    }
    if (type === 'user/message') addUser(data,time);
    if (type === 'tool/call') {
      const callId = data.callId;
      const tool = safeName(data.name);
      if (typeof callId === 'string' && tool) toolCalls.set(callId, { tool, ts: time });
    }
    if (type === 'tool/result' && typeof data.message?.toolCallId === 'string') {
      const call = toolCalls.get(data.message.toolCallId);
      if (call) {
        timeline.push({ type: 'tool', tool: call.tool, ok: !data.message.isError, ts: time ?? call.ts });
        toolCalls.delete(data.message.toolCallId);
      }
    }
    if (type === 'approval/asked' && typeof data.id === 'string') {
      approvals.set(data.id, { id: data.id, tool: safeName(data.toolName), ts: time });
    }
    if (type === 'approval/decided' && typeof data.id === 'string') approvals.delete(data.id);
    if (type === 'request/context') {
      context = { contextWindow: number(data.contextWindow), model: safeName(data.model) };
    }
    if (type === 'agent/inbox/spliced') {
      for (const message of data.inserted ?? []) addUser(message,time);
    }
  }
  for (const call of toolCalls.values()) timeline.push({ type: 'tool', tool: call.tool, ok: null, ts: call.ts });
  return { id, name, title: title || name, role: child ? 'subagent' : 'lead', parentId: child ? session.header.parentSession : null,
    status: approvals.size ? 'waiting' : status, cwd, model: agent.model.current()?.model ?? null, tokens, reply,
    tool: status === 'running' ? [...toolCalls.values()].at(-1)?.tool ?? null : null,
    usage: { ...usage, window: WINDOW }, timeline: timeline.slice(-32), turns: turns.slice(-12),
    approvals: [...approvals.values()].slice(-16), context };
}
