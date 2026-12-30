import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const maxBytes = 4 * 1024 * 1024;
const valid = (text, limit = 512) => typeof text === 'string' && text.trim().length > 0 && text.length <= limit;
const failure = error => ({ ok: false, error });

function entry(message) {
  const { id, to, from = 'user', text, ts, replyTo, threadId = replyTo ?? id } = message ?? {};
  if (!valid(id) || !valid(to) || from !== 'user' || !valid(text, 32000) || !Number.isSafeInteger(ts) || ts < 0 ||
      !valid(threadId) || (replyTo !== undefined && !valid(replyTo))) throw Error('Invalid Hive message.');
  return { id, to, from, text, ts, threadId, ...(replyTo && { replyTo }) };
}

function history(dir) {
  const folder = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (!folder) return [];
  if (!folder.isDirectory()) throw Error('Unsafe Hive folder.');
  const file = path.join(dir, 'hive.json');
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return [];
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > maxBytes) throw Error('Unsafe Hive file.');
  const records = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)));
  if (!Array.isArray(records) || new Set(records.map(m => m.id)).size !== records.length) throw Error('Invalid Hive file.');
  return records.map(entry);
}

/** Append an accepted Office Floor message to workspace history, once per message ID. */
export function recordMessage(dir, message) {
  try {
    const item = entry(message);
    const folder = fs.lstatSync(dir, { throwIfNoEntry: false });
    if (!folder) fs.mkdirSync(dir, { mode: 0o700 });
    else if (!folder.isDirectory()) throw Error('Unsafe Hive folder.');
    const file = path.join(dir, 'hive.json');
    const temp = file + '.tmp';
    const fd = fs.openSync(temp, 'wx', 0o600);
    let committed = false;
    try {
      const records = history(dir);
      if (records.some(m => m.id === item.id)) return { ok: true };
      const json = JSON.stringify([...records, item]);
      if (Buffer.byteLength(json) > maxBytes) return failure('Message accepted, but Hive history is full.');
      fs.writeFileSync(fd, json);
      fs.fsyncSync(fd);
      fs.renameSync(temp, file);
      committed = true;
      return { ok: true };
    } finally {
      fs.closeSync(fd);
      if (!committed) fs.unlinkSync(temp);
    }
  } catch {
    return failure('Message accepted, but could not save Hive history. Check the workspace.');
  }
}

/** List, broadcast, or reply with user-entered office text only. */
export async function hive(dir, body, send) {
  let messages;
  try { messages = history(dir); }
  catch { return failure('Cannot read Hive history. Check the workspace file.'); }
  const { action, recipients, text, replyTo } = body ?? {};
  if (action === 'list') return { ok: true, messages };
  if (action !== 'send' || !valid(text, 32000) || !Array.isArray(recipients) || !recipients.length || recipients.length > 50 ||
      recipients.some(id => !valid(id)) || new Set(recipients).size !== recipients.length) return failure('Choose 1–50 distinct agents and enter a message.');
  const parent = messages.find(m => m.id === replyTo);
  if (replyTo !== undefined && (!parent || recipients.length !== 1 || recipients[0] !== parent.to)) return failure('Reply to the original recipient only.');
  const accepted = [], failed = [];
  const broadcastThread = parent?.threadId ?? randomUUID();
  let warning;
  for (const to of recipients) {
    let result;
    try { result = await send(to, text.trim()); } catch { failed.push(to); continue; }
    if (!result?.ok) { failed.push(to); continue; }
    const message = entry({ id: result.message?.id ?? randomUUID(), ts: result.message?.ts ?? Date.now(), from: 'user', to,
      text: text.trim(), replyTo, threadId: broadcastThread });
    accepted.push(message);
    const saved = recordMessage(dir, message);
    if (!saved.ok) warning = saved.error;
  }
  if (!accepted.length) return failure('No agent accepted the message. Check the recipients.');
  return { ok: true, messages: accepted, failed, warning };
}

export default hive;
