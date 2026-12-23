import { Binary } from 'mongodb'
import { db, handler, oid } from './_lib/core.js'

// Files attached to a project. Stored in MongoDB; Vercel caps request bodies near 4.5 MB, so files are kept under 3 MB.
export const MAX_BYTES = 3 * 1024 * 1024

const meta = f => ({ id: String(f._id), projectId: String(f.projectId), name: f.name, type: f.type, size: f.size, createdAt: f.createdAt })

export default handler(async (req, res, uid) => {
  const d = await db()
  const files = d.collection('files')
  const id = req.query.id && oid(req.query.id)

  // Owner can read and write; people the project is shared with can read.
  const canRead = async pid => pid && d.collection('projects').findOne({ _id: pid, $or: [{ userId: uid }, { sharedWith: uid }] }, { projection: { _id: 1 } })
  const owns = async pid => pid && d.collection('projects').findOne({ _id: pid, userId: uid }, { projection: { _id: 1 } })

  if (req.method === 'GET') {
    if (id) {
      const f = await files.findOne({ _id: id })
      if (!f || !(await canRead(f.projectId))) return res.status(404).json({ error: 'Not found' })
      res.statusCode = 200
      res.setHeader('Content-Type', f.type || 'application/octet-stream')
      res.setHeader('Content-Disposition', `${req.query.download ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(f.name)}`)
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox")
      return res.end(Buffer.from(f.data.buffer))
    }
    const pid = oid(req.query.projectId)
    if (!(await canRead(pid))) return res.status(404).json({ error: 'Project not found' })
    const list = await files.find({ projectId: pid }, { projection: { data: 0 } }).sort({ createdAt: -1 }).toArray()
    return res.json(list.map(meta))
  }
  if (req.method === 'POST') {
    const { projectId, name, type, data } = req.body || {}
    const pid = oid(projectId)
    if (!(await owns(pid))) return res.status(404).json({ error: 'Project not found' })
    if (!name || typeof data !== 'string') return res.status(400).json({ error: 'File required' })
    const buf = Buffer.from(data, 'base64')
    if (!buf.length) return res.status(400).json({ error: 'File is empty' })
    if (buf.length > MAX_BYTES) return res.status(413).json({ error: 'Files must be under 3 MB' })
    const doc = { projectId: pid, userId: uid, name: String(name).slice(0, 200), type: String(type || '').slice(0, 100), size: buf.length, data: new Binary(buf), createdAt: new Date() }
    const { insertedId } = await files.insertOne(doc)
    return res.json(meta({ ...doc, _id: insertedId }))
  }
  if (req.method === 'DELETE') {
    if (!id) return res.status(400).json({ error: 'id required' })
    await files.deleteOne({ _id: id, userId: uid })
    return res.json({ ok: true })
  }
  res.status(405).end()
})
