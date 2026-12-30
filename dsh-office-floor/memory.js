import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const maxBytes = 2 * 1024 * 1024;
const fail = error => ({ ok: false, error });

function validContent(title, text) {
  return typeof title === 'string' && title.length <= 120 && title.trim() !== '' &&
    typeof text === 'string' && text.length <= 32768;
}

function readNotes(file) {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return [];
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > maxBytes) return null;
  const notes = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)));
  if (!Array.isArray(notes)) return null;
  const ids = new Set();
  for (const note of notes) {
    if (!note || Object.keys(note).length !== 4 || !validContent(note.title, note.text) ||
        typeof note.id !== 'string' || !/^[a-f0-9-]{36}$/.test(note.id) || ids.has(note.id) ||
        !Number.isSafeInteger(note.revision) || note.revision < 1) return null;
    ids.add(note.id);
  }
  return notes;
}

export function memory(dir, request) {
  const { action, id, title, text, revision } = request ?? {};
  if (action !== 'list' && action !== 'save') return fail('Unknown memory action.');
  if (action === 'save' && !validContent(title, text)) {
    return fail('Use a title of 1–120 characters and up to 32,768 characters of text.');
  }
  try {
    const folder = fs.lstatSync(dir, { throwIfNoEntry: false });
    if (folder && !folder.isDirectory()) return fail('Unsafe memory directory.');
    if (!folder && action === 'list') return { ok: true, notes: [] };
    if (!folder) fs.mkdirSync(dir, { mode: 0o700 });
    const file = path.join(dir, 'memory.json');
    const temp = `${file}.tmp`;
    const fd = action === 'save' ? fs.openSync(temp, 'wx', 0o600) : undefined;
    let committed = false;
    try {
      const notes = readNotes(file);
      if (!notes) return fail('Invalid or unsafe memory file.');
      if (action === 'list') return { ok: true, notes };
      if (id !== undefined) {
        const index = notes.findIndex(note => note.id === id);
        if (index < 0 || notes[index].revision !== revision || revision === Number.MAX_SAFE_INTEGER) {
          return fail('Note changed or missing. Reload before saving.');
        }
        notes.splice(index, 1);
      } else if (revision !== undefined) return fail('Missing note ID.');
      notes.unshift({ id: id ?? randomUUID(), title: title.trim(), text, revision: (revision ?? 0) + 1 });
      const data = JSON.stringify(notes);
      if (Buffer.byteLength(data) > maxBytes) return fail('Shared notes exceed 2 MiB. Shorten the note.');
      fs.writeFileSync(fd, data);
      fs.renameSync(temp, file);
      committed = true;
      return { ok: true, notes };
    } finally {
      if (fd !== undefined) {
        fs.closeSync(fd);
        if (!committed) fs.unlinkSync(temp);
      }
    }
  } catch (error) {
    return fail(error.code === 'EEXIST' ? 'Memory is busy. Retry the save.' : 'Cannot read or save shared notes.');
  }
}
