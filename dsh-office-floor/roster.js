import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const fileName = 'roster.json';
const maxBytes = 1024 * 1024;
const valid = (value, limit) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit;
const fail = error => ({ ok: false, error });
const namePattern = /^[a-z][a-z0-9-]{0,31}$/;

function readTemplates(dir) {
  const file = path.join(dir, fileName);
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return [];
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > maxBytes) throw new Error('Unsafe or oversized roster file.');
  const items = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)));
  if (!Array.isArray(items) || items.some(item => !valid(item.id, 128) || !valid(item.role, 80) || !namePattern.test(item.name) || !valid(item.brief, 32000)) || new Set(items.map(item => item.id)).size !== items.length) throw new Error('Invalid roster file.');
  return items;
}

function writeTemplates(dir, items) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { mode: 0o700 });
  const data = JSON.stringify(items, null, 2);
  if (Buffer.byteLength(data) > maxBytes) return fail('Roster file is full.');
  const temp = path.join(dir, `${fileName}.${randomUUID()}.tmp`);
  const fd = fs.openSync(temp, 'wx', 0o600);
  let committed = false;
  try {
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
    fs.renameSync(temp, path.join(dir, fileName));
    committed = true;
  } finally {
    fs.closeSync(fd);
    if (!committed) fs.unlinkSync(temp);
  }
  return { ok: true, templates: items };
}

/** Handle user-authorized roster list, template save, hire, and safe stop actions. */
export async function roster(ctx, sessionAgent, dir, body) {
  try {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Invalid roster request.');
    if (body.action === 'team') {
      const service = ctx.get('subagents');
      if (!service?.listDescendants) return fail('Harness subagent history is unavailable.');
      const rows = await service.listDescendants(sessionAgent.id);
      const team = rows.filter(row=>row.kind==='child').map(row=>({
        id:row.id, name:row.path || row.name || row.label || row.id, label:row.label,
        mode:row.mode, parentId:row.parentId,
      }));
      return {ok:true,team,unavailable:rows.length-team.length};
    }
    if (body.action === 'model') {
      const child = valid(body.agentId,512) && ctx.agents.get(body.agentId);
      if (!child || child.session.header.origin !== 'subagent' || child.session.header.parentSession !== sessionAgent.id ||
          ctx.workingDirectory.host(child.session) || ctx.workingDirectory.get(child.session) !== ctx.workingDirectory.get(sessionAgent.session)) {
        return fail('Choose a live direct child in this workspace.');
      }
      const route = ctx.get('subagentModelSelection')?.allowedRoutes()?.find(r=>r.provider===body.route?.provider && r.model===body.route?.model);
      if (!route) return fail('Model no longer authorized. Refresh the roster.');
      return {ok:true,selection:{childSessionId:child.id,provider:route.provider,model:route.model}};
    }
    const templates = readTemplates(dir);
    if (body.action === 'list') {
      let routes = [];
      try { routes = ctx.get('subagentModelSelection')?.allowedRoutes() ?? []; } catch { return fail('Authorized model options are unavailable.'); }
      return { ok: true, templates, routes };
    }
    if (body.action === 'save') {
      const role = typeof body.role === 'string' ? body.role.trim() : '';
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const brief = typeof body.brief === 'string' ? body.brief.trim() : '';
      if (!valid(role, 80) || !namePattern.test(name) || !valid(brief, 32000)) return fail('Use a role, a lowercase agent name (letters, digits, hyphens), and a brief.');
      const item = { id: valid(body.id, 128) ? body.id : `template-${randomUUID()}`, role, name, brief };
      const next = templates.filter(template => template.id !== item.id).concat(item);
      return writeTemplates(dir, next);
    }
    if (body.action === 'hire') {
      const template = templates.find(item => item.id === body.templateId);
      if (!template) return fail('Choose a saved roster template first.');
      if (['name','role','brief'].some(key=>body[key]!==template[key])) return fail('Template changed. Refresh and review the brief before hiring.');
      const service = ctx.get('subagents');
      if (!service || !sessionAgent || service.getProvider('spawn') === undefined) return fail('The native spawn provider is unavailable.');
      const selection = ctx.get('subagentModelSelection');
      const routes = selection?.allowedRoutes();
      let agentOptions;
      if (body.route !== undefined) {
        if (!Array.isArray(routes) || !routes.some(route => route.provider === body.route.provider && route.model === body.route.model)) return fail('Choose a currently authorized model option.');
        agentOptions = { provider: body.route.provider, model: body.route.model };
      }
      agentOptions ??= selection?.defaultRoute?.();
      const activation = await service.startActivation({ provider: 'spawn', parent: sessionAgent, maxDepth:service.resolveMaxDepth(), name: template.name, label: template.role, prompt: [{ type: 'text', text: template.brief }], signal: new AbortController().signal, delivery: 'parent', ...(agentOptions ? { agentOptions: {...agentOptions,reasoningEffort:undefined} } : {}) });
      return { ok: true, activation: { childId: activation.childId, name: activation.name } };
    }
    if (body.action === 'stop') {
      if (!valid(body.agentId, 512) || body.agentId === sessionAgent?.id) return fail('Choose a child agent to stop.');
      const child = ctx.agents.get(body.agentId);
      if (!child || child.session.header.origin !== 'subagent' || child.session.header.parentSession !== sessionAgent?.id) return fail('That agent is not a live child of this session.');
      const service = ctx.get('subagents');
      if (!service) return fail('Agent controls unavailable.');
      service.interrupt(child.id, { kind: 'ancestor', agent: sessionAgent });
      return { ok: true };
    }
    return fail('Choose team, list, save, hire, or stop.');
  } catch (error) {
    return fail(error?.message || 'Roster action failed.');
  }
}

export const rosterFile = fileName;
export const rosterInternals = { readTemplates, writeTemplates };
