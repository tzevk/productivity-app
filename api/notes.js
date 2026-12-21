import { crud, pick } from './_lib/crud.js'
export default crud('notes', (b, fill) => pick(b, {
  title: v => String(v ?? '').slice(0, 200),
  body: v => String(v ?? '').slice(0, 50000),
  pinned: v => !!v,
  color: v => String(v || 'none').slice(0, 20),
}, fill), { pinned: -1, updatedAt: -1 })
