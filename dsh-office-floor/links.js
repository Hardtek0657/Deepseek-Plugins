const normalize = title => title.trim().normalize('NFKC').toLowerCase()

export function noteLinks(notes, current) {
  const titles = new Map()
  for (const note of notes) {
    const key = normalize(note.title)
    titles.set(key, titles.has(key) ? null : note)
  }
  const links = text => new Set(Array.from(text.matchAll(/\[\[([^\[\]\r\n]{1,120})\]\]/g), match => normalize(match[1])).filter(Boolean))
  const outgoing = [], unresolved = []
  for (const key of links(current.text)) {
    const target = titles.get(key)
    if (!target) unresolved.push(key)
    else if (target.id !== current.id) outgoing.push(target)
  }
  const key = normalize(current.title)
  const incoming = current.id && titles.get(key)?.id === current.id
    ? notes.filter(note => note.id !== current.id && links(note.text).has(key)) : []
  return {outgoing,incoming,unresolved}
}
