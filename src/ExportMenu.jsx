import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, FileText, Sheet, FileType, FileCode2, Braces, Printer, Loader2 } from 'lucide-react'
import { api, today, iso, addDays } from './lib'
import { notify } from './toast'
import { FORMATS, exportDoc } from './export'
import { LEAD_STATUS } from './leads'
import { QUOTES, quoteIndex, AFFIRMATIONS, affirmationIndex } from './quotes'

const ICONS = { docx: FileText, xlsx: Sheet, pdf: Printer, csv: FileType, md: FileCode2, json: Braces }
const STATUS = { todo: 'To do', doing: 'In progress', done: 'Done' }
const taskTable = (ts, byId) => ({
  columns: ['Task', 'Project', 'Status', 'Priority', 'Due', 'Time', 'Tags', 'Checklist', 'Notes'],
  rows: ts.map(t => [t.title, byId[t.projectId]?.name, STATUS[t.status], t.priority, t.due || '', t.time || '', t.tags,
    (t.subtasks || []).map(s => `${s.done ? '[x]' : '[ ]'} ${s.title}`).join('; '), t.notes]),
})
const PLAN_LABELS = { vision: 'Vision', mission: 'Mission', uvp: 'Unique value proposition', customer: 'Ideal customer', problem: 'Problem', solution: 'Solution', offer: 'Offer and pricing',
  advantage: 'Unfair advantage', channels: 'Channels', revenue: 'Revenue streams', costs: 'Costs', metrics: 'Key metrics', goals: 'Goals this quarter',
  milestones: 'Milestones', risks: 'Risks', team: 'People and partners', reflection: 'Reflection' }

