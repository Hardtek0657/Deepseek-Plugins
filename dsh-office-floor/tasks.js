import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const statuses = ['todo', 'doing', 'blocked', 'done'];
const fields = ['title', 'description', 'owner', 'ownerId', 'status'];
const actions = ['created', 'edited', 'sending', 'sent', 'refused', 'uncertain', 'reported'];
const limit = 4 * 1024 * 1024;
const failure = error => ({ ok: false, error });
const valid = (s, n) => typeof s === 'string' && s.trim() !== '' && s.length <= n;
const time = n => Number.isSafeInteger(n) && n >= 0 && n <= 8640000000000000;
const assignment = t => valid(t.owner, 512) && (t.ownerId == null || valid(t.ownerId, 512)) && statuses.includes(t.status);
const contents = t => assignment(t) && valid(t.title, 1000) && typeof t.description === 'string' && t.description.length <= 28000;

function checkDir(dir) {
  const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (stat && !stat.isDirectory()) throw new Error('Unsafe office directory.');
}

export function readTasks(dir) {
  checkDir(dir);
  const file = path.join(dir, 'tasks.json');
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return [];
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > limit) throw new Error('Unsafe or oversized task file.');
  const tasks = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)));
  if (!Array.isArray(tasks) || tasks.some(t => !t || typeof t !== 'object' || Array.isArray(t)) || new Set(tasks.map(t => t.id)).size !== tasks.length) throw new Error('Invalid task list.');
  for (const t of tasks) {
    if (!valid(t?.id, 128)) throw new Error('Invalid task id.');
    if (t.history === undefined && t.revision === undefined) {
      Object.assign(t, { history: [], revision: 0, description: t.description ?? '', ownerId: t.ownerId ?? null });
    }
    if (!contents(t) || !time(t.createdAt) || !time(t.updatedAt) || !Array.isArray(t.history) || t.revision !== t.history.length ||
      t.history.some(e => !e || !assignment(e) || !time(e.at) || !actions.includes(e.action) || (e.report !== undefined && !valid(e.report,1000)) || !Array.isArray(e.changes) || e.changes.some(f => !fields.includes(f)))) {
      throw new Error('Invalid task data.');
    }
  }
  return tasks;
}

function record(task, action, changes = []) {
  const { owner, ownerId, status } = task;
  task.updatedAt = Date.now();
  task.revision = task.history.push({ at: task.updatedAt, action, owner, ownerId, status, changes });
  return { ok: true, task };
}

function transact(dir, update) {
  checkDir(dir);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { mode: 0o700 });
  const temp = path.join(dir, 'tasks.json.tmp');
  const fd = fs.openSync(temp, 'wx', 0o600);
  let committed = false;
  try {
    const tasks = readTasks(dir);
    const result = update(tasks);
    if (!result.ok) return result;
    const data = JSON.stringify(tasks);
    if (Buffer.byteLength(data) > limit) return failure('Task file is full.');
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
    fs.renameSync(temp, path.join(dir, 'tasks.json'));
    committed = true;
    return result;
  } finally {
    fs.closeSync(fd);
    if (!committed) fs.unlinkSync(temp);
  }
}

