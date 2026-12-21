import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, X, BookOpen, Bookmark, BookCheck, Library as LibraryIcon, ExternalLink, Sparkles, Shuffle, Loader2, Globe } from 'lucide-react'
import { BOOKS, SHELVES, KINDS, kindOf, bookIndex, yearLabel } from './books'
import { QUOTES } from './quotes'
import { notify } from './toast'

// Covers painted in SVG: a palette, a motif, and the title set like a letterpress plate.
function Motif({ kind, c }) {
  const s = { stroke: c, fill: 'none', strokeWidth: 1.4, opacity: 0.85 }
  switch (kind) {
    case 'stars': return <g fill={c}>{[[30, 40], [95, 30], [70, 70], [120, 60], [40, 95], [110, 100], [80, 45]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.6 : 2.6} />)}<path d="M75 110 l4 10 l10 1 l-8 6 l3 10 l-9-6 l-9 6 l3-10 l-8-6 l10-1z" fill={c} /></g>
    case 'moon': return <g><circle cx="75" cy="80" r="34" fill={c} opacity=".9" /><circle cx="90" cy="70" r="30" fill="var(--cover-bg)" /></g>
    case 'sun': return <g {...s}><circle cx="75" cy="80" r="22" fill={c} />{Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return <line key={i} x1={75 + Math.cos(a) * 30} y1={80 + Math.sin(a) * 30} x2={75 + Math.cos(a) * 44} y2={80 + Math.sin(a) * 44} /> })}</g>
    case 'rays': return <g {...s}>{Array.from({ length: 13 }, (_, i) => <line key={i} x1="75" y1="130" x2={15 + i * 10} y2="30" />)}<circle cx="75" cy="130" r="8" fill={c} /></g>
    case 'waves': return <g {...s}>{[0, 1, 2, 3, 4].map(i => <path key={i} d={`M10 ${60 + i * 14} q16 -10 32 0 t32 0 t32 0 t32 0 t32 0`} />)}</g>
    case 'river': return <g {...s}><path d="M60 30 C100 60 40 90 85 130" strokeWidth="6" opacity=".6" /><path d="M20 120 q30-30 55-10 t55-20" /></g>
    case 'hills': return <g fill={c}><path d="M0 120 Q40 70 80 110 T150 95 V160 H0Z" opacity=".55" /><path d="M0 135 Q50 100 100 128 T150 120 V160 H0Z" opacity=".9" /></g>
    case 'dunes': return <g fill={c}><path d="M0 110 Q50 80 90 105 T150 100 V160 H0Z" opacity=".5" /><path d="M0 130 Q60 105 150 125 V160 H0Z" /><circle cx="110" cy="50" r="12" /></g>
    case 'mountain': return <g><path d="M10 130 L60 50 L85 90 L100 70 L140 130Z" fill={c} opacity=".9" /><path d="M60 50 L70 66 L52 64Z" fill="var(--cover-bg)" opacity=".7" /></g>
    case 'leaves': return <g fill={c}>{[[45, 60, -30], [85, 50, 20], [65, 95, -10], [105, 90, 35], [40, 110, 15]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx="9" ry="20" transform={`rotate(${r} ${x} ${y})`} opacity={0.6 + (i % 2) * 0.3} />)}</g>
    case 'flowers': return <g fill={c}>{[[50, 60], [100, 70], [75, 105]].map(([x, y], i) => <g key={i}>{[0, 72, 144, 216, 288].map(r => <ellipse key={r} cx={x} cy={y - 9} rx="5" ry="10" transform={`rotate(${r} ${x} ${y})`} opacity=".8" />)}<circle cx={x} cy={y} r="4" fill="var(--cover-bg)" /></g>)}</g>
    case 'tree': return <g fill={c}><rect x="72" y="85" width="6" height="45" /><circle cx="75" cy="70" r="30" opacity=".85" /><circle cx="55" cy="82" r="16" opacity=".7" /><circle cx="96" cy="80" r="18" opacity=".7" /></g>
    case 'window': return <g {...s}><path d="M45 130 V70 a30 30 0 0 1 60 0 V130Z" strokeWidth="2" /><line x1="75" y1="40" x2="75" y2="130" /><line x1="45" y1="90" x2="105" y2="90" /></g>
    case 'arches': return <g {...s}>{[0, 1, 2].map(i => <path key={i} d={`M${25 + i * 35} 130 V85 a17 17 0 0 1 34 0 V130`} strokeWidth="1.8" />)}</g>
    case 'ring': return <g><circle cx="75" cy="80" r="30" fill="none" stroke={c} strokeWidth="7" /><circle cx="75" cy="80" r="40" fill="none" stroke={c} strokeWidth=".8" strokeDasharray="2 5" /></g>
    case 'column': return <g fill={c}><rect x="55" y="45" width="40" height="7" /><rect x="60" y="52" width="30" height="70" opacity=".8" /><rect x="52" y="122" width="46" height="8" />{[66, 75, 84].map(x => <rect key={x} x={x} y="56" width="1.5" height="62" fill="var(--cover-bg)" />)}</g>
    case 'flame': return <g fill={c}><path d="M75 40 C95 70 100 90 75 125 C50 90 55 70 75 40Z" opacity=".9" /><path d="M75 75 C85 90 85 100 75 118 C65 100 65 90 75 75Z" fill="var(--cover-bg)" opacity=".6" /></g>
    case 'shell': return <g {...s}>{[0, 1, 2, 3, 4, 5, 6].map(i => <line key={i} x1="75" y1="125" x2={40 + i * 11.6} y2="55" />)}<path d="M38 60 Q75 25 112 60" strokeWidth="2" /></g>
    case 'bird': return <g fill={c}><path d="M40 90 Q70 60 100 80 Q85 85 80 95 Q60 100 40 90Z" /><path d="M70 78 Q80 45 105 40 Q95 60 85 80Z" opacity=".7" /></g>
    case 'dots': return <g fill={c}>{Array.from({ length: 36 }, (_, i) => <circle key={i} cx={30 + (i % 6) * 18} cy={40 + Math.floor(i / 6) * 16} r={1 + (i / 36) * 4} />)}</g>
    case 'circle': return <g><circle cx="75" cy="80" r="36" fill="none" stroke={c} strokeWidth="2" /><circle cx="75" cy="80" r="20" fill={c} opacity=".75" /></g>
    default: return <g {...s}>{[0, 1, 2, 3, 4, 5].map(i => <line key={i} x1="25" y1={50 + i * 13} x2="125" y2={50 + i * 13} />)}</g>
  }
}

