import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { PAINTINGS, THEMES, artNow, nextArt, subscribeArt, getPrefs, setPrefs } from './gallery'
import { motion, AnimatePresence } from 'framer-motion'
import { Play, Pause, RotateCcw, SkipForward, Waves, VolumeX, Target, ChevronRight, Heart, Compass, Sparkles, X as Close } from 'lucide-react'
import { notify } from './toast'

// One timer for the whole app, kept outside React so it survives page changes.
export const MODES = { focus: { label: 'Focus', min: 25 }, short: { label: 'Short break', min: 5 }, long: { label: 'Long break', min: 15 } }
const todayKey = () => `orbit:pomo:${new Date().toISOString().slice(0, 10)}`
let baseTitle = document.title
let state = { mode: 'focus', left: 25 * 60, endAt: null, round: 0, done: Number(localStorage.getItem(todayKey()) || 0), intent: '' }
const subs = new Set()
const set = patch => { state = { ...state, ...patch }; subs.forEach(f => f()) }
export const usePomodoro = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => state)

const finish = () => {
  const wasFocus = state.mode === 'focus'
  const done = wasFocus ? state.done + 1 : state.done, round = wasFocus ? state.round + 1 : state.round
  if (wasFocus) localStorage.setItem(todayKey(), done)
  const next = wasFocus ? (round % 4 === 0 ? 'long' : 'short') : 'focus'
  set({ mode: next, left: MODES[next].min * 60, endAt: null, done, round }); document.title = baseTitle
  chime()
  notify(wasFocus ? 'Focus session complete' : 'Break is over', 'success', wasFocus ? `Rest for ${MODES[next].min} minutes. You have done ${done} today.` : 'Back to it, gently.')
  try { document.hidden && new Notification(wasFocus ? 'Focus session complete' : 'Break is over') } catch {}
}
setInterval(() => {
  if (!state.endAt) return
  const left = Math.max(0, Math.round((state.endAt - Date.now()) / 1000))
  if (left !== state.left) set({ left })
  document.title = `${fmt(left)} ${MODES[state.mode].label} | Orbit`
  if (left === 0) finish()
}, 250)

export const pomo = {
  toggle() {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission()
    if (!state.endAt) { baseTitle = document.title; set({ endAt: Date.now() + state.left * 1000 }) }
    else { set({ endAt: null }); document.title = baseTitle }
  },
  reset: () => { if (state.endAt) document.title = baseTitle; set({ left: MODES[state.mode].min * 60, endAt: null }) },
  pick: mode => { if (state.endAt) document.title = baseTitle; set({ mode, left: MODES[mode].min * 60, endAt: null }) },
  skip: () => finish(),
  intent: intent => set({ intent }),
}
export const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

// Soft generated ocean: filtered noise with a slow swell. No audio files needed.
let audio = null
function chime() {
  try {
    const c = new AudioContext(), o = c.createOscillator(), g = c.createGain()
    o.frequency.value = 528; o.type = 'sine'; g.gain.setValueAtTime(0.0001, c.currentTime)
    g.gain.exponentialRampToValueAtTime(0.18, c.currentTime + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 2.4)
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 2.5)
  } catch {}
}
function toggleOcean() {
  if (audio) { audio.ctx.close(); audio = null; set({}); return }
  const ctx = new AudioContext(), len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2 }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520
  const gain = ctx.createGain(); gain.gain.value = 0.35
  const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 0.09; depth.gain.value = 0.22
  lfo.connect(depth).connect(gain.gain); src.connect(lp).connect(gain).connect(ctx.destination); src.start(); lfo.start()
  audio = { ctx }; set({})
}