// Builds the document for whichever page is open.
async function build({ view, tasks, projects, byId, leads }) {
  const t0 = today(), sub = `Exported ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}`
  switch (view.type) {
    case 'project': {
      const p = byId[view.id], ts = tasks.filter(t => t.projectId === p.id)
      return { title: p.name, subtitle: p.note || sub, sections: ['doing', 'todo', 'done'].map(s => ({ heading: STATUS[s], table: taskTable(ts.filter(t => t.status === s), byId) })) }
    }
    case 'today': return { title: 'Today', subtitle: sub, sections: [{ table: taskTable(tasks.filter(t => (t.due && t.due <= t0 && t.status !== 'done') || t.status === 'doing'), byId) }] }
    case 'upcoming': return { title: 'Upcoming', subtitle: sub, sections: [{ table: taskTable(tasks.filter(t => t.status !== 'done' && t.due > t0).sort((a, b) => a.due.localeCompare(b.due)), byId) }] }
    case 'calendar': return { title: 'Calendar', subtitle: sub, sections: [{ table: taskTable(tasks.filter(t => t.due).sort((a, b) => a.due.localeCompare(b.due) || (a.time || '99').localeCompare(b.time || '99')), byId) }] }
    case 'all': return { title: 'All tasks', subtitle: sub, sections: projects.map(p => ({ heading: p.name, table: taskTable(tasks.filter(t => t.projectId === p.id), byId) })) }
    case 'insights': {
      const days = [...Array(14)].map((_, i) => addDays(i - 13))
      return { title: 'Insights', subtitle: sub, sections: [
        { heading: 'Projects', table: { columns: ['Project', 'Open', 'In progress', 'Done', 'Total'], rows: projects.map(p => {
          const ts = tasks.filter(t => t.projectId === p.id)
          return [p.name, ts.filter(t => t.status === 'todo').length, ts.filter(t => t.status === 'doing').length, ts.filter(t => t.status === 'done').length, ts.length]
        }) } },
        { heading: 'Completed per day', table: { columns: ['Date', 'Completed'], rows: days.map(d => [d, tasks.filter(t => t.completedAt && iso(t.completedAt) === d).length]) } },
      ] }
    }
    case 'leads': {
      const owner = Object.fromEntries(leads.team.map(u => [u.id, u.name]))
      // A leading = + - or @ would run as a formula when a spreadsheet opens a stranger's text.
      const safe = v => (/^[=+\-@\t\r]/.test(v || '') ? `'${v}` : v)
      return { title: 'Leads', subtitle: sub, sections: [{ table: { columns: ['Received', 'Name', 'Company', 'Email', 'Phone', 'Product', 'Interested in', 'Message', 'Status', 'Owner', 'Follow-up', 'Last message'],
        rows: (leads.leads || []).map(l => [iso(l.createdAt), ...[l.name, l.company, l.email, l.phone, l.product, l.interest, l.message].map(safe), LEAD_STATUS[l.status], owner[l.ownerId] || '', l.followUp || '',
          safe(l.lastComment ? `${l.lastComment.name}: ${l.lastComment.text}` : '')]) } }] }
    }
    case 'notes': {
      const notes = (await api('notes')).filter(n => !n.shared)
      return { title: 'Notes', subtitle: sub, sections: notes.map(n => ({ heading: n.title || 'Untitled', text: [n.body] })) }
    }
    case 'habits': {
      const habits = await api('habits'), days = [...Array(28)].map((_, i) => addDays(i - 27))
      return { title: 'Habits', subtitle: 'Last 4 weeks', sections: [{ table: { columns: ['Habit', ...days.map(d => d.slice(5))], rows: habits.map(h => [h.name, ...days.map(d => (h.log.includes(d) ? 'Yes' : ''))]) } }] }
    }
    case 'business': {
      const plans = await api('plans')
      return { title: plans.length === 1 ? plans[0].name : 'Business plans', subtitle: sub, sections: plans.flatMap(p => [
        { heading: `${p.name}${p.tagline ? `: ${p.tagline}` : ''}`, text: [`Stage: ${p.stage}`] },
        ...Object.entries(PLAN_LABELS).filter(([k]) => p.sections?.[k]?.trim()).map(([k, l]) => ({ heading: `${p.name} / ${l}`, text: [p.sections[k]] })),
      ]) }
    }
    case 'journal': {
      const entries = (await api('journal')).sort((a, b) => a.date.localeCompare(b.date))
      return { title: 'Journal', subtitle: sub, sections: entries.map(e => ({ heading: e.date, text: [
        e.mood && `Mood: ${e.mood}`, e.gratitude?.some(Boolean) && `Grateful for: ${e.gratitude.filter(Boolean).join('; ')}`, e.entry,
      ].filter(Boolean) })) }
    }
    case 'daily': {
      const [q, a, bk] = QUOTES[quoteIndex()]
      return { title: 'Daily', subtitle: sub, sections: [{ heading: 'Quote of the day', text: [`"${q}" ${a}, ${bk}`] },
        { heading: 'Affirmation of the day', text: [AFFIRMATIONS[affirmationIndex()]] }, { heading: 'All affirmations', text: AFFIRMATIONS }] }
    }
    case 'admin': {
      const { users } = await api('admin')
      return { title: 'Accounts', subtitle: sub, sections: [{ table: { columns: ['Name', 'Email', 'Role', 'Status', 'Projects', 'Open tasks', 'Total tasks', 'Joined', 'Last login'],
        rows: users.map(u => [u.name, u.email, u.role, u.disabled ? 'Disabled' : 'Active', u.projects, u.open, u.tasks, u.createdAt?.slice(0, 10), u.lastLoginAt?.slice(0, 10) || 'Never']) } }] }
    }
  }
  return { title: 'Orbit', sections: [] }
}

export function ExportMenu(ctx) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(null)
  const ref = useRef()
  useEffect(() => {
    const close = e => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close); return () => document.removeEventListener('mousedown', close)
  }, [])
  const run = async f => {
    setBusy(f)
    try { await exportDoc(await build(ctx), f); notify(f === 'pdf' ? 'Print dialog opened' : 'Export ready', 'success', f === 'pdf' ? 'Choose Save as PDF.' : 'Check your downloads folder.') }
    catch (e) { notify('Export failed', 'error', e.message) }
    setBusy(null); setOpen(false)
  }
  return (
    <div className="export" ref={ref}>
      <button className="btn sm" onClick={() => setOpen(o => !o)}><Download size={13} />Export</button>
      <AnimatePresence>
        {open && (
          <motion.div className="menu" initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.14 }}>
            <p className="label-sm">Export this page</p>
            {FORMATS.map(f => {
              const I = ICONS[f.id]
              return (
                <button key={f.id} onClick={() => run(f.id)} disabled={!!busy}>
                  {busy === f.id ? <Loader2 size={14} className="spin" /> : <I size={14} />}
                  <span className="grow">{f.label}</span><span className="muted small">.{f.ext}</span>
                </button>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
