export const inject = ['agents'];

function summarizeAgent(agent) {
  const session = agent.session;
  const id = session?.id ?? agent.id ?? String(Math.random());
  const title = session?.title || agent.name || 'Agent';
  const status = agent.status || (agent.busy ? 'running' : 'idle');
  const parentId = agent.parentSessionId ?? session?.parentId ?? null;
  const cwd = session?.cwd ?? null;
  return {
    id,
    name: agent.name || title,
    title,
    role: parentId ? 'subagent' : 'lead',
    parentId,
    status,
    cwd,
  };
}

export const client = {
  getFloorState(ctx) {
    const list = typeof ctx.agents?.list === 'function' ? ctx.agents.list() : [];
    return {
      updatedAt: Date.now(),
      agents: list.map(summarizeAgent),
    };
  },
  async sendMessage(ctx, { agentId, text } = {}) {
    if (!agentId || !text || typeof text !== 'string') {
      return { ok: false, error: 'Missing agentId or text' };
    }
    const target = ctx.agents?.get?.(agentId);
    if (!target) {
      return { ok: false, error: 'Agent not found' };
    }
    if (typeof target.send === 'function') {
      await target.send(text);
      return { ok: true };
    }
    if (typeof target.prompt === 'function') {
      await target.prompt(text);
      return { ok: true };
    }
    return { ok: false, error: 'Agent does not accept direct messages' };
  },
};

export function apply() {}
