import { db, handler, oid, out } from './core.js'

// Simple per-user collection: list, create, update, delete. `shape` validates and trims input.
export const crud = (name, shape, sort = { updatedAt: -1 }) => handler(async (req, res, uid) => {
  const col = (await db()).collection(name)
  const id = req.query.id && oid(req.query.id)
  if (req.method === 'GET') return res.json((await col.find({ userId: uid }).sort(sort).limit(500).toArray()).map(out))
  if (req.method === 'POST') {
    const doc = { ...shape(req.body || {}, true), userId: uid, createdAt: new Date(), updatedAt: new Date() }
    const { insertedId } = await col.insertOne(doc)
    return res.json(out({ ...doc, _id: insertedId }))
  }
  if (!id) return res.status(400).json({ error: 'id required' })
  if (req.method === 'PATCH') {
    const r = await col.findOneAndUpdate({ _id: id, userId: uid }, { $set: { ...shape(req.body || {}, false), updatedAt: new Date() } }, { returnDocument: 'after' })
    return r ? res.json(out(r)) : res.status(404).end()
  }
  if (req.method === 'DELETE') { await col.deleteOne({ _id: id, userId: uid }); return res.json({ ok: true }) }
  res.status(405).end()
})

export const pick = (b, spec, fill) => Object.fromEntries(Object.entries(spec)
  .filter(([k]) => fill || k in b).map(([k, f]) => [k, f(b[k])]))
