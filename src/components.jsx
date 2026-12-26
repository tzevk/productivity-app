import { usePomodoro, pomo, MODES, fmt } from './pomodoro'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, CircleDot, Circle, Trash2, X, Calendar, Plus, Search, CornerDownLeft, Play, Pause, RotateCcw, Timer, Flag, Hash } from 'lucide-react'
import { dueLabel, parseQuick, today, addDays } from './lib'

export const STATUSES = [
  { id: 'todo', label: 'To do', icon: Circle },
  { id: 'doing', label: 'In progress', icon: CircleDot },
  { id: 'done', label: 'Done', icon: Check },
]
const NEXT = { todo: 'doing', doing: 'done', done: 'todo' }
export const PRIO_RANK = { high: 0, medium: 1, low: 2 }

export function Ring({ value, color, size = 36, stroke = 3 }) {
  const r = size / 2 - stroke, c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} className="ring">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth={stroke} fill="none" />
      <motion.circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
        strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - (value / 100) * c }}
        transition={{ duration: 0.8, ease: 'easeOut' }} />
    </svg>
  )
}

export function QuickAdd({ projects, defaultProjectId, defaultDue, onAdd, inputRef, pickTime }) {
  const [text, setText] = useState(''), [picked, setPicked] = useState('')
  const parsed = useMemo(() => parseQuick(text, projects), [text, projects])
  const time = parsed.time || picked || null, day = parsed.due || defaultDue || (time ? today() : null)
  const target = projects.find(p => p.id === (parsed.projectId || defaultProjectId)) || projects[0]
  const submit = e => {
    e.preventDefault()
    if (!parsed.title || !target) return
    onAdd({ title: parsed.title, projectId: target.id, priority: parsed.priority || 'medium',
      due: day, time, tags: parsed.tags })
    setText(''); setPicked('')
  }
  const due = dueLabel(day, time)
  return (
    <form className="add" onSubmit={submit}>
      <Plus size={16} className="muted" />
      <input ref={inputRef} value={text} onChange={e => setText(e.target.value)}
        placeholder={projects.length ? 'Add a task. Try: Send invoice friday 5pm !high #billing' : 'Create a project to start adding tasks'} aria-label="Add a task" disabled={!projects.length} />
      {pickTime && <input type="time" className="add-time" value={parsed.time || picked} onChange={e => setPicked(e.target.value)} aria-label="Time, optional" title="Time, optional" />}
      <AnimatePresence>
        {text && (
          <motion.div className="chips" initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
            {target && <span className="chip"><span className="swatch" style={{ background: target.color }} />{target.name}</span>}
            {due && <span className={`chip ${due.tone}`}><Calendar size={11} />{due.text}</span>}
            {parsed.priority && <span className={`chip p-${parsed.priority}`}><Flag size={11} />{parsed.priority}</span>}
            {parsed.tags.map(t => <span key={t} className="chip"><Hash size={11} />{t}</span>)}
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  )
}

export function TaskRow({ task, project, onUpdate, onDelete, onOpen, showProject }) {
  const S = STATUSES.find(s => s.id === task.status)
  const due = task.status !== 'done' && dueLabel(task.due, task.time)
  const subDone = task.subtasks?.filter(s => s.done).length
  return (
    <motion.div layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.18 }} className={`task ${task.status}`} onClick={() => onOpen(task.id)}>
      <button className={`check ${task.status}`} style={{ '--c': project?.color || 'var(--accent)' }} title={`Mark ${NEXT[task.status]}`}
        onClick={e => { e.stopPropagation(); onUpdate(task.id, { status: NEXT[task.status] }) }}>
        <motion.span key={task.status} initial={{ scale: 0.4 }} animate={{ scale: 1 }}><S.icon size={13} strokeWidth={2.5} /></motion.span>
      </button>
      <span className="grow title">{task.title}</span>
      {task.subtasks?.length > 0 && <span className="meta">{subDone}/{task.subtasks.length}</span>}
      {task.tags?.slice(0, 2).map(t => <span key={t} className="tag">{t}</span>)}
      {showProject && project && <span className="meta proj"><span className="swatch" style={{ background: project.color }} />{project.name}</span>}
      {due && <span className={`due ${due.tone}`}>{due.text}</span>}
      <span className={`flag ${task.priority}`} title={`${task.priority} priority`} />
      <button className="icon fade" onClick={e => { e.stopPropagation(); onDelete(task.id) }}><Trash2 size={14} /></button>
    </motion.div>
  )
}