function change(tasks, body, action) {
  const { id, revision } = body;
  const old = tasks.find(t => t.id === id);
  if (!old && (id !== undefined || action !== 'save')) return failure('Task not found.');
  if (old && revision !== undefined && revision !== old.revision) return failure('Task changed. Reopen the task before continuing.');
  const delivery = old?.history.findLast(e => ['sending', 'sent', 'uncertain', 'refused'].includes(e.action));
  if (delivery?.action === 'sending') return failure('Dispatch is pending. Check the agent conversation before taking action.');
  if (action === 'delete') {
    tasks.splice(tasks.indexOf(old), 1);
    return { ok: true };
  }
  if (action === 'dispatch') {
    if (body.title !== old.title || body.description !== old.description) return failure('Task text changed. Review the current task before dispatch.');
    if (delivery && delivery.action !== 'refused') return failure('Task already dispatched or delivery uncertain. Check the agent conversation.');
    if (old.status === 'done' || revision === undefined || !old.ownerId || body.ownerId !== old.ownerId) return failure('Select an active owner and save this open task before dispatch.');
    return record(old, 'sending');
  }
  const task = old ?? { id: `task-${randomUUID()}`, createdAt: Date.now(), description: '', owner: 'lead', ownerId: null, status: 'todo', history: [] };
  const next = { ...task };
  for (const field of fields) if (body[field] !== undefined) next[field] = body[field];
  if (next.owner !== task.owner && body.ownerId === undefined) next.ownerId = null;
  if (!contents(next)) return failure('Check the task title, description, owner and status.');
  next.title = next.title.trim();
  next.owner = next.owner.trim();
  const changes = fields.filter(f => task[f] !== next[f]);
  if (old && !changes.length) return { ok: true, task };
  if (!old) tasks.push(task);
  Object.assign(task, next);
  return record(task, old ? 'edited' : 'created', changes);
}

export function assignedTo(task, agentId) {
  const last = task.history.findLast(e=>e.action==='sent' || e.changes.includes('ownerId'));
  return task.ownerId===agentId && last?.action==='sent' && last.ownerId===agentId;
}

export function reportTask(dir,agentId,{id,status,report}) {
  if (!valid(id,128) || !['doing','blocked','done'].includes(status) || (report!==undefined && !valid(report,1000))) return failure('Invalid task status or progress report.');
  return transact(dir,tasks=>{
    const task = tasks.find(t=>t.id===id);
    if (!task || !assignedTo(task,agentId)) return failure('Task not assigned to this agent.');
    const changes = task.status===status ? [] : ['status'];
    if (!changes.length && (!report || task.history.at(-1)?.report===report.trim())) return {ok:true,task};
    task.status=status;
    const result = record(task,'reported',changes);
    if (report) task.history.at(-1).report=report.trim();
    return result;
  });
}

export async function runTask(dir, body, send) {
  const action = body?.action ?? 'save';
  if (!body || typeof body !== 'object' || Array.isArray(body) || !['save', 'delete', 'dispatch'].includes(action)) return failure('Invalid task action.');
  if (action === 'dispatch' && typeof send !== 'function') return failure('Dispatch unavailable.');
  let result;
  try { result = transact(dir, tasks => change(tasks, body, action)); }
  catch (error) { return failure(error.code === 'EEXIST' ? 'Task board busy. Refresh before retrying.' : 'Check the workspace and task file.'); }
  if (!result.ok || action !== 'dispatch') return result;

  // Commit the reservation before steering. Losing the acknowledgement must never trigger an automatic resend.
  const task = result.task;
  const unknown = failure('Dispatch outcome uncertain. Check the agent conversation. Do not resend.');
  let response;
  const brief = body.coordinate===true ? 'Coordinate this task as lead. Check existing agents first. Delegate independent work only when useful through native Harness tools. Respect permissions and ask the user before expanding scope. Verify results before marking done.\n\n' : '';
  try { response = await send(task.ownerId, `${brief}Task ${task.id}: ${task.title}\n\n${task.description}\n\nUse office_task with this ID and a short, non-sensitive report to record progress, blockers and the verified outcome.`); }
  catch { response = null; }
  try {
    const saved = transact(dir, tasks => {
      const current = tasks.find(t => t.id === task.id);
      if (current?.revision !== task.revision || current.history.at(-1)?.action !== 'sending') return unknown;
      if (response?.ok === false) return record(current, 'refused');
      if (response?.ok !== true) return record(current, 'uncertain');
      const moved = current.status !== 'doing';
      current.status = 'doing';
      return record(current, 'sent', moved ? ['status'] : []);
    });
    if (!saved.ok) return unknown;
    if (response?.ok === false) return failure(response.error || 'Agent rejected the task.');
    return response?.ok === true ? saved : unknown;
  } catch { return unknown; }
}
