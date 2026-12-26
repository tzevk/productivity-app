import { randomUUID } from 'node:crypto'
import { db, handler, leadEmails, oid } from './_lib/core.js'

// Leads are shared: one record per enquiry, seen and worked on by everyone on the lead team
// (LEAD_RECIPIENTS). The Athenus website adds them server to server with
// `Authorization: Bearer <LEADS_TOKEN>`; people use their Orbit session.
const STATUS = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost']
const TEXT = { name: 120, email: 200, phone: 40, company: 160, product: 160, interest: 80, message: 4000 }
const LABEL = { new: 'New', contacted: 'Contacted', qualified: 'Qualified', proposal: 'Proposal sent', won: 'Won', lost: 'Lost' }
const s = (v, n) => String(v ?? '').trim().slice(0, n)
const same = (a, b) => String(a ?? '') === String(b ?? '')

let indexed
const leads = async () => {
  const d = await db(), col = d.collection('leads')
  await (indexed ||= Promise.all([col.createIndex({ createdAt: -1 }), col.createIndex({ updatedAt: 1 }), col.createIndex({ email: 1, createdAt: -1 })])
    .catch(e => { indexed = null; throw e }))
  return { d, col }
}
const team = d => d.collection('users').find({ email: { $in: leadEmails() }, disabled: { $ne: true } }, { projection: { name: 1 } }).sort({ name: 1 }).toArray()

const fields = (b, all) => Object.fromEntries(Object.entries(TEXT).filter(([k]) => all || k in b).map(([k, n]) => [k, k === 'email' ? s(b[k], n).toLowerCase() : s(b[k], n)]))
const fresh = (b, source) => ({ ...fields(b, true), source, status: 'new', ownerId: null, followUp: null,
  comments: [], commentCount: 0, lastComment: null, seen: {}, createdAt: new Date(), updatedAt: new Date() })

// What one person sees. The list leaves the discussion itself out; opening a lead loads it.
const view = (l, uid) => {
  const seen = l.seen?.[String(uid)], last = l.lastComment
  return { id: String(l._id), ...Object.fromEntries(Object.keys(TEXT).map(k => [k, l[k] || ''])), source: l.source, status: l.status,
    ownerId: l.ownerId ? String(l.ownerId) : null, followUp: l.followUp || null, createdAt: l.createdAt, updatedAt: l.updatedAt,
    commentCount: l.commentCount || 0, lastComment: last ? { name: last.name, text: last.text, at: last.at, mine: same(last.userId, uid) } : null,
    unread: !seen || (!!last && !same(last.userId, uid) && last.at > seen),
    ...(l.comments && { comments: l.comments.map(c => ({ id: c.id, kind: c.kind, name: c.name, text: c.text, at: c.at, mine: same(c.userId, uid) })) }) }
}

async function inbound(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  if (!process.env.LEADS_TOKEN || req.headers.authorization !== `Bearer ${process.env.LEADS_TOKEN}`) return res.status(401).json({ error: 'Unauthorized' })
  const lead = fresh(req.body || {}, s(req.body?.source, 80) || 'website')
  if (!lead.email && !lead.phone) return res.status(400).json({ error: 'Email or phone required' })
  const { d, col } = await leads(), people = await team(d)
  if (!people.length) return res.json({ ok: true, delivered: 0 }) // nobody would see it, so the website must say so
  // A visitor pressing Send twice, or a retry, is the same enquiry.
  const repeat = await col.findOne({ email: lead.email, phone: lead.phone, product: lead.product, message: lead.message, createdAt: { $gt: new Date(Date.now() - 6e5) } }, { projection: { _id: 1 } })
  if (!repeat) await col.insertOne(lead)
  res.json({ ok: true, delivered: people.length })
}