export function Cover({ book, size = 'md' }) {
  const [bg, fg] = book.palette
  return (
    <div className={`cover-art ${size}`} style={{ '--cover-bg': bg, '--cover-fg': fg }}>
      <svg viewBox="0 0 150 160" aria-hidden><Motif kind={book.motif} c={fg} /></svg>
      <div className="cover-text"><b>{book.title}</b><span>{book.author}</span></div>
    </div>
  )
}

const STATUS_KEY = 'orbit:library'
const loadStatus = () => { try { return JSON.parse(localStorage.getItem(STATUS_KEY)) || {} } catch { return {} } }
const STATUS = { want: ['Want to read', Bookmark], reading: ['Reading', BookOpen], read: ['Read', BookCheck] }

export function BookOfDay({ onOpen }) {
  const book = BOOKS[bookIndex()]
  return (
    <motion.button className="book-day" onClick={onOpen} whileHover={{ y: -2 }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <Cover book={book} size="sm" />
      <div className="grow">
        <span className="label-sm"><Sparkles size={11} />Today's book</span>
        <b>{book.title}</b>
        <span className="book-by">{book.author}, {yearLabel(book.year)}</span>
        <p>{book.why}</p>
      </div>
    </motion.button>
  )
}

// The wider library: Open Library's open catalogue, by subject or by search.
const SUBJECTS = [
  ['fiction', 'fantasy', 'Fantasy'], ['fiction', 'science_fiction', 'Science fiction'], ['fiction', 'mystery_and_detective_stories', 'Mystery'], ['fiction', 'romance', 'Romance'],
  ['fiction', 'historical_fiction', 'Historical fiction'], ['fiction', 'classic_literature', 'Classic literature'], ['fiction', 'short_stories', 'Short stories'],
  ['nonfiction', 'history', 'History'], ['nonfiction', 'philosophy', 'Philosophy'], ['nonfiction', 'psychology', 'Psychology'], ['nonfiction', 'biography', 'Biography'],
  ['nonfiction', 'science', 'Science'], ['nonfiction', 'art', 'Art'], ['nonfiction', 'travel', 'Travel'], ['nonfiction', 'nature', 'Nature'], ['nonfiction', 'business', 'Business'],
  ['selfhelp', 'self-help', 'Self-help'], ['selfhelp', 'happiness', 'Happiness'], ['selfhelp', 'success', 'Success'], ['selfhelp', 'mindfulness', 'Mindfulness'], ['selfhelp', 'motivation', 'Motivation'],
  ['poetry', 'poetry', 'Poetry'], ['poetry', 'love_poetry', 'Love poetry'],
]
const OL = 'https://openlibrary.org'
const cover = (id, s = 'M') => id ? `https://covers.openlibrary.org/b/id/${id}-${s}.jpg` : null
const fromSubject = w => ({ key: w.key, title: w.title, author: w.authors?.[0]?.name || 'Unknown', year: w.first_publish_year, cover: w.cover_id })
const fromSearch = d => ({ key: d.key, title: d.title, author: d.author_name?.[0] || 'Unknown', year: d.first_publish_year, cover: d.cover_i })

function useWide(subject, q) {
  const [items, setItems] = useState([]), [busy, setBusy] = useState(false), [more, setMore] = useState(true), [err, setErr] = useState('')
  const page = useRef(0)
  const load = async (reset) => {
    if (reset) { page.current = 0; setItems([]); setMore(true) }
    setBusy(true); setErr('')
    try {
      const off = page.current * 24
      const url = q ? `${OL}/search.json?q=${encodeURIComponent(q)}&limit=24&offset=${off}&fields=key,title,author_name,cover_i,first_publish_year`
        : `${OL}/subjects/${subject}.json?limit=24&offset=${off}`
      const d = await (await fetch(url)).json()
      const got = (q ? d.docs.map(fromSearch) : d.works.map(fromSubject)).filter(b => b.cover)
      setItems(x => [...(reset ? [] : x), ...got.filter(g => !x.some(y => y.key === g.key))]); page.current += 1
      setMore((q ? d.docs : d.works).length === 24)
    } catch { setErr('The wider library is out of reach right now. The hand-picked shelves are still here.') } finally { setBusy(false) }
  }
  useEffect(() => { const t = setTimeout(() => load(true), q ? 450 : 0); return () => clearTimeout(t) }, [subject, q])
  return { items, busy, more, err, loadMore: () => load(false) }
}

function WideSheet({ book, status, mark }) {
  const [desc, setDesc] = useState('')
  useEffect(() => {
    fetch(`${OL}${book.key}.json`).then(r => r.json()).then(w => {
      const d = typeof w.description === 'string' ? w.description : w.description?.value || ''
      const t = d.split(/\n\n|\(\[source|----------/)[0]; const cut = t.length > 700 ? t.slice(0, t.lastIndexOf('.', 700) + 1) || t.slice(0, 700) : t; setDesc(cut)
    }).catch(() => {})
  }, [book.key])
  return (
    <>
      <img className="wide-cover lg" src={cover(book.cover, 'L')} alt={`Cover of ${book.title}`} />
      <div className="lib-sheet-text">
        <span className="label-sm">{book.subject || 'From the wider library'}</span>
        <h2>{book.title}</h2>
        <p className="book-by">{book.author}{book.year ? `, ${book.year}` : ''}</p>
        <p className="lib-blurb">{desc || <span className="muted">Turning to the first page...</span>}</p>
        <div className="lib-status">
          {Object.entries(STATUS).map(([k, [l, I]]) => <button key={k} className={status[book.title] === k ? 'on' : ''} onClick={() => mark(book, k)}><I size={13} />{l}</button>)}
        </div>
        <a className="link small lib-find" href={`${OL}${book.key}`} target="_blank" rel="noreferrer">Read more on Open Library<ExternalLink size={12} /></a>
      </div>
    </>
  )
}

function Tilt({ children }) {
  const ref = useRef(null)
  const move = e => { const r = ref.current.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.transform = `perspective(900px) rotateY(${x * 18}deg) rotateX(${-y * 14}deg) translateY(-4px)`; ref.current.style.setProperty('--gx', `${(x + 0.5) * 100}%`) }
  return <div ref={ref} className="tilt" onMouseMove={move} onMouseLeave={() => { ref.current.style.transform = '' }}>{children}</div>
}

export function Library() {
  const [kind, setKind] = useState('all'), [shelf, setShelf] = useState('all'), [q, setQ] = useState(''), [open, setOpen] = useState(null)
  const [subject, setSubject] = useState('fantasy'), [shuffling, setShuffling] = useState(false)
  const [status, setStatus] = useState(loadStatus)
  const today = BOOKS[bookIndex()]
  const wide = useWide(subject, q.trim().length > 2 ? q.trim() : '')
  const subjects = SUBJECTS.filter(x => kind === 'all' || kind === 'mine' || x[0] === kind)
  useEffect(() => { if (kind !== 'all' && kind !== 'mine' && !subjects.some(x => x[1] === subject)) setSubject(subjects[0][1]) }, [kind])
  const pick = () => {
    setShuffling(true)
    setTimeout(() => { const pool = list.length ? list : BOOKS; setShuffling(false); setOpen(pool[Math.floor(Math.random() * pool.length)]) }, 900)
  }
  const list = useMemo(() => BOOKS.filter(b => (kind === 'all' || (kind === 'mine' ? status[b.title] : kindOf(b.shelf) === kind)) && (shelf === 'all' || b.shelf === shelf)
    && (!q || `${b.title} ${b.author} ${b.blurb}`.toLowerCase().includes(q.toLowerCase()))), [kind, shelf, q, status])
  const mark = (b, s) => {
    const next = { ...status }; if (next[b.title] === s) delete next[b.title]; else next[b.title] = s
    setStatus(next); localStorage.setItem(STATUS_KEY, JSON.stringify(next))
    if (next[b.title]) notify(`${STATUS[s][0]}: ${b.title}`, 'success', 'Placed on your shelf.')
  }
  const lines = open ? QUOTES.filter(x => x[2] === open.title) : []
  return (
    <div className="library">
      <motion.section className="lib-feature" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ '--cover-bg': today.palette[0], '--cover-fg': today.palette[1] }}>
        <div className="lib-feature-cover" onClick={() => setOpen(today)}><Cover book={today} size="lg" /></div>
        <div className="lib-feature-text">
          <span className="label-sm"><Sparkles size={11} />Discovered for you today</span>
          <h2>{today.title}</h2>
          <p className="book-by">{today.author}, {yearLabel(today.year)}</p>
          <p className="lib-blurb">{today.blurb}</p>
          <p className="lib-why">{today.why}</p>
          <button className="btn primary sm" onClick={() => setOpen(today)}><BookOpen size={14} />Open the book</button>
        </div>
      </motion.section>

      <div className="lib-bar">
        <div className="lib-kinds">
          {[['all', 'All books'], ...Object.entries(KINDS).map(([k, [l]]) => [k, l]), ['mine', 'My shelf']].map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setShelf('all') }}>{l}</button>)}
        </div>
        <button className="btn primary sm lib-pick" onClick={pick} disabled={shuffling}><Shuffle size={14} className={shuffling ? 'spin' : ''} />{shuffling ? 'Shuffling the shelves' : 'Pick a book for me'}</button>
        {kind !== 'all' && kind !== 'mine' && KINDS[kind][1].length > 1 && <div className="lib-shelves">
          {[['all', 'Every shelf'], ...KINDS[kind][1].map(k => [k, SHELVES[k]])].map(([k, l]) => <button key={k} className={shelf === k ? 'on' : ''} onClick={() => setShelf(k)}>{l}</button>)}
        </div>}
        <label className="lib-search"><Search size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by title, author or mood" />{q && <X size={13} onClick={() => setQ('')} />}</label>
      </div>

      <h3 className="lib-h"><Sparkles size={15} />Hand-picked<span>{list.length} {list.length === 1 ? 'book' : 'books'}</span></h3>
      {list.length ? (
        <motion.div layout className={`lib-grid ${shuffling ? 'shuffling' : ''}`}>
          {list.map((b, i) => (
            <motion.button layout key={b.title} className="lib-book" onClick={() => setOpen(b)} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.025, 0.4) }}>
              <Tilt><Cover book={b} /></Tilt>
              {status[b.title] && <span className="lib-tag">{STATUS[status[b.title]][0]}</span>}
              <b>{b.title}</b><span>{b.author}</span>
            </motion.button>
          ))}
        </motion.div>
      ) : <p className="lib-empty"><LibraryIcon size={18} />{shelf === 'mine' ? 'Your shelf is waiting for its first book.' : 'No book answers to that yet. Try another word.'}</p>}

      {kind !== 'mine' && <section className="wide">
        <h3 className="lib-h"><Globe size={15} />{q.trim().length > 2 ? `Searching every library for "${q.trim()}"` : 'The wider library'}<span>from Open Library, millions of titles</span></h3>
        {q.trim().length <= 2 && <div className="lib-shelves wide-subjects">
          {subjects.map(([, k, l]) => <button key={k} className={subject === k ? 'on' : ''} onClick={() => setSubject(k)}>{l}</button>)}
        </div>}
        {wide.err ? <p className="lib-empty">{wide.err}</p> : (
          <div className="lib-grid wide-grid">
            {wide.items.map((b, i) => (
              <motion.button key={b.key} className="lib-book" onClick={() => setOpen({ ...b, wide: true, subject: SUBJECTS.find(x => x[1] === subject)?.[2] })}
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: (i % 24) * 0.02 }}>
                <Tilt><img className="wide-cover" src={cover(b.cover)} alt="" loading="lazy" /></Tilt>
                {status[b.title] && <span className="lib-tag">{STATUS[status[b.title]][0]}</span>}
                <b>{b.title}</b><span>{b.author}</span>
              </motion.button>
            ))}
            {wide.busy && Array.from({ length: 6 }, (_, i) => <div key={`s${i}`} className="lib-book ghost"><div className="wide-cover skeleton" /></div>)}
          </div>
        )}
        {!wide.err && wide.more && !wide.busy && wide.items.length > 0 && <button className="btn ghost lib-more" onClick={wide.loadMore}>Wander further down the shelves</button>}
        {!wide.busy && !wide.err && !wide.items.length && <p className="lib-empty">Nothing on this shelf yet. Try another word.</p>}
      </section>}

      <AnimatePresence>{open && (
        <motion.div className="lib-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
          <motion.div className="lib-sheet" initial={{ y: 30, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, opacity: 0 }} onClick={e => e.stopPropagation()}>
            <button className="icon xs lib-close" aria-label="Close" onClick={() => setOpen(null)}><X size={15} /></button>
            {open.wide ? <WideSheet book={open} status={status} mark={mark} /> : <>
            <Cover book={open} size="lg" />
            <div className="lib-sheet-text">
              <span className="label-sm">{SHELVES[open.shelf]}</span>
              <h2>{open.title}</h2>
              <p className="book-by">{open.author}, {yearLabel(open.year)}</p>
              <p className="lib-blurb">{open.blurb}</p>
              <p className="lib-why">{open.why}</p>
              {lines.map(l => <blockquote key={l[0]}>“{l[0]}”</blockquote>)}
              <div className="lib-status">
                {Object.entries(STATUS).map(([k, [l, I]]) => <button key={k} className={status[open.title] === k ? 'on' : ''} onClick={() => mark(open, k)}><I size={13} />{l}</button>)}
              </div>
              <a className="link small lib-find" href={`https://openlibrary.org/search?q=${encodeURIComponent(`${open.title} ${open.author}`)}`} target="_blank" rel="noreferrer">Find it on Open Library<ExternalLink size={12} /></a>
            </div></>}
          </motion.div>
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}
