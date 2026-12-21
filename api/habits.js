import { crud, pick } from './_lib/crud.js'
export default crud('habits', (b, fill) => pick(b, {
  name: v => String(v || 'New habit').slice(0, 80),
  color: v => String(v || '#0f9d77').slice(0, 20),
  log: v => (Array.isArray(v) ? v : []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-400),
}, fill), { createdAt: 1 })
