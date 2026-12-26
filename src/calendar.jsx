import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Plus, Check, CalendarDays, Columns3, Inbox, History, Users } from 'lucide-react'
import { iso, today, addDays, local, clock } from './lib'
import { notify } from './toast'
import { QuickAdd, Ring, PRIO_RANK } from './components'

const MAX = 3
const PEOPLE = ['#6b4f9e', '#2f7f86', '#b0643a', '#8a4b6d', '#5d7a2e'] // one per calendar shared with me
const say = (d, opts) => local(d).toLocaleDateString(undefined, opts)
const long = d => say(d, { weekday: 'long', day: 'numeric', month: 'long' })
const monday = d => addDays(-((local(d).getDay() + 6) % 7), local(d))
const isDone = t => t.status === 'done'
const order = (a, b) => isDone(a) - isDone(b) || (a.time || '99').localeCompare(b.time || '99') || PRIO_RANK[a.priority] - PRIO_RANK[b.priority]
const drag = t => (t.readOnly ? {} : { draggable: true, onDragStart: e => { e.dataTransfer.setData('id', t.id); e.dataTransfer.effectAllowed = 'move' } })

// A planner: the month or week on the left, the chosen day's page on the right.
// Tasks other people share with me appear too, read-only.
// Drag a task to a day to schedule it, or to the "Someday" tray to clear its date.
export function CalendarView({ tasks, projects, rowProps, onAdd, inputRef, shared, calendars }) {
  const t0 = today()
  const [day, setDay] = useState(t0)
  const [mode, setMode] = useState(() => (localStorage.getItem('orbit:calendar') === 'week' ? 'week' : 'month'))
  const [hidden, setHidden] = useState([])
  const [over, setOver] = useState(null)
  const [dir, setDir] = useState(0)
  const still = useReducedMotion()
  const grid = useRef(), refocus = useRef(false)
  useEffect(() => localStorage.setItem('orbit:calendar', mode), [mode])
  // Arrow keys can cross into another month, which redraws the grid, so focus follows the chosen day.
  useEffect(() => { if (refocus.current) { refocus.current = false; grid.current?.querySelector('.cal-day.on .cal-num')?.focus() } }, [day])

  const { projectsById: byId, onUpdate } = rowProps
  // Everything on the calendar belongs to a layer that can be hidden: a project of mine, one shared with me, or a person's calendar.
  const people = calendars.map((c, i) => ({ ...c, id: `person:${c.id}`, color: PEOPLE[i % PEOPLE.length] }))
  const viaProject = new Set(shared.tasks.map(t => t.id)) // someone may share both their calendar and a project in it
  const others = [
    ...shared.tasks.map(t => ({ ...t, readOnly: true, layer: t.projectId, from: byId[t.projectId]?.ownerName, project: byId[t.projectId]?.name })),
    ...people.flatMap(c => c.tasks.filter(t => !viaProject.has(t.id)).map(t => ({ ...t, readOnly: true, layer: c.id, from: c.name, color: c.color }))),
  ]
  const layers = [...projects, ...shared.projects.map(p => ({ ...p, from: p.ownerName })), ...people.map(c => ({ ...c, from: c.name }))]
  const color = t => t.color || byId[t.projectId]?.color || 'var(--accent)'
  const onOpen = t => (t.readOnly ? notify('This task is view only', 'info', `${t.from} shared it with you. Only they can change it.`) : rowProps.onOpen(t.id))
  const month = day.slice(0, 7), first = local(`${month}-01`)
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const start = monday(mode === 'week' ? day : `${month}-01`)
  const lead = (first.getDay() + 6) % 7
  const days = [...Array(mode === 'week' ? 7 : Math.ceil((lead + length) / 7) * 7)].map((_, i) => addDays(i, local(start)))

  const shown = tasks.filter(t => !hidden.includes(t.projectId))
  const byDay = {}
  const seen = others.filter(t => !hidden.includes(t.layer))
  ;[...shown, ...seen].forEach(t => { if (t.due) (byDay[t.due] ||= []).push(t) })
  Object.values(byDay).forEach(ts => ts.sort(order))
  const someday = shown.filter(t => !t.due && !isDone(t)).sort(order)
  const overdue = shown.filter(t => t.due && t.due < t0 && !isDone(t))
  const span = (mode === 'week' ? days : days.filter(d => d.startsWith(month))).flatMap(d => byDay[d] || []).filter(t => !t.readOnly)
  const spanDone = span.filter(isDone).length
  const list = byDay[day] || [], mine = list.filter(t => !t.readOnly), listDone = mine.filter(isDone).length

  const pick = d => { if (d !== day) setDir(d > day ? 1 : -1); setDay(d) }
  const step = n => {
    if (mode === 'week') return pick(addDays(n * 7, local(day)))
    const m = iso(new Date(first.getFullYear(), first.getMonth() + n, 1)).slice(0, 7)
    pick(m === t0.slice(0, 7) ? t0 : `${m}-01`)
  }
  const keys = e => {
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!n || !e.target.classList.contains('cal-num')) return
    e.preventDefault(); refocus.current = true; pick(addDays(n, local(day)))
  }
  const target = (key, due) => ({
    onDragOver: e => { e.preventDefault(); if (over !== key) setOver(key) },
    onDragLeave: e => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(null) },
    onDrop: e => {
      e.preventDefault(); setOver(null)
      const t = tasks.find(x => x.id === e.dataTransfer.getData('id'))
      if (t && (t.due || null) !== due) onUpdate(t.id, { due })
    },
  })
  const add = data => { setHidden(h => h.filter(id => id !== data.projectId)); onAdd(data) }
  const toggle = id => setHidden(h => (h.includes(id) ? h.filter(x => x !== id) : [...h, id]))
  const tick = t => t.readOnly ? <Users className="cal-from" size={13} style={{ color: color(t) }} aria-label={`Shared by ${t.from}`} /> : (
    <button className={`check sm ${isDone(t) ? 'done' : ''}`} style={{ '--c': color(t) }} aria-label={`${isDone(t) ? 'Reopen' : 'Complete'} ${t.title}`}
      onClick={e => { e.stopPropagation(); onUpdate(t.id, { status: isDone(t) ? 'todo' : 'done' }) }}>{isDone(t) && <Check size={10} strokeWidth={3} />}</button>
  )
  const row = t => (
    <li key={t.id} className={`cal-row ${isDone(t) ? 'done' : ''} ${t.readOnly ? 'theirs' : ''}`} {...drag(t)} onDragEnd={() => setOver(null)}>
      {tick(t)}
      <button className="cal-row-text" onClick={() => onOpen(t)}>
        <span>{t.title}</span>
        <small>{t.time && <b>{clock(t.time)}</b>}<i className="swatch" style={{ background: color(t) }} />{t.readOnly ? [t.from, t.project].filter(Boolean).join(' · ') : byId[t.projectId]?.name}{t.subtasks?.length > 0 && ` · ${t.subtasks.filter(s => s.done).length}/${t.subtasks.length} steps`}</small>
      </button>
      <span className={`flag ${t.priority}`} title={`${t.priority} priority`} />
    </li>
  )

  return (
    <div className="planner">
      <section className="cal" aria-label="Calendar">
        <div className="cal-bar">
          <div className="cal-title">
            <h2 aria-live="polite">{mode === 'week'
              ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).formatRange(local(days[0]), local(days[6]))
              : say(`${month}-01`, { month: 'long' })} <em>{days[mode === 'week' ? 6 : 10].slice(0, 4)}</em></h2>
            <p>{span.length ? `${spanDone} of ${span.length} done this ${mode}` : `Nothing planned this ${mode} yet`}</p>
          </div>
          <div className="seg" role="group" aria-label="Calendar layout">
            <button className={mode === 'month' ? 'on' : ''} aria-pressed={mode === 'month'} onClick={() => setMode('month')}><CalendarDays size={13} />Month</button>
            <button className={mode === 'week' ? 'on' : ''} aria-pressed={mode === 'week'} onClick={() => setMode('week')}><Columns3 size={13} />Week</button>
          </div>
          <div className="cal-nav">
            <button className="icon" aria-label={`Previous ${mode}`} onClick={() => step(-1)}><ChevronLeft size={17} /></button>
            <button className="btn sm" onClick={() => pick(t0)}>Today</button>
            <button className="icon" aria-label={`Next ${mode}`} onClick={() => step(1)}><ChevronRight size={17} /></button>
          </div>
        </div>
        <div className="cal-progress" aria-hidden><span style={{ width: `${span.length ? (spanDone / span.length) * 100 : 0}%` }} /></div>

        {layers.length > 1 && <div className="cal-filters" role="group" aria-label="Show projects and shared calendars">
          {layers.map(p => (
            <button key={p.id} aria-pressed={!hidden.includes(p.id)} style={{ '--c': p.color }} title={p.from && `Shared by ${p.from}`} onClick={() => toggle(p.id)}>{p.from ? <Users size={12} /> : <i />}{p.name}</button>
          ))}
          {hidden.length > 0 && <button className="cal-all" onClick={() => setHidden([])}>Show all</button>}
        </div>}

        <div className="cal-clip" ref={grid} onKeyDown={keys}>
          <div className="cal-week" aria-hidden>
            {days.slice(0, 7).map(d => <span key={d}>{say(d, { weekday: 'short' })}</span>)}
          </div>
          <motion.div key={mode + start} className={`cal-grid ${mode}`} initial={{ opacity: 0, x: still ? 0 : dir * 28 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, ease: 'easeOut' }}>
            {days.map((d, i) => {
              const ts = byDay[d] || [], own = ts.filter(t => !t.readOnly), max = mode === 'week' ? Infinity : MAX
              return (
                <div key={d} className={`cal-day ${mode === 'week' || d.startsWith(month) ? '' : 'out'} ${i % 7 > 4 ? 'rest' : ''} ${d === t0 ? 'now' : ''} ${d === day ? 'on' : ''} ${d === over ? 'over' : ''}`}
                  onClick={() => pick(d)} {...target(d, d)}>
                  <div className="cal-top">
                    <button className="cal-num" tabIndex={d === day ? 0 : -1} aria-pressed={d === day} aria-current={d === t0 ? 'date' : undefined}
                      aria-label={`${long(d)}, ${ts.length} ${ts.length === 1 ? 'task' : 'tasks'}`}>{+d.slice(8)}</button>
                    <span className="cal-name" aria-hidden>{say(d, { weekday: 'long' })}</span>
                    {own.length > 0 && own.every(isDone) && <Check className="cal-clear" size={13} aria-label="All done" />}
                    <button className="cal-add" tabIndex={-1} aria-label={`Add a task on ${long(d)}`} onClick={e => { e.stopPropagation(); pick(d); inputRef.current?.focus() }}><Plus size={13} /></button>
                  </div>
                  {ts.slice(0, max).map(t => (
                    <div key={t.id} className={`cal-task ${t.readOnly ? 'theirs' : ''} ${isDone(t) ? 'done' : d < t0 && !t.readOnly ? 'late' : ''}`} style={{ '--c': color(t) }} {...drag(t)} onDragEnd={() => setOver(null)}>
                      {mode === 'week' && tick(t)}
                      <button title={`${t.time ? `${clock(t.time)} ` : ''}${t.title}${t.from ? `, shared by ${t.from}` : ''}`} onClick={e => { e.stopPropagation(); onOpen(t) }}>{t.time && <b>{clock(t.time)} </b>}{t.title}</button>
                    </div>
                  ))}
                  {ts.length > max && <span className="cal-more">+{ts.length - max}<i> more</i></span>}
                </div>
              )
            })}
          </motion.div>
        </div>
      </section>

      <aside className="cal-side">
        <section className="cal-page" aria-label="Chosen day">
          <motion.header key={day} initial={{ opacity: 0, y: still ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            <b>{+day.slice(8)}</b>
            <div><h3>{say(day, { weekday: 'long' })}</h3><p>{day === t0 ? 'Today' : say(day, { month: 'long', year: 'numeric' })}</p></div>
            {mine.length > 0 && <span className="cal-ring" title={`${listDone} of ${mine.length} done`}><Ring value={(listDone / mine.length) * 100} color="var(--accent)" size={42} /><i>{listDone}/{mine.length}</i></span>}
          </motion.header>
          <QuickAdd projects={projects} inputRef={inputRef} onAdd={add} defaultProjectId={(projects.find(p => !hidden.includes(p.id)) || projects[0])?.id} defaultDue={day} pickTime />
          {list.length ? <ul>{list.map(row)}</ul> : <p className="cal-quiet">{day < t0 ? 'Nothing was due on this day.' : 'An open day. Keep it that way, or give it something to hold.'}</p>}
        </section>

        {overdue.length > 0 && <section className="cal-late">
          <History size={16} /><span>{overdue.length} overdue {overdue.length === 1 ? 'task' : 'tasks'}</span>
          <button className="btn sm" onClick={() => overdue.forEach(t => onUpdate(t.id, { due: t0 }))}>Move to today</button>
        </section>}

        <section className={`cal-page cal-tray ${over === 'someday' ? 'over' : ''}`} aria-label="Tasks without a date" {...target('someday', null)}>
          <h3><Inbox size={15} />Someday<span>{someday.length || ''}</span></h3>
          {someday.length ? <ul>{someday.map(row)}</ul> : <p className="cal-quiet">Tasks without a date wait here. Drop one in to clear its date.</p>}
        </section>
      </aside>
    </div>
  )
}
