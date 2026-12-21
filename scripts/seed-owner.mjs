// Usage: node --env-file=.env scripts/seed-owner.mjs you@example.com
// Adds the starting projects and tasks to an existing account.
import { MongoClient } from 'mongodb'
import { seed } from './seed-data.js'

const email = process.argv[2]?.toLowerCase()
if (!email) { console.error('Pass the account email'); process.exit(1) }
const client = await new MongoClient(process.env.MONGODB_URI).connect()
const db = client.db(process.env.MONGODB_DB || 'orbit')
const user = await db.collection('users').findOne({ email })
if (!user) { console.error('No account with that email. Sign up first.'); process.exit(1) }
for (const [i, p] of seed().projects.entries()) {
  const { insertedId } = await db.collection('projects').insertOne({ userId: user._id, name: p.name, note: p.note, color: p.color, order: i, createdAt: new Date() })
  if (p.tasks.length) await db.collection('tasks').insertMany(p.tasks.map((t, j) => ({
    ...t, due: null, notes: '', subtasks: [], userId: user._id, projectId: insertedId, order: j,
    createdAt: new Date(), updatedAt: new Date(), ...(t.status === 'done' ? { completedAt: new Date() } : {}) })))
  console.log(`Added ${p.name} (${p.tasks.length} tasks)`)
}
await client.close()
