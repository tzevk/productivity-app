import { db, handler, oid, clean, out } from './_lib/core.js'
import { connectedIds } from './connections.js'

const FIELDS = ['title', 'notes', 'status', 'priority', 'tags', 'due', 'time', 'subtasks', 'order', 'projectId']
const STATUS = ['todo', 'doing', 'done'], PRIO = ['high', 'medium', 'low']

function normalize(body) {
  const d = clean(body, FIELDS)
  if ('status' in d && !STATUS.includes(d.status)) delete d.status
  if ('priority' in d && !PRIO.includes(d.priority)) delete d.priority
  if ('tags' in d) d.tags = (Array.isArray(d.tags) ? d.tags : []).map(String).slice(0, 10)
  if ('subtasks' in d) d.subtasks = (Array.isArray(d.subtasks) ? d.subtasks : [])
    .slice(0, 50).map(s => ({ id: String(s.id), title: String(s.title).slice(0, 300), done: !!s.done }))
  if ('due' in d && d.due && !/^\d{4}-\d{2}-\d{2}$/.test(d.due)) d.due = null
  if ('time' in d && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time)) d.time = null
  if ('due' in d && !d.due) d.time = null // a time needs a day
  if ('title' in d) d.title = String(d.title).slice(0, 500)
  if ('notes' in d) d.notes = String(d.notes).slice(0, 10000)
  if ('projectId' in d) d.projectId = oid(d.projectId)
  return d
}

// Calendars shared read-only between connected people. Only what a calendar shows is sent: never notes, tags or checklists.
async function calendar(req, res, uid, d) {
  const users = d.collection('users')
  if (req.method === 'GET') {
    const [me, owners] = await Promise.all([
      users.findOne({ _id: uid }, { projection: { calendarSharedWith: 1 } }),
      users.find({ calendarSharedWith: uid, disabled: { $ne: true } }, { projection: { name: 1 } }).sort({ name: 1 }).toArray(),
    ])
    const ids = owners.map(u => u._id)
    const [tasks, projects] = ids.length ? await Promise.all([
      d.collection('tasks').find({ userId: { $in: ids }, due: { $type: 'string' } },
        { projection: { userId: 1, projectId: 1, title: 1, due: 1, time: 1, status: 1, priority: 1 } }).sort({ due: -1 }).limit(5000).toArray(),
      d.collection('projects').find({ userId: { $in: ids } }, { projection: { name: 1 } }).toArray(),
    ]) : [[], []]
    const names = Object.fromEntries(projects.map(p => [String(p._id), p.name]))
    return res.json({
      sharedWith: (me?.calendarSharedWith || []).map(String),
      calendars: owners.map(u => ({ id: String(u._id), name: u.name,
        tasks: tasks.filter(t => String(t.userId) === String(u._id)).map(t => ({ id: String(t._id), title: t.title, due: t.due, time: t.time || null,
          status: t.status, priority: t.priority, project: names[String(t.projectId)] || '' })) })),
    })
  }
  if (req.method === 'PATCH' && Array.isArray(req.body?.sharedWith)) {
    const allowed = await connectedIds(d, uid)
    const ids = [...new Set(req.body.sharedWith.map(String))].filter(x => allowed.includes(x))
    await users.updateOne({ _id: uid }, { $set: { calendarSharedWith: ids.map(oid) } })
    return res.json({ sharedWith: ids })
  }
  res.status(405).end()
}

export default handler(async (req, res, uid) => {
  const d = await db()
  if (req.query.action === 'calendar') return calendar(req, res, uid, d)
  const col = d.collection('tasks')
  const id = req.query.id && oid(req.query.id)

  if (req.method === 'GET') {
    const sharedIds = (await d.collection('projects').find({ sharedWith: uid }, { projection: { _id: 1 } }).toArray()).map(p => p._id)
    const [mine, shared] = await Promise.all([
      col.find({ userId: uid }).sort({ order: 1 }).toArray(),
      sharedIds.length ? col.find({ projectId: { $in: sharedIds } }).sort({ order: 1 }).toArray() : [],
    ])
    return res.json([...mine.map(out), ...shared.map(t => ({ ...out(t), readOnly: true }))])
  }
  if (req.method === 'POST') {
    // Bulk import: { projects: [{ name, color, note, tasks: [...] }] }
    if (req.query.action === 'import') {
      const projects = (req.body?.projects || []).slice(0, 50)
      for (const [i, p] of projects.entries()) {
        const { insertedId } = await d.collection('projects').insertOne({
          userId: uid, name: String(p.name || 'Untitled').slice(0, 100), note: String(p.note || ''), color: p.color || '#5b5bd6',
          order: Date.now() + i, createdAt: new Date() })
        const tasks = (p.tasks || []).slice(0, 500).map((t, j) => ({ status: 'todo', priority: 'medium', tags: [], due: null, notes: '', subtasks: [],
          ...normalize({ ...t, tags: t.tags || (t.tag ? [t.tag] : []) }), projectId: insertedId, userId: uid, order: j, createdAt: new Date(), updatedAt: new Date() }))
        if (tasks.length) await col.insertMany(tasks)
      }
      return res.json({ ok: true })
    }
    const data = normalize(req.body)
    if (!data.title?.trim()) return res.status(400).json({ error: 'Title required' })
    if (!data.projectId || !(await d.collection('projects').findOne({ _id: data.projectId, userId: uid })))
      return res.status(400).json({ error: 'Unknown project' })
    const doc = { status: 'todo', priority: 'medium', tags: [], due: null, notes: '', subtasks: [], order: -Date.now(),
      ...data, userId: uid, createdAt: new Date(), updatedAt: new Date() }
    const { insertedId } = await col.insertOne(doc)
    return res.json(out({ ...doc, _id: insertedId }))
  }
  if (!id) return res.status(400).json({ error: 'id required' })
  if (req.method === 'PATCH') {
    const set = { ...normalize(req.body), updatedAt: new Date() }
    if (set.status === 'done') set.completedAt = new Date()
    else if (set.status) set.completedAt = null
    const r = await col.findOneAndUpdate({ _id: id, userId: uid }, { $set: set }, { returnDocument: 'after' })
    return r ? res.json(out(r)) : res.status(404).end()
  }
  if (req.method === 'DELETE') {
    await col.deleteOne({ _id: id, userId: uid })
    return res.json({ ok: true })
  }
  res.status(405).end()
})
