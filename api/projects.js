import { db, handler, oid, clean, out } from './_lib/core.js'
import { connectedIds } from './connections.js'

const FIELDS = ['name', 'note', 'color', 'order', 'archived', 'sheets']
const tooBig = b => b?.sheets !== undefined && (!Array.isArray(b.sheets) || JSON.stringify(b.sheets).length > 900000)

export default handler(async (req, res, uid) => {
  const col = (await db()).collection('projects')
  const id = req.query.id && oid(req.query.id)

  if (req.method === 'GET') {
    const [mine, shared] = await Promise.all([
      col.find({ userId: uid }).sort({ order: 1, createdAt: 1 }).toArray(),
      col.find({ sharedWith: uid }).sort({ name: 1 }).toArray(),
    ])
    const owners = await (await db()).collection('users').find({ _id: { $in: shared.map(p => p.userId) } }, { projection: { name: 1 } }).toArray()
    const ownerName = Object.fromEntries(owners.map(u => [String(u._id), u.name]))
    return res.json([
      ...mine.map(p => ({ ...out(p), sharedWith: (p.sharedWith || []).map(String) })),
      ...shared.map(p => ({ ...out(p), sharedWith: undefined, shared: true, ownerName: ownerName[String(p.userId)] || 'Someone' })),
    ])
  }
  if (req.method === 'POST') {
    if (tooBig(req.body)) return res.status(413).json({ error: 'Sheets are too large to save' })
    const data = clean(req.body, FIELDS)
    if (!data.name?.trim()) return res.status(400).json({ error: 'Name required' })
    const doc = { color: '#5b5bd6', note: '', order: Date.now(), ...data, userId: uid, createdAt: new Date() }
    const { insertedId } = await col.insertOne(doc)
    return res.json(out({ ...doc, _id: insertedId }))
  }
  if (!id) return res.status(400).json({ error: 'id required' })
  if (req.method === 'PATCH') {
    if (tooBig(req.body)) return res.status(413).json({ error: 'Sheets are too large to save' })
    const set = clean(req.body, FIELDS)
    if (Array.isArray(req.body?.sharedWith)) {
      const allowed = await connectedIds(await db(), uid)
      set.sharedWith = [...new Set(req.body.sharedWith.map(String))].filter(x => allowed.includes(x)).map(oid)
    }
    const r = await col.findOneAndUpdate({ _id: id, userId: uid }, { $set: set }, { returnDocument: 'after' })
    return r ? res.json({ ...out(r), sharedWith: (r.sharedWith || []).map(String) }) : res.status(404).end()
  }
  if (req.method === 'DELETE') {
    await col.deleteOne({ _id: id, userId: uid })
    await (await db()).collection('tasks').deleteMany({ projectId: id, userId: uid })
    await (await db()).collection('files').deleteMany({ projectId: id, userId: uid })
    await (await db()).collection('folders').deleteMany({ projectId: id, userId: uid })
    return res.json({ ok: true })
  }
  res.status(405).end()
})
