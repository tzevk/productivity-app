import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pin, Trash2, Search, Check, ChevronLeft, ChevronRight, Heart, Copy, Flame, NotebookPen, Sprout, Quote, Eye, Users } from 'lucide-react'
import { notify, ask } from './toast'
import { EmptyState } from './App'
import { ShareButton } from './people'
import { api, today, addDays } from './lib'
import { QUOTES, quoteIndex, AFFIRMATIONS, affirmationIndex } from './quotes'

function useCollection(name) {
  const [items, setItems] = useState(null)
  useEffect(() => { api(name).then(setItems).catch(() => setItems([])) }, [name])
  const add = async body => { const x = await api(name, { method: 'POST', body }); setItems(i => [x, ...i]); return x }
  const update = (id, patch) => {
    setItems(i => i.map(x => (x.id === id ? { ...x, ...patch, updatedAt: new Date().toISOString() } : x)))
    return api(`${name}?id=${id}`, { method: 'PATCH', body: patch })
  }
  const remove = id => { setItems(i => i.filter(x => x.id !== id)); return api(`${name}?id=${id}`, { method: 'DELETE' }) }
  return { items, add, update, remove }
}

/* ---------- Notes ---------- */
const NOTE_TINTS = ['none', 'sage', 'wheat', 'clay', 'ink', 'plum']

