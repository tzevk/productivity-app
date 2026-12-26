import { db, handler, oid } from './_lib/core.js'

// A connection links two people. One asks, the other accepts. Only accepted connections can share.
export default handler(async (req, res, uid) => {
  const d = await db(), col = d.collection('connections'), users = d.collection('users')

  if (req.method === 'GET') {
    const list = await col.find({ $or: [{ from: uid }, { to: uid }] }).sort({ createdAt: -1 }).toArray()
    const others = await users.find({ _id: { $in: list.map(c => (String(c.from) === String(uid) ? c.to : c.from)) } },
      { projection: { name: 1, email: 1, username: 1 } }).toArray()
    const byId = Object.fromEntries(others.map(u => [String(u._id), u]))
    return res.json(list.map(c => {
      const mine = String(c.from) === String(uid), o = byId[String(mine ? c.to : c.from)]
      return { id: String(c._id), status: c.status, direction: mine ? 'sent' : 'received', createdAt: c.createdAt,
        person: o ? { id: String(o._id), name: o.name, email: o.email, username: o.username || null } : null }
    }).filter(c => c.person))
  }

  if (req.method === 'POST') {
    const who = String(req.body?.identifier || '').trim().toLowerCase()
    if (!who) return res.status(400).json({ error: 'Enter an email or username.' })
    const other = await users.findOne(who.includes('@') ? { email: who } : { username: who })
    if (!other) return res.status(404).json({ error: 'No one with that email or username uses Orbit yet.' })
    if (String(other._id) === String(uid)) return res.status(400).json({ error: 'That is your own account.' })
    const existing = await col.findOne({ $or: [{ from: uid, to: other._id }, { from: other._id, to: uid }] })
    if (existing?.status === 'accepted') return res.status(409).json({ error: `You are already connected with ${other.name}.` })
    if (existing && String(existing.to) === String(uid)) {
      await col.updateOne({ _id: existing._id }, { $set: { status: 'accepted', acceptedAt: new Date() } })
      return res.json({ ok: true, accepted: true, name: other.name })
    }
    if (existing) return res.status(409).json({ error: `Your request to ${other.name} is still waiting.` })
    await col.insertOne({ from: uid, to: other._id, status: 'pending', createdAt: new Date() })
    return res.json({ ok: true, name: other.name })
  }

  const id = oid(req.query.id)
  const c = id && await col.findOne({ _id: id, $or: [{ from: uid }, { to: uid }] })
  if (!c) return res.status(404).json({ error: 'Connection not found.' })

  if (req.method === 'PATCH') {
    if (String(c.to) !== String(uid) || c.status !== 'pending') return res.status(400).json({ error: 'Nothing to accept.' })
    await col.updateOne({ _id: id }, { $set: { status: 'accepted', acceptedAt: new Date() } })
    return res.json({ ok: true })
  }
  if (req.method === 'DELETE') {
    // Ending a connection also stops everything either person shared with the other.
    const other = String(c.from) === String(uid) ? c.to : c.from
    await d.collection('projects').updateMany({ userId: uid }, { $pull: { sharedWith: other } })
    await d.collection('projects').updateMany({ userId: other }, { $pull: { sharedWith: uid } })
    await d.collection('plans').updateMany({ userId: uid }, { $pull: { sharedWith: other } })
    await d.collection('plans').updateMany({ userId: other }, { $pull: { sharedWith: uid } })
    await d.collection('notes').updateMany({ userId: uid }, { $pull: { sharedWith: other } })
    await d.collection('notes').updateMany({ userId: other }, { $pull: { sharedWith: uid } })
    await d.collection('users').updateOne({ _id: uid }, { $pull: { calendarSharedWith: other } })
    await d.collection('users').updateOne({ _id: other }, { $pull: { calendarSharedWith: uid } })
    await col.deleteOne({ _id: id })
    return res.json({ ok: true })
  }
  res.status(405).end()
})

export async function connectedIds(d, uid) {
  const list = await d.collection('connections').find({ status: 'accepted', $or: [{ from: uid }, { to: uid }] }).toArray()
  return list.map(c => String(String(c.from) === String(uid) ? c.to : c.from))
}
