import { db, handler, oid } from './_lib/core.js'

export default handler(async (req, res, uid) => {
  if (req.role !== 'superadmin') return res.status(403).json({ error: 'Superadmin only' })
  const d = await db()
  const users = d.collection('users'), projects = d.collection('projects'), tasks = d.collection('tasks')

  if (req.method === 'GET') {
    const weekAgo = new Date(Date.now() - 7 * 864e5)
    const [list, pCounts, tCounts, doneWeek] = await Promise.all([
      users.find({}, { projection: { password: 0 } }).sort({ createdAt: -1 }).toArray(),
      projects.aggregate([{ $group: { _id: '$userId', n: { $sum: 1 } } }]).toArray(),
      tasks.aggregate([{ $group: { _id: '$userId', n: { $sum: 1 }, open: { $sum: { $cond: [{ $ne: ['$status', 'done'] }, 1, 0] } } } }]).toArray(),
      tasks.countDocuments({ completedAt: { $gte: weekAgo } }),
    ])
    const pc = Object.fromEntries(pCounts.map(x => [String(x._id), x.n]))
    const tc = Object.fromEntries(tCounts.map(x => [String(x._id), x]))
    const rows = list.map(u => ({
      id: String(u._id), name: u.name, email: u.email, username: u.username || null, role: u.role || 'user', disabled: !!u.disabled,
      createdAt: u.createdAt, lastLoginAt: u.lastLoginAt || null,
      projects: pc[String(u._id)] || 0, tasks: tc[String(u._id)]?.n || 0, open: tc[String(u._id)]?.open || 0,
    }))
    return res.json({
      stats: {
        users: rows.length,
        activeWeek: rows.filter(r => r.lastLoginAt && new Date(r.lastLoginAt) >= weekAgo).length,
        newWeek: rows.filter(r => new Date(r.createdAt) >= weekAgo).length,
        tasks: rows.reduce((a, r) => a + r.tasks, 0), doneWeek,
      },
      users: rows,
    })
  }

  const id = oid(req.query.id)
  if (!id) return res.status(400).json({ error: 'id required' })
  if (String(id) === String(uid)) return res.status(400).json({ error: 'You cannot change your own account here' })

  if (req.method === 'PATCH') {
    const set = {}
    if ('disabled' in (req.body || {})) set.disabled = !!req.body.disabled
    if (['user', 'superadmin'].includes(req.body?.role)) set.role = req.body.role
    await users.updateOne({ _id: id }, { $set: set })
    return res.json({ ok: true })
  }
  if (req.method === 'DELETE') {
    await Promise.all([tasks.deleteMany({ userId: id }), projects.deleteMany({ userId: id }), users.deleteOne({ _id: id })])
    return res.json({ ok: true })
  }
  res.status(405).end()
})
