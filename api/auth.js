import bcrypt from 'bcryptjs'
import { db, handler, setSession, clearSession, userId, leadEmails } from './_lib/core.js'

const COLORS = ['#163d7a', '#9a3149', '#c9a24a', '#4a6fb5', '#3a7a48', '#6b4f9e', '#2c5aa0', '#7a5b3a']

export default handler(async (req, res) => {
  const action = req.query.action
  const d = await db()
  const users = d.collection('users')

  if (req.method === 'GET' && action === 'me') {
    const uid = await userId(req)
    const u = uid && await users.findOne({ _id: uid }, { projection: { password: 0 } })
    return res.json({ user: u && !u.disabled ? { id: String(u._id), name: u.name, email: u.email, username: u.username || null, role: u.role || 'user', leads: leadEmails().includes(u.email) } : null })
  }
  if (req.method !== 'POST') return res.status(405).end()

  if (action === 'logout') { clearSession(res); return res.json({ ok: true }) }

  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '')
  if (action === 'signup' && (!/^\S+@\S+\.\S+$/.test(email) || password.length < 8))
    return res.status(400).json({ error: 'Please enter a valid email and a password of at least 8 characters.' })
  if (action === 'login' && (!email || !password)) return res.status(400).json({ error: 'Please enter your email or username, and your password.' })

  if (action === 'signup') {
    const name = String(req.body?.name || '').trim().slice(0, 60) || email.split('@')[0]
    if (await users.findOne({ email })) return res.status(409).json({ error: 'An account with this email already exists. Try logging in instead.' })
    const { insertedId } = await users.insertOne({ name, email, password: await bcrypt.hash(password, 11), role: 'user', createdAt: new Date(), lastLoginAt: new Date() })
    // Starter workspace so a new person sees how it works.
    const { insertedId: pid } = await d.collection('projects').insertOne({
      userId: insertedId, name: 'Getting started', note: 'A short tour of how Orbit works', color: COLORS[0], order: 0, createdAt: new Date(),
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
    return res.json({ user: { id: String(insertedId), name, email, role: 'user', leads: leadEmails().includes(email) } })
  }

  if (action === 'login') {
    const u = await users.findOne(email.includes('@') ? { email } : { username: email })
    if (!u || !(await bcrypt.compare(password, u.password))) return res.status(401).json({ error: 'Wrong email or password' })
    if (u.disabled) return res.status(403).json({ error: 'This account has been paused. Please contact the administrator.' })
    await users.updateOne({ _id: u._id }, { $set: { lastLoginAt: new Date() } })
    await setSession(res, u._id)
    return res.json({ user: { id: String(u._id), name: u.name, email: u.email, username: u.username || null, role: u.role || 'user', leads: leadEmails().includes(u.email) } })
  }
  res.status(400).json({ error: 'Unknown action' })
}, { auth: false })
