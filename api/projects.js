import { db, handler, oid, clean, out } from './_lib/core.js'

const FIELDS = ['name', 'note', 'color', 'order', 'archived']

export default handler(async (req, res, uid) => {
  const col = (await db()).collection('projects')
  const id = req.query.id && oid(req.query.id)

  if (req.method === 'GET') {
    const list = await col.find({ userId: uid }).sort({ order: 1, createdAt: 1 }).toArray()
    return res.json(list.map(out))
  }
  if (req.method === 'POST') {
    const data = clean(req.body, FIELDS)
    if (!data.name?.trim()) return res.status(400).json({ error: 'Name required' })
    const doc = { color: '#5b5bd6', note: '', order: Date.now(), ...data, userId: uid, createdAt: new Date() }
    const { insertedId } = await col.insertOne(doc)
    return res.json(out({ ...doc, _id: insertedId }))
  }
  if (!id) return res.status(400).json({ error: 'id required' })
  if (req.method === 'PATCH') {
    const r = await col.findOneAndUpdate({ _id: id, userId: uid }, { $set: clean(req.body, FIELDS) }, { returnDocument: 'after' })
    return r ? res.json(out(r)) : res.status(404).end()
  }
  if (req.method === 'DELETE') {
    await col.deleteOne({ _id: id, userId: uid })
    await (await db()).collection('tasks').deleteMany({ projectId: id, userId: uid })
    return res.json({ ok: true })
  }
  res.status(405).end()
})