export function TaskList({ tasks, projectsById, ...rest }) {
  return (
    <div className="list">
      <AnimatePresence initial={false}>
        {tasks.map(t => <TaskRow key={t.id} task={t} project={projectsById[t.projectId]} {...rest} />)}
      </AnimatePresence>
    </div>
  )
}

export function Board({ tasks, projectsById, onUpdate, onOpen }) {
  const [over, setOver] = useState(null)
  return (
    <div className="board">
      {STATUSES.map(s => {
        const col = tasks.filter(t => t.status === s.id)
        return (
          <div key={s.id} className={`col ${over === s.id ? 'over' : ''}`}
            onDragOver={e => { e.preventDefault(); setOver(s.id) }} onDragLeave={() => setOver(null)}
            onDrop={e => { onUpdate(e.dataTransfer.getData('id'), { status: s.id }); setOver(null) }}>
            <div className="col-head"><s.icon size={13} />{s.label}<i>{col.length}</i></div>
            <AnimatePresence>
              {col.map(t => {
                const due = t.status !== 'done' && dueLabel(t.due, t.time), p = projectsById[t.projectId]
                return (
                  <motion.div key={t.id} layout layoutId={`b-${t.id}`} className="bcard" draggable
                    onDragStart={e => e.dataTransfer.setData('id', t.id)} onClick={() => onOpen(t.id)}
                    initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                    <span className={`flag ${t.priority}`} />
                    <p>{t.title}</p>
                    <div className="row small">
                      {p && <span className="meta"><span className="swatch" style={{ background: p.color }} />{p.name}</span>}
                      {due && <span className={`due ${due.tone}`}>{due.text}</span>}
                    </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}

export function Drawer({ task, projects, onUpdate, onDelete, onClose }) {
  const [sub, setSub] = useState('')
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onClose])
  if (!task) return null
  const set = patch => onUpdate(task.id, patch)
  const subs = task.subtasks || []
  return (
    <>
      <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.aside className="drawer" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 36 }}>
        <div className="row between">
          <div className="seg">
            {STATUSES.map(s => (
              <button key={s.id} className={task.status === s.id ? 'on' : ''} onClick={() => set({ status: s.id })}>
                <s.icon size={13} />{s.label}
              </button>
            ))}
          </div>
          <button className="icon" onClick={onClose}><X size={16} /></button>
        </div>
        <textarea className="dtitle" rows={2} defaultValue={task.title} key={`t${task.id}`}
          onBlur={e => e.target.value.trim() && e.target.value !== task.title && set({ title: e.target.value.trim() })} />
        <div className="fields">
          <label>Project
            <select value={task.projectId} onChange={e => set({ projectId: e.target.value })}>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>Priority
            <select value={task.priority} onChange={e => set({ priority: e.target.value })}>
              <option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
            </select>
          </label>
          <label>Due
            <input type="date" value={task.due || ''} onChange={e => set({ due: e.target.value || null })} />
          </label>
          <label>Time
            <input type="time" defaultValue={task.time || ''} key={`c${task.id}${task.time}`}
              onBlur={e => { const time = e.target.value || null; if (time !== (task.time || null)) set(time && !task.due ? { time, due: today() } : { time }) }} />
          </label>
          <label>Tags
            <input defaultValue={(task.tags || []).join(', ')} key={`g${task.id}`} placeholder="Separate with commas"
              onBlur={e => set({ tags: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} />
          </label>
        </div>
        <div className="quick-due">
          {[['Today', today()], ['Tomorrow', addDays(1)], ['Next week', addDays(7)], ['Clear', null]].map(([l, v]) => (
            <button key={l} onClick={() => set({ due: v })}>{l}</button>
          ))}
        </div>
        <h4>Checklist {subs.length > 0 && <span className="muted">{subs.filter(s => s.done).length}/{subs.length}</span>}</h4>
        <div className="subs">
          {subs.map(s => (
            <div key={s.id} className={`sub ${s.done ? 'done' : ''}`}>
              <button className={`check sm ${s.done ? 'done' : ''}`} style={{ '--c': 'var(--accent)' }}
                onClick={() => set({ subtasks: subs.map(x => (x.id === s.id ? { ...x, done: !x.done } : x)) })}>
                {s.done && <Check size={10} strokeWidth={3} />}
              </button>
              <span className="grow">{s.title}</span>
              <button className="icon fade" onClick={() => set({ subtasks: subs.filter(x => x.id !== s.id) })}><X size={12} /></button>
            </div>
          ))}
          <form onSubmit={e => { e.preventDefault(); if (!sub.trim()) return
            set({ subtasks: [...subs, { id: crypto.randomUUID(), title: sub.trim(), done: false }] }); setSub('') }}>
            <input value={sub} onChange={e => setSub(e.target.value)} placeholder="Add a step" />
          </form>
        </div>
        <h4>Notes</h4>
        <textarea className="notes" key={`n${task.id}`} defaultValue={task.notes} placeholder="Links, context and decisions"
          onBlur={e => e.target.value !== task.notes && set({ notes: e.target.value })} />
        <div className="dfoot">
          <span className="muted small">{task.createdAt && `Created ${new Date(task.createdAt).toLocaleDateString()}`}</span>
          <button className="btn danger" onClick={() => { onDelete(task.id); onClose() }}><Trash2 size={13} />Delete</button>
        </div>
      </motion.aside>
    </>
  )
}

export function Palette({ open, onClose, items }) {
  const [q, setQ] = useState(''), [i, setI] = useState(0)
  const ref = useRef()
  useEffect(() => { if (open) { setQ(''); setI(0); setTimeout(() => ref.current?.focus(), 10) } }, [open])
  const list = items.filter(x => `${x.label} ${x.search || ''}`.toLowerCase().includes(q.toLowerCase())).slice(0, 12)
  const key = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI(v => Math.min(v + 1, list.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setI(v => Math.max(v - 1, 0)) }
    if (e.key === 'Enter' && list[i]) { list[i].run(); onClose() }
    if (e.key === 'Escape') onClose()
  }
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div className="palette" initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.15 }}>
            <div className="row pinput"><Search size={15} className="muted" />
              <input ref={ref} value={q} onChange={e => { setQ(e.target.value); setI(0) }} onKeyDown={key} placeholder="Jump to a page, project or task" aria-label="Search" />
            </div>
            {list.map((x, j) => (
              <button key={x.key} className={`pitem ${j === i ? 'on' : ''}`} onMouseEnter={() => setI(j)} onClick={() => { x.run(); onClose() }}>
                {x.icon}<span className="grow">{x.label}</span><span className="muted small">{x.hint}</span>
                {j === i && <CornerDownLeft size={12} className="muted" />}
              </button>
            ))}
            {!list.length && <p className="muted empty">No matches</p>}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

export function FocusTimer({ onOpen }) {
  const p = usePomodoro()
  return (
    <div className="focus">
      <div className="row between"><button className="label-sm link" onClick={onOpen}><Timer size={12} />{MODES[p.mode].label}</button>
        <div className="mini-seg">{['focus', 'short'].map(m => <button key={m} className={p.mode === m ? 'on' : ''} onClick={() => pomo.pick(m)}>{MODES[m].min}m</button>)}</div>
      </div>
      <div className="row between">
        <span className="clock">{fmt(p.left)}</span>
        <div className="row gap4">
          <button className="icon" aria-label={p.endAt ? 'Pause' : 'Start'} onClick={pomo.toggle}>{p.endAt ? <Pause size={14} /> : <Play size={14} />}</button>
          <button className="icon" aria-label="Reset" onClick={pomo.reset}><RotateCcw size={13} /></button>
        </div>
      </div>
      <div className="bar"><motion.div animate={{ width: `${100 - (p.left / (MODES[p.mode].min * 60)) * 100}%` }} /></div>
    </div>
  )
}
