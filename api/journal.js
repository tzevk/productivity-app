import { crud, pick } from './_lib/crud.js'
export default crud('journal', (b, fill) => pick(b, {
  date: v => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : new Date().toISOString().slice(0, 10)),
  mood: v => (['heavy', 'low', 'steady', 'good', 'bright'].includes(v) ? v : ''),
  gratitude: v => (Array.isArray(v) ? v : []).slice(0, 3).map(x => String(x).slice(0, 300)),
  entry: v => String(v ?? '').slice(0, 50000),
}, fill), { date: -1 })
