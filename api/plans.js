import { crud, pick } from './_lib/crud.js'

const KEYS = ['vision', 'mission', 'customer', 'problem', 'solution', 'offer', 'channels', 'revenue', 'costs', 'advantage', 'metrics', 'goals', 'milestones', 'risks', 'team', 'reflection']

export default crud('plans', (b, fill) => pick(b, {
  name: v => String(v || 'Untitled plan').slice(0, 120),
  tagline: v => String(v ?? '').slice(0, 240),
  color: v => String(v || '#5b5bd6').slice(0, 20),
  stage: v => (['idea', 'building', 'launched', 'growing'].includes(v) ? v : 'idea'),
  sections: v => Object.fromEntries(KEYS.map(k => [k, String(v?.[k] ?? '').slice(0, 8000)])),
}, fill), { updatedAt: -1 })