export function Pomodoro({ tasks = [] }) {
  const s = usePomodoro()
  const total = MODES[s.mode].min * 60, progress = 1 - s.left / total
  const running = !!s.endAt
  const open = useMemo(() => tasks.filter(t => t.status !== 'done').slice(0, 40), [tasks])
  useEffect(() => {
    const k = e => { if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); pomo.toggle() } }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  const R = 132, C = 2 * Math.PI * R
  return (
    <section className={`pomo ${s.mode} ${running ? 'running' : ''}`}>
      <Gallery advance={s.done} />

      <div className="pomo-body">
        <div className="pomo-modes" role="tablist">
          {Object.entries(MODES).map(([k, m]) => <button key={k} role="tab" aria-selected={s.mode === k} className={s.mode === k ? 'on' : ''} onClick={() => pomo.pick(k)}>{m.label}</button>)}
        </div>

        <div className="pomo-dial">
          <motion.div className="pomo-breath" animate={running ? { scale: [1, 1.06, 1], opacity: [0.5, 0.85, 0.5] } : { scale: 1, opacity: 0.4 }}
            transition={running ? { duration: 8, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.6 }} />
          <svg viewBox="0 0 300 300" aria-hidden>
            <circle cx="150" cy="150" r={R} className="track" />
            <circle cx="150" cy="150" r={R} className="fill" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 150 150)" />
          </svg>
          <div className="pomo-time">
            <span className="pomo-kicker">{MODES[s.mode].label}</span>
            <span className="pomo-clock">{fmt(s.left)}</span>
            <span className="pomo-hint">{running ? (s.mode === 'focus' ? 'Breathe in for four, out for four' : 'Rest your eyes, unclench your shoulders') : 'Press space to begin'}</span>
          </div>
        </div>

        <div className="pomo-controls">
          <button className="pomo-btn ghosty" onClick={pomo.reset} aria-label="Reset"><RotateCcw size={18} /></button>
          <button className="pomo-btn pomo-play" onClick={pomo.toggle} aria-label={running ? 'Pause' : 'Start'}>{running ? <Pause size={26} /> : <Play size={26} />}</button>
          <button className="pomo-btn ghosty" onClick={pomo.skip} aria-label="Skip to next"><SkipForward size={18} /></button>
        </div>

        <label className="pomo-intent">
          <Target size={15} />
          <input list="pomo-tasks" value={s.intent} onChange={e => pomo.intent(e.target.value)} placeholder="What will you give this session to?" />
          <datalist id="pomo-tasks">{open.map(t => <option key={t.id} value={t.title} />)}</datalist>
        </label>

        <div className="pomo-foot">
          <div className="pomo-pips" title="Sessions in this cycle">{[0, 1, 2, 3].map(i => <span key={i} className={i < s.round % 4 || (s.round && s.round % 4 === 0 && s.mode === 'long') ? 'on' : ''} />)}</div>
          <span>{s.done} {s.done === 1 ? 'session' : 'sessions'} today, {s.done * 25} focused minutes</span>
          <button className={`pomo-sound ${audio ? 'on' : ''}`} onClick={toggleOcean}>{audio ? <Waves size={15} /> : <VolumeX size={15} />}{audio ? 'Ocean on' : 'Ocean sound'}</button>
        </div>
      </div>
    </section>
  )
}

