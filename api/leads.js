import { db, handler } from './_lib/core.js'

// Inbound leads from the Athenus website. Server-to-server only: the caller
// must send `Authorization: Bearer <LEADS_TOKEN>`. Each lead becomes a task in
// an "Athenus Leads" project for every recipient account.
const RECIPIENTS = () => (process.env.LEAD_RECIPIENTS || 'tanviskadam80@gmail.com,rutuj@orbit.app')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
const PROJECT = 'Athenus Leads'
const s = (v, n) => String(v ?? '').trim().slice(0, n)

export default handler(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end()
  const token = process.env.LEADS_TOKEN
  if (!token || req.headers.authorization !== `Bearer ${token}`) return res.status(401).json({ error: 'Unauthorized' })

  const b = req.body || {}
  const lead = { name: s(b.name, 120), email: s(b.email, 200), phone: s(b.phone, 40), company: s(b.company, 160),
    product: s(b.product, 160), interest: s(b.interest, 80), message: s(b.message, 4000), source: s(b.source, 80) || 'website' }
  if (!lead.email && !lead.phone) return res.status(400).json({ error: 'Email or phone required' })

  const d = await db()
  const users = await d.collection('users').find({ email: { $in: RECIPIENTS() } }, { projection: { _id: 1 } }).toArray()
  const title = `Lead: ${lead.name || lead.email}${lead.company ? ` (${lead.company})` : ''}${lead.product ? `: ${lead.product}` : ''}`
  const notes = [
    lead.name && `Name: ${lead.name}`, lead.email && `Email: ${lead.email}`, lead.phone && `Phone: ${lead.phone}`,
    lead.company && `Company: ${lead.company}`, lead.interest && `Interested in: ${lead.interest}`, lead.product && `Product: ${lead.product}`,
    `Source: ${lead.source}`, `Received: ${new Date().toISOString()}`, lead.message && `\n${lead.message}`,
  ].filter(Boolean).join('\n')

  for (const u of users) {
    let p = await d.collection('projects').findOne({ userId: u._id, name: PROJECT })
    if (!p) {
      const doc = { userId: u._id, name: PROJECT, note: 'Enquiries from the Athenus website', color: '#664EAE', order: -Date.now(), createdAt: new Date() }
      p = { ...doc, _id: (await d.collection('projects').insertOne(doc)).insertedId }
    }
    await d.collection('tasks').insertOne({ userId: u._id, projectId: p._id, title, notes, status: 'todo', priority: 'high',
      tags: ['lead', lead.source], due: null, subtasks: [], order: -Date.now(), createdAt: new Date(), updatedAt: new Date() })
  }
  res.json({ ok: true, delivered: users.length })
}, { auth: false })
