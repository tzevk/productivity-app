// Usage: node --env-file=.env scripts/create-superadmin.mjs admin@example.com "Strong password"
// Creates a superadmin account, or promotes and resets the password of an existing one.
import { MongoClient } from 'mongodb'
import bcrypt from 'bcryptjs'

const [email, password] = [process.argv[2]?.toLowerCase(), process.argv[3]]
if (!email || !password || password.length < 12) { console.error('Pass an email and a password of 12+ characters'); process.exit(1) }
const client = await new MongoClient(process.env.MONGODB_URI).connect()
const users = client.db(process.env.MONGODB_DB || 'orbit').collection('users')
const r = await users.updateOne({ email },
  { $set: { role: 'superadmin', disabled: false, password: await bcrypt.hash(password, 11) },
    $setOnInsert: { name: 'Super Admin', email, createdAt: new Date() } }, { upsert: true })
console.log(r.upsertedCount ? `Created superadmin ${email}` : `Promoted ${email} to superadmin`)
await client.close()
