import bcrypt from 'bcryptjs'
import { db, handler, setSession, clearSession, userId } from './_lib/core.js'

const COLORS = ['#5b5bd6', '#0f9d77', '#e5484d', '#f5a524', '#0090ff', '#8e4ec6']

export default handler(async (req, res) => {
  const action = req.query.action
  const d = await db()
  const users = d.collection('users')

  if (req.method === 'GET' && action === 'me') {
    const uid = await userId(req)
    const u = uid && await users.findOne({ _id: uid }, { projection: { password: 0 } })
    return res.json({ user: u && !u.disabled ? { id: String(u._id), name: u.name, email: u.email, role: u.role || 'user' } : null })
  }
  if (req.method !== 'POST') return res.status(405).end()

  if (action === 'logout') { clearSession(res); return res.json({ ok: true }) }

  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '')
  if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 8)
    return res.status(400).json({ error: 'Enter a valid email and a password of at least 8 characters' })

  if (action === 'signup') {
    const name = String(req.body?.name || '').trim().slice(0, 60) || email.split('@')[0]
    if (await users.findOne({ email })) return res.status(409).json({ error: 'An account with this email exists' })
    const { insertedId } = await users.insertOne({ name, email, password: await bcrypt.hash(password, 11), role: 'user', createdAt: new Date(), lastLoginAt: new Date() })
    // Starter workspace so a new person sees how it works.
    const { insertedId: pid } = await d.collection('projects').insertOne({
      userId: insertedId, name: 'Getting started', note: 'Delete me when you are ready', color: COLORS[0], order: 0, createdAt: new Date(),
    })
    const today = new Date().toISOString().slice(0, 10)
    await d.collection('tasks').insertMany([
      'Press N anywhere to add a task',
      'Type "Call Rohan tomorrow !high #sales" to set date, priority and tag in one line',
      'Press Cmd/Ctrl + K to jump anywhere',
      'Switch to Board view to drag tasks between columns',
      'Start a focus session from the timer in the sidebar',
    ].map((title, i) => ({ userId: insertedId, projectId: pid, title, status: 'todo', priority: i === 1 ? 'high' : 'medium',
      tags: [], due: i < 2 ? today : null, notes: '', subtasks: [], order: i, createdAt: new Date(), updatedAt: new Date() })))
    await setSession(res, insertedId)
    return res.json({ user: { id: String(insertedId), name, email, role: 'user' } })
  }

  if (action === 'login') {
    const u = await users.findOne({ email })
    if (!u || !(await bcrypt.compare(password, u.password))) return res.status(401).json({ error: 'Wrong email or password' })
    if (u.disabled) return res.status(403).json({ error: 'This account has been disabled' })
    await users.updateOne({ _id: u._id }, { $set: { lastLoginAt: new Date() } })
    await setSession(res, u._id)
    return res.json({ user: { id: String(u._id), name: u.name, email: u.email, role: u.role || 'user' } })
  }
  res.status(400).json({ error: 'Unknown action' })
}, { auth: false })
