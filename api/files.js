import { Binary } from 'mongodb'
import { db, handler, oid } from './_lib/core.js'

// Files attached to a project. Stored in MongoDB; Vercel caps request bodies near 4.5 MB, so files are kept under 3 MB.
export const MAX_BYTES = 3 * 1024 * 1024

const meta = f => ({ id: String(f._id), projectId: String(f.projectId), folderId: f.folderId ? String(f.folderId) : null, name: f.name, type: f.type, size: f.size, createdAt: f.createdAt })
const folderMeta = f => ({ id: String(f._id), name: f.name, parentId: f.parentId ? String(f.parentId) : null })

export default handler(async (req, res, uid) => {
  const d = await db()
  const files = d.collection('files')
  const id = req.query.id && oid(req.query.id)

  // Owner can read and write; people the project is shared with can read.
  const canRead = async pid => pid && d.collection('projects').findOne({ _id: pid, $or: [{ userId: uid }, { sharedWith: uid }] }, { projection: { _id: 1 } })
  const owns = async pid => pid && d.collection('projects').findOne({ _id: pid, userId: uid }, { projection: { _id: 1 } })

  // Resolves a folder id from the client: null is the top level, undefined means no such folder in this project.
  const folders = d.collection('folders')
  const folderIn = async (pid, raw) => {
    if (!raw) return null
    const f = await folders.findOne({ _id: oid(raw), projectId: pid }, { projection: { _id: 1 } })
    return f ? f._id : undefined
  }

  if (req.query.action === 'folders') {
    const name = String(req.body?.name || '').trim().slice(0, 100)
    const taken = (projectId, parentId, except) => folders.findOne({ projectId, parentId, name, _id: { $ne: except } }, { projection: { _id: 1 } })
    if (req.method === 'GET') {
      const pid = oid(req.query.projectId)
      if (!(await canRead(pid))) return res.status(404).json({ error: 'Project not found' })
      return res.json((await folders.find({ projectId: pid }).toArray()).map(folderMeta))
    }
    if (req.method === 'POST') {
      const pid = oid(req.body?.projectId)
      if (!(await owns(pid))) return res.status(404).json({ error: 'Project not found' })
      if (!name) return res.status(400).json({ error: 'Name required' })
      const parentId = await folderIn(pid, req.body.parentId)
      if (parentId === undefined) return res.status(404).json({ error: 'Folder not found' })
      if (await taken(pid, parentId, null)) return res.status(409).json({ error: 'There is already a folder with that name here' })
      const doc = { projectId: pid, userId: uid, parentId, name, createdAt: new Date() }
      const { insertedId } = await folders.insertOne(doc)
      return res.json(folderMeta({ ...doc, _id: insertedId }))
    }
    const folder = id && await folders.findOne({ _id: id })
    if (!folder || !(await owns(folder.projectId))) return res.status(404).json({ error: 'Folder not found' })
    if (req.method === 'PATCH') {
      if (!name) return res.status(400).json({ error: 'Name required' })
      if (await taken(folder.projectId, folder.parentId, id)) return res.status(409).json({ error: 'There is already a folder with that name here' })
      await folders.updateOne({ _id: id }, { $set: { name } })
      return res.json(folderMeta({ ...folder, name }))
    }
    if (req.method === 'DELETE') {
      // Contents move up a level first, so deleting a folder never deletes files.
      await files.updateMany({ projectId: folder.projectId, folderId: id }, { $set: { folderId: folder.parentId } })
      await folders.updateMany({ projectId: folder.projectId, parentId: id }, { $set: { parentId: folder.parentId } })
      await folders.deleteOne({ _id: id })
      return res.json({ ok: true })
    }
    return res.status(405).end()
  }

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
    const { projectId, folderId, name, type, data } = req.body || {}
    const pid = oid(projectId)
    if (!(await owns(pid))) return res.status(404).json({ error: 'Project not found' })
    if (!name || typeof data !== 'string') return res.status(400).json({ error: 'File required' })
    const buf = Buffer.from(data, 'base64')
    if (!buf.length) return res.status(400).json({ error: 'File is empty' })
    if (buf.length > MAX_BYTES) return res.status(413).json({ error: 'Files must be under 3 MB' })
    const folder = await folderIn(pid, folderId)
    if (folder === undefined) return res.status(404).json({ error: 'Folder not found' })
    const doc = { projectId: pid, folderId: folder, userId: uid, name: String(name).slice(0, 200), type: String(type || '').slice(0, 100), size: buf.length, data: new Binary(buf), createdAt: new Date() }
    const { insertedId } = await files.insertOne(doc)
    return res.json(meta({ ...doc, _id: insertedId }))
  }
  if (req.method === 'PATCH') {
    const f = id && await files.findOne({ _id: id }, { projection: { data: 0 } })
    if (!f || !(await owns(f.projectId))) return res.status(404).json({ error: 'Not found' })
    const folder = await folderIn(f.projectId, req.body?.folderId)
    if (folder === undefined) return res.status(404).json({ error: 'Folder not found' })
    await files.updateOne({ _id: id }, { $set: { folderId: folder } })
    return res.json(meta({ ...f, folderId: folder }))
  }
  if (req.method === 'DELETE') {
    if (!id) return res.status(400).json({ error: 'id required' })
    await files.deleteOne({ _id: id, userId: uid })
    return res.json({ ok: true })
  }
  res.status(405).end()
})
