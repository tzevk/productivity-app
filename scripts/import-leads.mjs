// Copies enquiries saved as "Athenus Leads" tasks, from before the shared page existed, into the shared leads list.
// Tasks are left as they are. Safe to run twice. Shows what it would do unless given --write.
//   node --env-file=.env scripts/import-leads.mjs [--write]
import { MongoClient } from 'mongodb'

const write = process.argv.includes('--write')
const c = await new MongoClient(process.env.MONGODB_URI).connect()
const d = c.db(process.env.MONGODB_DB || 'orbit')
const KEYS = { Name: 'name', Email: 'email', Phone: 'phone', Company: 'company', 'Interested in': 'interest', Product: 'product', Source: 'source' }
const found = new Map()
for (const t of await d.collection('tasks').find({ tags: 'lead', title: /^Lead: / }).sort({ createdAt: 1 }).toArray()) {
  const [head, ...rest] = (t.notes || '').split('\n\n')
  const f = Object.fromEntries(head.split('\n').map(l => l.split(/: (.*)/s)).filter(([k]) => KEYS[k]).map(([k, v]) => [KEYS[k], v]))
  const received = new Date(head.match(/^Received: (.+)$/m)?.[1] || t.createdAt)
  const lead = { name: '', email: '', phone: '', company: '', product: '', interest: '', source: 'website', ...f, message: rest.join('\n\n') }
  // Each account had its own copy.
  const key = JSON.stringify([lead.email, lead.phone, lead.product, lead.message])
  if (!found.has(key)) found.set(key, { ...lead, email: lead.email.toLowerCase(), status: 'new', ownerId: null, followUp: null, comments: [], commentCount: 0, lastComment: null, seen: {}, createdAt: received, updatedAt: new Date(), importedFrom: t._id })
}
let added = 0
for (const lead of found.values()) {
  if (await d.collection('leads').findOne({ importedFrom: lead.importedFrom })) continue
  added++
  if (write) await d.collection('leads').insertOne(lead)
}
console.log(`${found.size} past enquiries found, ${added} ${write ? 'added' : 'would be added (run with --write)'}`)
await c.close()
