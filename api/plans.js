import { db, handler, oid, out } from './_lib/core.js'
import { pick } from './_lib/crud.js'
import { connectedIds } from './connections.js'

const KEYS = ['vision', 'mission', 'uvp', 'customer', 'problem', 'solution', 'offer', 'channels', 'revenue', 'costs', 'advantage', 'metrics', 'goals', 'milestones', 'risks', 'team', 'reflection']

const NUMS = ['price', 'unitCost', 'fixedCosts', 'customers', 'newPerMonth', 'churnPct', 'cash']

const shape = (b, fill) => pick(b, {
  name: v => String(v || 'Untitled plan').slice(0, 120),
  tagline: v => String(v ?? '').slice(0, 240),
  color: v => String(v || '#5b5bd6').slice(0, 20),
  stage: v => (['idea', 'building', 'launched', 'growing'].includes(v) ? v : 'idea'),
  sections: v => Object.fromEntries(KEYS.map(k => [k, String(v?.[k] ?? '').slice(0, 8000)])),
  numbers: v => Object.fromEntries(NUMS.map(k => { const n = Number(v?.[k]); return [k, Number.isFinite(n) ? Math.max(-1e12, Math.min(1e12, n)) : 0] })),
  currency: v => String(v || '₹').slice(0, 4),
}, fill)

// Plans are private to their owner unless shared, read-only, with accepted connections.
export default handler(async (req, res, uid) => {
  const d = await db(), col = d.collection('plans')
  const id = req.query.id && oid(req.query.id)
  const mineOut = p => ({ ...out(p), sharedWith: (p.sharedWith || []).map(String) })

  if (req.method === 'GET') {
    const [mine, shared] = await Promise.all([
      col.find({ userId: uid }).sort({ updatedAt: -1 }).limit(500).toArray(),
      col.find({ sharedWith: uid }).sort({ updatedAt: -1 }).limit(500).toArray(),
    ])
    const owners = await d.collection('users').find({ _id: { $in: shared.map(p => p.userId) } }, { projection: { name: 1 } }).toArray()
    const ownerName = Object.fromEntries(owners.map(u => [String(u._id), u.name]))
    return res.json([
      ...mine.map(mineOut),
      ...shared.map(p => ({ ...out(p), shared: true, ownerName: ownerName[String(p.userId)] || 'Someone' })),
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
