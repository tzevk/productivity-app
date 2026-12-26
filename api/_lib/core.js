import { MongoClient, ObjectId } from 'mongodb'
import { SignJWT, jwtVerify } from 'jose'

let clientPromise
export async function db() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set')
  if (!clientPromise) {
    clientPromise = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 10 }).connect().then(async c => {
      const d = c.db(process.env.MONGODB_DB || 'orbit')
      await Promise.all([
        d.collection('users').createIndex({ email: 1 }, { unique: true }),
        d.collection('users').createIndex({ username: 1 }, { unique: true, sparse: true }),
        d.collection('projects').createIndex({ userId: 1, order: 1 }),
        d.collection('tasks').createIndex({ userId: 1, projectId: 1 }),
        d.collection('tasks').createIndex({ userId: 1, due: 1 }),
      ])
      return c
    }).catch(e => { clientPromise = null; throw e })
  }
  return (await clientPromise).db(process.env.MONGODB_DB || 'orbit')
}

// Accounts that share the leads page and receive website enquiries.
export const leadEmails = () => (process.env.LEAD_RECIPIENTS || 'tanviskadam80@gmail.com,rutuj@orbit.app')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean)

export const oid = id => { try { return new ObjectId(String(id)) } catch { return null } }

const secret = () => new TextEncoder().encode(process.env.JWT_SECRET)
const COOKIE = 'orbit_session'
const SECURE = process.env.VERCEL ? 'Secure; ' : ''

export async function setSession(res, userId) {
  const token = await new SignJWT({ sub: String(userId) })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('30d').sign(secret())
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; ${SECURE}SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`)
}
export const clearSession = res =>
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; ${SECURE}SameSite=Lax; Max-Age=0`)

export async function userId(req) {
  const m = (req.headers.cookie || '').match(new RegExp(`${COOKIE}=([^;]+)`))
  if (!m) return null
  try { const { payload } = await jwtVerify(m[1], secret()); return oid(payload.sub) } catch { return null }
}

// Wraps a handler: JSON errors, auth, and same-origin check on writes.
export const handler = (fn, { auth = true } = {}) => async (req, res) => {
  try {
    if (req.method !== 'GET') {
      const origin = req.headers.origin
      if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'Bad origin' })
    }
    let uid = null
    if (auth) {
      uid = await userId(req)
      const u = uid && await (await db()).collection('users').findOne({ _id: uid }, { projection: { role: 1, disabled: 1 } })
      if (!u || u.disabled) return res.status(401).json({ error: 'Not signed in' })
      req.role = u.role || 'user'
    }
    await fn(req, res, uid)
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: 'Server error' })
  }
}

export const clean = (body, fields) =>
  Object.fromEntries(Object.entries(body || {}).filter(([k]) => fields.includes(k)))

export const out = doc => doc && ({ ...doc, id: String(doc._id), _id: undefined, userId: undefined,
  projectId: doc.projectId ? String(doc.projectId) : doc.projectId })