const inbox = handler(async (req, res, uid) => {
  const { d, col } = await leads(), people = await team(d)
  const me = people.find(u => same(u._id, uid))
  if (!me) return res.status(403).json({ error: 'Leads are only open to the lead team' })
  const who = id => people.find(u => same(u._id, id))?.name
  const id = req.query.id && oid(req.query.id)
  if (req.query.id && !id) return res.status(404).json({ error: 'Lead not found' })
  const send = l => (l ? res.json(view(l, uid)) : res.status(404).json({ error: 'This lead was deleted' }))
  const seenNow = { [`seen.${uid}`]: new Date() }

  if (req.method === 'GET') {
    if (id) return send(await col.findOne({ _id: id }))
    // `since` returns only what changed, so checking for news costs almost nothing.
    const now = new Date(), since = req.query.since && new Date(req.query.since)
    const delta = since && !isNaN(since)
    const [list, total] = await Promise.all([
      col.find(delta ? { updatedAt: { $gt: new Date(since - 5000) } } : {}, { projection: { comments: 0 } }).sort({ createdAt: -1 }).limit(2000).toArray(),
      col.estimatedDocumentCount(),
    ])
    return res.json({ now, total, team: people.map(u => ({ id: String(u._id), name: u.name })), leads: list.map(l => view(l, uid)) })
  }

  if (req.method === 'POST' && !id) {
    const lead = { ...fresh(req.body || {}, 'Added by hand'), ownerId: uid, seen: { [String(uid)]: new Date() } }
    if (!lead.name && !lead.company) return res.status(400).json({ error: 'Add a name or a company' })
    const { insertedId } = await col.insertOne(lead)
    return send({ ...lead, _id: insertedId })
  }

  if (req.method === 'POST') {
    const text = s(req.body?.text, 4000)
    if (!text) return res.status(400).json({ error: 'Write something first' })
    const at = new Date(), c = { id: randomUUID(), kind: 'comment', userId: uid, name: me.name, text, at }
    return send(await col.findOneAndUpdate({ _id: id }, { $push: { comments: c }, $inc: { commentCount: 1 },
      $set: { lastComment: { userId: uid, name: me.name, text: text.slice(0, 160), at }, updatedAt: at, [`seen.${uid}`]: at } }, { returnDocument: 'after' }))
  }

  if (!id) return res.status(400).json({ error: 'id required' })

  if (req.method === 'PATCH') {
    const b = req.body || {}
    // Opening a lead marks it read for this person only.
    if (req.query.action === 'seen') { await col.updateOne({ _id: id }, { $set: seenNow }); return res.json({ ok: true }) }
    const set = fields(b, false), events = []
    const old = await col.findOne({ _id: id }, { projection: { status: 1, ownerId: 1, followUp: 1 } })
    if (!old) return send(null)
    if (STATUS.includes(b.status) && b.status !== old.status) { set.status = b.status; events.push(`moved this to ${LABEL[b.status]}`) }
    if ('ownerId' in b && !same(b.ownerId, old.ownerId)) {
      const owner = b.ownerId ? who(b.ownerId) : null
      if (b.ownerId && !owner) return res.status(400).json({ error: 'That person is not on the lead team' })
      set.ownerId = b.ownerId ? oid(b.ownerId) : null
      events.push(!owner ? 'removed the owner' : same(b.ownerId, uid) ? 'took this lead' : `gave this to ${owner}`)
    }
    if ('followUp' in b && (b.followUp || null) !== old.followUp) {
      const day = b.followUp || null
      if (day && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(new Date(day)))) return res.status(400).json({ error: 'Pick a valid date' })
      set.followUp = day
      events.push(day ? `set a follow-up for ${new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}` : 'cleared the follow-up')
    }
    const at = new Date()
    return send(await col.findOneAndUpdate({ _id: id }, { $set: { ...set, updatedAt: at, ...seenNow },
      ...(events.length && { $push: { comments: { $each: events.map(text => ({ id: randomUUID(), kind: 'event', userId: uid, name: me.name, text, at })) } } }) }, { returnDocument: 'after' }))
  }

  if (req.method === 'DELETE' && req.query.comment) {
    // Only your own message. The count and preview are rebuilt in the same step, so they cannot drift.
    const cid = String(req.query.comment)
    const r = await col.findOneAndUpdate({ _id: id, comments: { $elemMatch: { id: cid, userId: uid, kind: 'comment' } } }, [
      { $set: { comments: { $filter: { input: '$comments', cond: { $ne: ['$$this.id', { $literal: cid }] } } }, updatedAt: '$$NOW' } },
      { $set: { said: { $filter: { input: '$comments', cond: { $eq: ['$$this.kind', 'comment'] } } } } },
      { $set: { commentCount: { $size: '$said' }, lastComment: { $cond: [{ $gt: [{ $size: '$said' }, 0] },
        { $let: { vars: { c: { $last: '$said' } }, in: { userId: '$$c.userId', name: '$$c.name', text: { $substrCP: ['$$c.text', 0, 160] }, at: '$$c.at' } } }, null] } } },
      { $unset: 'said' },
    ], { returnDocument: 'after' })
    return r ? send(r) : res.status(403).json({ error: 'You can only delete your own messages' })
  }
  if (req.method === 'DELETE') { await col.deleteOne({ _id: id }); return res.json({ ok: true }) }
  res.status(405).end()
})

const site = handler(inbound, { auth: false })
export default (req, res) => (req.headers.authorization ? site : inbox)(req, res)
