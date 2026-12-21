// Usage: node --env-file=.env scripts/copy-workspace.mjs <from email or username> <to email or username>
// Copies every project and its tasks as independent new copies.
import { MongoClient } from 'mongodb'
const find = (users, id) => users.findOne(id.includes('@') ? { email: id.toLowerCase() } : { username: id.toLowerCase() })
const [fromId, toId] = process.argv.slice(2)
const client = await new MongoClient(process.env.MONGODB_URI).connect()
const d = client.db(process.env.MONGODB_DB || 'orbit')
const [from, to] = [await find(d.collection('users'), fromId), await find(d.collection('users'), toId)]
if (!from || !to) { console.error('Could not find both accounts'); process.exit(1) }
let tCount = 0
for (const p of await d.collection('projects').find({ userId: from._id }).sort({ order: 1 }).toArray()) {
  if (p.name === 'Getting started') continue
  const { _id, sharedWith, ...rest } = p
  const { insertedId } = await d.collection('projects').insertOne({ ...rest, userId: to._id, createdAt: new Date() })
  const tasks = await d.collection('tasks').find({ projectId: _id }).toArray()
  if (tasks.length) await d.collection('tasks').insertMany(tasks.map(({ _id, ...t }) => ({ ...t, userId: to._id, projectId: insertedId })))
  tCount += tasks.length
  console.log(`Copied ${p.name} (${tasks.length} tasks)`)
}
console.log(`Done: ${tCount} tasks copied to ${to.username || to.email}`)
await client.close()