export function Notes() {
  const { items, add, update, remove } = useCollection('notes')
  const [openId, setOpenId] = useState(null), [q, setQ] = useState('')
  if (!items) return <div className="skel tall" />
  const list = items.filter(n => `${n.title} ${n.body}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.pinned - a.pinned) || new Date(b.updatedAt) - new Date(a.updatedAt))
  const mine = list.filter(n => !n.shared), theirs = list.filter(n => n.shared)
  const current = items.find(n => n.id === openId), ro = !!current?.shared
  const create = async () => setOpenId((await add({ title: '', body: '' })).id)
  return (
    <div className="notes-wrap">
      <div className="toolbar">
        <button className="btn primary sm" onClick={create}><Plus size={13} />New note</button>
        <label className="search"><Search size={13} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search notes" aria-label="Search notes" /></label>
      </div>
      {!items.length && <EmptyState icon={NotebookPen} title="Your notes live here" text="Meeting notes, ideas, decisions, drafts. Everything you want to keep, in one quiet place."
        action={<button className="btn primary" onClick={create}><Plus size={15} />Write your first note</button>} />}
      {items.length > 0 && !list.length && <p className="empty">No notes match "{q}".</p>}
      {[mine, theirs].map((group, g) => (g === 0 || group.length > 0) && <div key={g}>
      {g === 1 && <div className="label shared-label">Shared with me</div>}
      <div className="masonry">
        <AnimatePresence>
          {group.map((n, i) => (
            <motion.button key={n.id} layout className={`note-card tint-${n.color}`} onClick={() => setOpenId(n.id)}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ delay: i * 0.02 }}>
              {n.pinned && <Pin size={12} className="pin" />}
              <h3>{n.title || 'Untitled'}</h3>
              <p>{n.body.slice(0, 220) || 'Empty note'}</p>
              <span className="muted small">{new Date(n.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
              {n.shared ? <span className="muted small row gap4"><Eye size={12} />Shared by {n.ownerName}</span>
                : n.sharedWith?.length > 0 && <span className="muted small row gap4"><Users size={12} />Shared with {n.sharedWith.length}</span>}
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
      </div>)}
      <AnimatePresence>
        {current && (
          <>
            <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpenId(null)} />
            <motion.div className={`editor tint-${current.color}`} initial={{ opacity: 0, y: 20, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
              {ro ? <div className="row between">
                <p className="shared-by"><Eye size={13} />Shared by {current.ownerName}. Only they can make changes.</p>
                <button className="btn sm" onClick={() => setOpenId(null)}>Close</button>
              </div> : <div className="row between editor-bar">
                <div className="row gap4">
                  {NOTE_TINTS.map(t => <button key={t} className={`tint-dot tint-${t} ${current.color === t ? 'on' : ''}`} onClick={() => update(current.id, { color: t })} />)}
                </div>
                <div className="row gap4">
                  <ShareButton project={{ name: current.title || 'Untitled', sharedWith: current.sharedWith }} noun="note" onSave={ids => update(current.id, { sharedWith: ids })} />
                  <button className={`icon ${current.pinned ? 'active' : ''}`} title="Pin" onClick={() => update(current.id, { pinned: !current.pinned })}><Pin size={14} /></button>
                  <button className="icon danger" title="Delete" onClick={async () => { if (!(await ask('Delete this note?'))) return; remove(current.id).then(() => notify('Note deleted', 'success')).catch(e => notify('Could not delete the note', 'error', e.message)); setOpenId(null) }}><Trash2 size={14} /></button>
                  <button className="btn sm" onClick={() => { setOpenId(null); notify('Note saved', 'success') }}>Done</button>
                </div>
              </div>}
              <input className="etitle" key={`t${current.id}`} defaultValue={current.title} placeholder={ro ? 'Untitled' : 'Title'} readOnly={ro} autoFocus={!ro && !current.title}
                onBlur={e => !ro && e.target.value !== current.title && update(current.id, { title: e.target.value })} />
              <textarea className="ebody" key={`b${current.id}`} defaultValue={current.body} placeholder={ro ? 'Empty note' : 'Begin writing'} readOnly={ro}
                onBlur={e => !ro && e.target.value !== current.body && update(current.id, { body: e.target.value })} />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ---------- Habits ---------- */
const HABIT_COLORS = ['#163d7a', '#9a3149', '#c9a24a', '#4a6fb5', '#3a7a48', '#6b4f9e', '#2c5aa0', '#7a5b3a']
const streakOf = log => {
  const s = new Set(log); let n = 0, d = s.has(today()) ? 0 : 1
  while (s.has(addDays(-d))) { n++; d++ }
  return n
}

export function useHabits() { return useCollection('habits') }

export function HabitStrip({ habits }) {
  const { items, update } = habits
  if (!items?.length) return null
  const t = today()
  return (
    <div className="habit-strip">
      {items.map(h => {
        const done = h.log.includes(t)
        return (
          <motion.button key={h.id} whileTap={{ scale: 0.95 }} className={`hpill ${done ? 'done' : ''}`} style={{ '--c': h.color }}
            onClick={() => update(h.id, { log: done ? h.log.filter(d => d !== t) : [...h.log, t] })}>
            <span className="hcheck">{done && <Check size={11} strokeWidth={3} />}</span>{h.name}
            {streakOf(h.log) > 1 && <span className="streak"><Flame size={11} />{streakOf(h.log)}</span>}
          </motion.button>
        )
      })}
    </div>
  )
}

export function Habits({ habits }) {
  const { items, add, update, remove } = habits
  const [name, setName] = useState('')
  const days = useMemo(() => [...Array(28)].map((_, i) => addDays(i - 27)), [])
  if (!items) return <div className="skel tall" />
  const toggle = (h, d) => update(h.id, { log: h.log.includes(d) ? h.log.filter(x => x !== d) : [...h.log, d] })
  return (
    <>
      <form className="add" onSubmit={async e => { e.preventDefault(); if (!name.trim()) return
        try { await add({ name: name.trim(), color: HABIT_COLORS[items.length % HABIT_COLORS.length], log: [] }); setName(''); notify('Habit added', 'success', 'Check it off each day from Today.') }
        catch (err) { notify('Could not add the habit', 'error', err.message) } }}>
        <Plus size={16} className="muted" /><input value={name} onChange={e => setName(e.target.value)} placeholder="Name a habit you want to keep" aria-label="New habit" />
      </form>
      {!items.length && <EmptyState icon={Sprout} title="Grow a small habit" text="Name something you want to do most days. Each tick fills a square, and the streaks take care of themselves." />}
      <div className="habits">
        {items.map((h, i) => {
          const last28 = days.filter(d => h.log.includes(d)).length
          return (
            <motion.div key={h.id} className="habit" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <div className="row between">
                <div>
                  <h3><span className="swatch" style={{ background: h.color }} />{h.name}</h3>
                  <p className="muted small">{streakOf(h.log)} day streak, {Math.round((last28 / 28) * 100)}% of the last 4 weeks</p>
                </div>
                <button className="icon fade-in danger" onClick={async () => (await ask(`Delete "${h.name}"?`, { detail: 'Its streak history goes with it.' })) && remove(h.id).then(() => notify('Habit removed', 'success'))}><Trash2 size={14} /></button>
              </div>
              <div className="heat">
                {days.map(d => (
                  <button key={d} title={d} className={`cell ${h.log.includes(d) ? 'on' : ''} ${d === today() ? 'now' : ''}`}
                    style={{ '--c': h.color }} onClick={() => toggle(h, d)} />
                ))}
              </div>
            </motion.div>
          )
        })}
      </div>
    </>
  )
}

/* ---------- Daily quote ---------- */
export function QuoteCard({ onOpen }) {
  const [text, author, book] = QUOTES[quoteIndex()]
  return (
    <motion.button className="quote-card" onClick={onOpen} whileHover={{ y: -2 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <span className="label-sm">Today's thought</span>
      <p className="serif">{text}</p>
      <span className="muted small">{author}, <i>{book}</i></span>
    </motion.button>
  )
}

export function QuotePage() {
  const base = quoteIndex()
  const [i, setI] = useState(base)
  const [favs, setFavs] = useState(() => JSON.parse(localStorage.getItem('orbit:favquotes:books') || '[]'))
  const [copied, setCopied] = useState(false)
  useEffect(() => localStorage.setItem('orbit:favquotes:books', JSON.stringify(favs)), [favs])
  useEffect(() => {
    const k = e => { if (e.key === 'ArrowRight') setI(v => (v + 1) % QUOTES.length); if (e.key === 'ArrowLeft') setI(v => (v - 1 + QUOTES.length) % QUOTES.length) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  const [text, author, book] = QUOTES[i]
  const fav = favs.includes(i)
  return (
    <div className="quote-page">
      <Quote size={28} className="qmark" />
      <p className="qdate">{i === base ? new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) : `Quote ${i + 1} of ${QUOTES.length}`}</p>
      <AnimatePresence mode="wait">
        <motion.blockquote key={i} initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -10, filter: 'blur(6px)' }} transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}>
          <p className="serif">{text}</p>
          <footer>{author}<cite>{book}</cite></footer>
        </motion.blockquote>
      </AnimatePresence>
      <div className="qactions">
        <button className="icon" onClick={() => setI((i - 1 + QUOTES.length) % QUOTES.length)}><ChevronLeft size={16} /></button>
        <button className={`icon ${fav ? 'loved' : ''}`} onClick={() => setFavs(f => (fav ? f.filter(x => x !== i) : [...f, i]))}><Heart size={15} fill={fav ? 'currentColor' : 'none'} /></button>
        <button className="icon" onClick={() => { navigator.clipboard.writeText(`"${text}" ${author}, ${book}`); setCopied(true); notify('Quote copied', 'success'); setTimeout(() => setCopied(false), 1200) }}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
        </button>
        {i !== base && <button className="link small" onClick={() => setI(base)}>Back to today</button>}
        <button className="icon" onClick={() => setI((i + 1) % QUOTES.length)}><ChevronRight size={16} /></button>
      </div>
      {favs.length > 0 && (
        <div className="favs">
          <span className="label-sm">Saved</span>
          {favs.map(f => <button key={f} onClick={() => setI(f)} className="serif">{QUOTES[f][0]}<span className="muted small">{QUOTES[f][1]}, <i>{QUOTES[f][2]}</i></span></button>)}
        </div>
      )}
    </div>
  )
}

export function Daily() {
  const [tab, setTab] = useState('today')
  return (
    <>
      <div className="seg center-seg">
        {[['today', 'Today'], ['affirmations', 'Affirmations']].map(([id, l]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          {tab === 'today' ? <><QuotePage /><AffirmationOfDay /></> : <AffirmationList />}
        </motion.div>
      </AnimatePresence>
    </>
  )
}

function AffirmationOfDay() {
  return (
    <div className="affirm-day">
      <span className="label-sm">Affirmation for today</span>
      <motion.p className="serif" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3, duration: 0.8 }}>
        {AFFIRMATIONS[affirmationIndex()]}
      </motion.p>
      <span className="muted small">Read it slowly, out loud if you can. Then begin.</span>
    </div>
  )
}

function AffirmationList() {
  const [active, setActive] = useState(affirmationIndex())
  return (
    <div className="affirm-list">
      <p className="lede center">Words you return to shape the work you do. Tap one to hold it for a breath.</p>
      {AFFIRMATIONS.map((a, i) => (
        <motion.button key={i} className={`affirm ${i === active ? 'on' : ''}`} onClick={() => setActive(i)}
          initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.025, 0.6) }}>
          {i === active && <motion.span layoutId="breath" className="breath" />}
          <span className="serif">{a}</span>
        </motion.button>
      ))}
    </div>
  )
}
