// Usage: node --env-file=.env scripts/create-user.mjs <username> <password> [email] [display name]
import { MongoClient } from 'mongodb'
import bcrypt from 'bcryptjs'

const [username, password, emailArg, nameArg] = process.argv.slice(2)
if (!username || !password || password.length < 8) { console.error('Pass a username and a password of 8+ characters'); process.exit(1) }
const email = (emailArg || `${username}@orbit.app`).toLowerCase()
const client = await new MongoClient(process.env.MONGODB_URI).connect()
const users = client.db(process.env.MONGODB_DB || 'orbit').collection('users')
await users.createIndex({ username: 1 }, { unique: true, sparse: true })
if (await users.findOne({ $or: [{ username: username.toLowerCase() }, { email }] })) { console.error('That username or email is already taken'); process.exit(1) }
const name = nameArg || username.charAt(0).toUpperCase() + username.slice(1)
await users.insertOne({ name, username: username.toLowerCase(), email, password: await bcrypt.hash(password, 11), role: 'user', createdAt: new Date() })
console.log(`Created ${username} (${email})`)
await client.close()
