export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/${path}`, {
    method, credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status })
  return data
}

export const iso = d => {
  const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10)
}
// A stored 'yyyy-mm-dd' as local midnight; new Date(day) would be UTC and show the previous day west of it.
export const local = day => new Date(`${day}T00:00`)
export const today = () => iso(new Date())
export const addDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return iso(d) }

// 'HH:MM' in the reader's own style: 5 PM, 5:30 PM or 17:00.
const h12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12
export const clock = time => new Date(`2000-01-01T${time}`).toLocaleTimeString(undefined,
  { hour: 'numeric', ...(h12 && time.endsWith(':00') ? {} : { minute: '2-digit' }) })

export function dueLabel(due, time) {
  const day = dayLabel(due)
  return day && time ? { ...day, text: `${day.text}, ${clock(time)}` } : day
}
function dayLabel(due) {
  if (!due) return null
  const diff = Math.round((new Date(due) - new Date(today())) / 864e5)
  if (diff === 0) return { text: 'Today', tone: 'today' }
  if (diff === 1) return { text: 'Tomorrow', tone: 'soon' }
  if (diff === -1) return { text: 'Yesterday', tone: 'late' }
  if (diff < 0) return { text: `${-diff}d overdue`, tone: 'late' }
  if (diff < 7) return { text: local(due).toLocaleDateString(undefined, { weekday: 'short' }), tone: 'soon' }
  return { text: local(due).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), tone: '' }
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

// "Call Rohan tomorrow 5pm !high #sales @Accent" -> structured task
export function parseQuick(input, projects) {
  let title = ` ${input} `, priority, due, time, projectId
  const tags = []
  title = title.replace(/\s!(high|h|medium|med|m|low|l)\b/i, (_, p) => {
    priority = { h: 'high', high: 'high', m: 'medium', med: 'medium', medium: 'medium', l: 'low', low: 'low' }[p.toLowerCase()]; return ' '
  })
  title = title.replace(/\s#([\w-]+)/g, (_, t) => { tags.push(t); return ' ' })
  title = title.replace(/\s@([\w-]+)/, (m, p) => {
    const hit = projects.find(x => x.name.toLowerCase().replace(/\s+/g, '').startsWith(p.toLowerCase()))
    if (hit) { projectId = hit.id; return ' ' } return m
  })
  title = title.replace(/\s(?:at )?(1[0-2]|0?[1-9])(?::([0-5]\d))?\s?(am|pm)\b/i, (_, h, m, ap) => {
    time = `${String((h % 12) + (ap.toLowerCase() === 'pm' ? 12 : 0)).padStart(2, '0')}:${m || '00'}`; return ' '
  })
  if (!time) title = title.replace(/\s(?:at )?([01]?\d|2[0-3]):([0-5]\d)(?=\s)/i, (_, h, m) => { time = `${h.padStart(2, '0')}:${m}`; return ' ' })
  title = title.replace(/\s(today|tod)\b/i, () => { due = today(); return ' ' })
  title = title.replace(/\s(tomorrow|tmr|tom)\b/i, () => { due = addDays(1); return ' ' })
  title = title.replace(/\snext week\b/i, () => { due = addDays(7); return ' ' })
  title = title.replace(/\sin (\d+) days?\b/i, (_, n) => { due = addDays(+n); return ' ' })
  title = title.replace(/\s(\d{4}-\d{2}-\d{2})\b/, (_, d) => { due = d; return ' ' })
  title = title.replace(/\s(?:on )?(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i, (_, d) => {
    const diff = (DAYS.indexOf(d.toLowerCase()) - new Date().getDay() + 7) % 7 || 7
    due = addDays(diff); return ' '
  })
  return { title: title.replace(/\s+/g, ' ').trim(), priority, due, time, tags, projectId }
}