// A slowly changing gallery. Each painting drifts and zooms, then gives way to the next.
const seenKey = 'orbit:art:seen', keptKey = 'orbit:art:kept'
const load = k => { try { return JSON.parse(localStorage.getItem(k)) || [] } catch { return [] } }
function Gallery({ advance }) {
  const wide = typeof window !== 'undefined' && window.innerWidth > 900
  const i = useSyncExternalStore(subscribeArt, artNow)
  const [ready, setReady] = useState({})
  const [seen, setSeen] = useState(() => load(seenKey)), [kept, setKept] = useState(() => load(keptKey))
  const [card, setCard] = useState(true)
  const art = PAINTINGS[i]
  const next = nextArt
  useEffect(() => { if (advance) next() }, [advance])
  useEffect(() => {
    setCard(true); const t = setTimeout(() => setCard(false), 12000)
    if (!seen.includes(art.id)) { const n = [...seen, art.id]; setSeen(n); localStorage.setItem(seenKey, JSON.stringify(n)) }
    const pre = new Image(); pre.src = PAINTINGS[(i + 1) % PAINTINGS.length].src(wide ? 1920 : 1280)
    return () => clearTimeout(t)
  }, [i])
  const keep = () => {
    const n = kept.includes(art.id) ? kept.filter(x => x !== art.id) : [...kept, art.id]
    setKept(n); localStorage.setItem(keptKey, JSON.stringify(n))
    if (!kept.includes(art.id)) notify('Added to your collection', 'success', `${art.title}, ${art.artist}`)
  }
  return (
    <>
      <div className="gallery" aria-hidden>
        <AnimatePresence>
          <motion.div key={art.id} className="gallery-frame" initial={{ opacity: 0 }} animate={{ opacity: ready[art.id] ? 1 : 0 }} exit={{ opacity: 0 }} transition={{ duration: 2.4, ease: 'easeInOut' }}>
            <img src={art.src(wide ? 1920 : 1280)} alt="" onLoad={() => setReady(r => ({ ...r, [art.id]: true }))} className={`kb kb${art.id % 4}`} />
          </motion.div>
        </AnimatePresence>
        <div className="gallery-veil" />
      </div>
      <div className="gallery-label" onMouseEnter={() => setCard(true)} onMouseLeave={() => setCard(false)}>
        <span className="gallery-kicker"><Compass size={12} />{seen.length} of {PAINTINGS.length} discovered</span>
        <AnimatePresence mode="wait">
          <motion.div key={art.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
            <b>{art.title}</b>
            <span className="gallery-meta">{art.artist}, {art.year}</span>
            <AnimatePresence>{card && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>{art.note}</motion.p>}</AnimatePresence>
          </motion.div>
        </AnimatePresence>
        <div className="gallery-actions">
          <button onClick={keep} className={kept.includes(art.id) ? 'on' : ''} aria-label="Keep in my collection"><Heart size={14} fill={kept.includes(art.id) ? 'currentColor' : 'none'} />{kept.includes(art.id) ? 'Kept' : 'Keep'}</button>
          <button onClick={next} aria-label="Discover another painting">Discover another<ChevronRight size={14} /></button>
        </div>
      </div>
    </>
  )
}

// Behind every page: the current painting, softly blurred under a paper wash.
export function ArtBackdrop() {
  const i = useSyncExternalStore(subscribeArt, artNow), art = PAINTINGS[i]
  const [ready, setReady] = useState({})
  return (
    <div className="art-backdrop" aria-hidden>
      <AnimatePresence>
        <motion.img key={art.id} src={art.src(1280)} alt="" onLoad={() => setReady(r => ({ ...r, [art.id]: true }))}
          initial={{ opacity: 0 }} animate={{ opacity: ready[art.id] ? 1 : 0 }} exit={{ opacity: 0 }} transition={{ duration: 2.4 }} className={`kb kb${art.id % 4}`} />
      </AnimatePresence>
      <div className="art-wash" />
    </div>
  )
}

// The Today page opens on a window into the current painting.
export function TodayHero({ greeting, firstName, quote, onQuote, children }) {
  const i = useSyncExternalStore(subscribeArt, artNow), art = PAINTINGS[i]
  const prefs = useSyncExternalStore(subscribeArt, getPrefs)
  const [panel, setPanel] = useState(false)
  const day = new Date().toDateString()
  const intention = prefs.intentionDay === day ? prefs.intention : ''
  const hour = new Date().getHours()
  const hello = prefs.name ? `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${prefs.name}` : greeting
  const [ready, setReady] = useState({})
  const wide = typeof window !== 'undefined' && window.innerWidth > 900
  return (
    <section className="hero">
      <div className="hero-art" aria-hidden>
        <AnimatePresence>
          <motion.img key={art.id} src={art.src(wide ? 1920 : 1280)} alt="" onLoad={() => setReady(r => ({ ...r, [art.id]: true }))}
            initial={{ opacity: 0 }} animate={{ opacity: ready[art.id] ? 1 : 0 }} exit={{ opacity: 0 }} transition={{ duration: 2.4 }} className={`kb kb${art.id % 4}`} />
        </AnimatePresence>
      </div>
      <div className="hero-body">
        <motion.p className="hero-date" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</motion.p>
        <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>{hello}</motion.h1>
        <label className="hero-intent"><Target size={15} />
          <input value={intention} placeholder="Set one intention for today" maxLength={120} aria-label="Today's intention"
            onChange={e => setPrefs({ intention: e.target.value, intentionDay: day })} onKeyDown={e => e.key === 'Enter' && e.target.blur()} />
        </label>
        <motion.button className="hero-quote" onClick={onQuote} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
          <span>“{quote[0]}”</span><em>{quote[1]}, <i>{quote[2]}</i></em>
        </motion.button>
        {children}
      </div>
      <button className="hero-personal" onClick={() => setPanel(true)}><Sparkles size={13} />Make it yours</button>
      <AnimatePresence>{panel && <Personalise prefs={prefs} firstName={firstName} onClose={() => setPanel(false)} />}</AnimatePresence>
      <AnimatePresence mode="wait">
        <motion.button key={art.id} className="hero-credit" onClick={nextArt} title="Discover another painting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <Compass size={12} /><span><b>{art.title}</b> {art.artist}, {art.year}</span><ChevronRight size={12} />
        </motion.button>
      </AnimatePresence>
    </section>
  )
}

function Personalise({ prefs, firstName, onClose }) {
  const toggle = k => setPrefs({ themes: prefs.themes.includes(k) ? prefs.themes.filter(x => x !== k) : [...prefs.themes, k] })
  return (
    <motion.div className="personal" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6 }}>
      <div className="row between"><b>Make it yours</b><button className="icon xs" aria-label="Close" onClick={onClose}><Close size={14} /></button></div>
      <label className="personal-field"><span>Greet me as</span>
        <input defaultValue={prefs.name} placeholder={firstName} maxLength={40} onBlur={e => setPrefs({ name: e.target.value.trim() })} /></label>
      <span className="personal-h">Paintings I love</span>
      <div className="personal-chips">
        {Object.entries(THEMES).map(([k, l]) => <button key={k} className={prefs.themes.includes(k) ? 'on' : ''} onClick={() => toggle(k)}>{l}</button>)}
      </div>
      <p className="personal-note">{prefs.themes.length ? 'Only these will appear.' : 'All paintings are in rotation.'}</p>
      <span className="personal-h">Change the painting every</span>
      <div className="personal-chips">
        {[1, 3, 10, 30].map(m => <button key={m} className={prefs.minutes === m ? 'on' : ''} onClick={() => setPrefs({ minutes: m })}>{m} min</button>)}
      </div>
      <button className="btn primary sm personal-done" onClick={() => { onClose(); notify('Made yours', 'success', 'Your preferences are saved on this device.') }}>Done</button>
    </motion.div>
  )
}
