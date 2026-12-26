import { db, handler, oid, out } from './_lib/core.js'
import { pick } from './_lib/crud.js'
import { connectedIds } from './connections.js'

const shape = (b, fill) => pick(b, {
  title: v => String(v ?? '').slice(0, 200),
  body: v => String(v ?? '').slice(0, 50000),
  pinned: v => !!v,
  color: v => String(v || 'none').slice(0, 20),
}, fill)

// Notes are private to their owner unless shared, read-only, with accepted connections.
export default handler(async (req, res, uid) => {
  const d = await db(), col = d.collection('notes')
  const id = req.query.id && oid(req.query.id)
  const mineOut = n => ({ ...out(n), sharedWith: (n.sharedWith || []).map(String) })

  if (req.method === 'GET') {
    const [mine, shared] = await Promise.all([
      col.find({ userId: uid }).sort({ pinned: -1, updatedAt: -1 }).limit(500).toArray(),
      col.find({ sharedWith: uid }).sort({ updatedAt: -1 }).limit(500).toArray(),
    ])
    const owners = await d.collection('users').find({ _id: { $in: shared.map(n => n.userId) } }, { projection: { name: 1 } }).toArray()
    const ownerName = Object.fromEntries(owners.map(u => [String(u._id), u.name]))
    return res.json([
      ...mine.map(mineOut),
      // Who else can read a note, and whether its owner pinned it, stay with the owner.
      ...shared.map(n => ({ ...out(n), sharedWith: undefined, pinned: false, shared: true, ownerName: ownerName[String(n.userId)] || 'Someone' })),
    ])
  }
  if (req.method === 'POST') {
    const doc = { ...shape(req.body || {}, true), userId: uid, createdAt: new Date(), updatedAt: new Date() }
    const { insertedId } = await col.insertOne(doc)
    return res.json(mineOut({ ...doc, _id: insertedId }))
  }
  if (!id) return res.status(400).json({ error: 'id required' })
  if (req.method === 'PATCH') {
    const set = { ...shape(req.body || {}, false), updatedAt: new Date() }
    if (Array.isArray(req.body?.sharedWith)) {
      const allowed = await connectedIds(d, uid)
      set.sharedWith = [...new Set(req.body.sharedWith.map(String))].filter(x => allowed.includes(x)).map(oid)
    }
    const r = await col.findOneAndUpdate({ _id: id, userId: uid }, { $set: set }, { returnDocument: 'after' })
    return r ? res.json(mineOut(r)) : res.status(404).end()
  }
  if (req.method === 'DELETE') { await col.deleteOne({ _id: id, userId: uid }); return res.json({ ok: true }) }
  res.status(405).end()
})
