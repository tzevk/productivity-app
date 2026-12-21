import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { api, today, addDays } from './lib'
import { notify } from './toast'

export const MOODS = [
  { id: 'heavy', label: 'Heavy', color: '#6b5b9e' },
  { id: 'low', label: 'Low', color: '#3d72a6' },
  { id: 'steady', label: 'Steady', color: '#3a8a6e' },
  { id: 'good', label: 'Good', color: '#d19a24' },
  { id: 'bright', label: 'Bright', color: '#d0566e' },
]
const PROMPTS = [
  'What would make today feel well spent?',
  'What is one thing you are avoiding, and what is the smallest step toward it?',
  'Where did you feel most like yourself this week?',
  'What did you learn from something that did not go to plan?',
  'Who helped you recently, and how could you thank them?',
  'What are you building that future you will be glad about?',
  'What can you let go of today?',
  'Describe a moment from today you want to remember.',
  'What does a calm, productive day look like for you?',
  'What is working well right now that you should protect?',
  'If today had a title, what would it be?',
  'What decision have you been circling? Write both sides.',
]
const promptFor = d => PROMPTS[Math.abs([...d].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % PROMPTS.length]
const pretty = d => new Date(`${d}T12:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export function Journal() {
  const [entries, setEntries] = useState(null), [date, setDate] = useState(today())
  useEffect(() => { api('journal').then(setEntries).catch(() => setEntries([])) }, [])
  if (!entries) return <div className="skel tall" />
  const entry = entries.find(e => e.date === date)

  const save = async patch => { try { await persist(patch) } catch (e) { notify('Your entry was not saved', 'error', e.message) } }
  const persist = async patch => {
    if (entry) {
      setEntries(es => es.map(e => (e.id === entry.id ? { ...e, ...patch } : e)))
      await api(`journal?id=${entry.id}`, { method: 'PATCH', body: patch })
    } else {
      const created = await api('journal', { method: 'POST', body: { date, mood: '', gratitude: ['', '', ''], entry: '', ...patch } })
      setEntries(es => [created, ...es])
    }
  }
  const grat = entry?.gratitude?.length ? entry.gratitude : ['', '', '']
  const written = entries.filter(e => e.entry?.trim() || e.mood).sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="journal">
      <div className="journal-page">
        <div className="row between jhead">
          <button className="icon" onClick={() => setDate(addDays(-1, new Date(`${date}T12:00`)))}><ChevronLeft size={16} /></button>
          <div className="center">
            <p className="eyebrow">{date === today() ? 'Today' : date > today() ? 'Ahead' : 'Looking back'}</p>
            <h2 className="jdate">{pretty(date)}</h2>
          </div>
          <button className="icon" disabled={date >= today()} onClick={() => setDate(addDays(1, new Date(`${date}T12:00`)))}><ChevronRight size={16} /></button>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={date} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3 }}>
            <p className="jlabel">How are you arriving today?</p>
            <div className="moods">
              {MOODS.map(m => (
                <button key={m.id} className={`mood ${entry?.mood === m.id ? 'on' : ''}`} style={{ '--c': m.color }} onClick={() => save({ mood: entry?.mood === m.id ? '' : m.id })}>
                  <span className="mdot" />{m.label}
                </button>
              ))}
            </div>
            <p className="jlabel">Three things I am grateful for</p>
            <div className="gratitude">
              {grat.map((g, i) => (
                <div key={i} className="gline"><span className="serif">{i + 1}.</span>
                  <input defaultValue={g} key={`${date}-${i}`} placeholder={['A person', 'A small moment', 'Something you have'][i]}
                    onBlur={e => e.target.value !== g && save({ gratitude: grat.map((x, j) => (j === i ? e.target.value : x)) })} />
                </div>
              ))}
            </div>
            <p className="jlabel prompt-line">{promptFor(date)}</p>
            <textarea className="ruled" key={`e-${date}`} defaultValue={entry?.entry || ''} placeholder="Write as much or as little as you like"
              onBlur={e => e.target.value !== (entry?.entry || '') && save({ entry: e.target.value })} />
          </motion.div>
        </AnimatePresence>
      </div>
      <aside className="jindex">
        <p className="label-sm">Past pages</p>
        {!written.length && <p className="muted small">Your entries will gather here.</p>}
        {written.slice(0, 40).map(e => (
          <button key={e.id} className={`jitem ${e.date === date ? 'on' : ''}`} onClick={() => setDate(e.date)}>
            <span className="mdot" style={{ '--c': MOODS.find(m => m.id === e.mood)?.color || 'var(--line)' }} />
            <span className="grow"><b>{new Date(`${e.date}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</b>
              <span className="muted small ellipsis">{e.entry?.slice(0, 60) || 'Mood only'}</span></span>
          </button>
        ))}
      </aside>
    </div>
  )
}
