import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { BookMarked, ListChecks, Sprout, UserRound, Mail, LockKeyhole, Eye, EyeOff, AlertCircle, CheckCircle2, Loader2, ArrowRight, Menu, Inbox as InboxIcon, FolderOpen } from 'lucide-react'
import { Toaster, notify, ask as askToast, askText } from './toast'
import { Sun, CalendarDays, CalendarRange, Inbox, BarChart3, Plus, LogOut, List, Columns3, Search, Command, Trash2, FolderKanban, Upload, X, Shield, StickyNote, Repeat, Quote, Briefcase, BookOpen, Moon, SunMoon, Palette as PaletteIcon, Check, Users, Eye as EyeIcon, Timer, Library as LibraryIcon, Table2, Paperclip, ChevronDown, ChevronRight, Filter, Contact } from 'lucide-react'
import { api, today, addDays, iso, local } from './lib'
import { useWorkspace, useCalendars } from './store'
import { Notes, Habits, HabitStrip, useHabits, QuoteCard, Daily } from './spaces'
import { Plans } from './plans'
import { CalendarView } from './calendar'
import { Journal } from './journal'
import { People, ShareButton } from './people'
import { Pomodoro, ArtBackdrop, TodayHero } from './pomodoro'
import { Leads, useLeads } from './leads'
import { Library, BookOfDay } from './library'
import { QUOTES, quoteIndex } from './quotes'
import { ExportMenu } from './ExportMenu'
import { Sheets } from './sheets'
import { ProjectFiles } from './files'
import { QuickAdd, TaskList, Board, Drawer, Palette, Ring, PRIO_RANK } from './components'

export const COLORS = ['#163d7a', '#9a3149', '#c9a24a', '#4a6fb5', '#3a7a48', '#6b4f9e', '#2c5aa0', '#7a5b3a']
const pct = ts => (ts.length ? Math.round((ts.filter(t => t.status === 'done').length / ts.length) * 100) : 0)
const sortTasks = ts => [...ts].sort((a, b) =>
  ({ doing: 0, todo: 1, done: 2 })[a.status] - ({ doing: 0, todo: 1, done: 2 })[b.status] ||
  (a.due || '9999').localeCompare(b.due || '9999') || (a.time || '99').localeCompare(b.time || '99') || PRIO_RANK[a.priority] - PRIO_RANK[b.priority])

export default function App() {
  const [user, setUser] = useState(undefined)
  useEffect(() => { api('auth?action=me').then(r => setUser(r.user)).catch(() => setUser(null)) }, [])
  if (user === undefined) return <Loader />
  return <>{user ? <Workspace user={user} onLogout={() => { setUser(null); notify('You are logged out', 'info', 'See you soon.') }} /> : <Auth onAuth={setUser} />}<Toaster /></>
}

function Auth({ onAuth }) {
  const [mode, setMode] = useState('login'), [f, setF] = useState({ name: '', email: '', password: '' })
  const [msg, setMsg] = useState(null), [busy, setBusy] = useState(false), [show, setShow] = useState(false)
  useEffect(() => { document.title = mode === 'login' ? 'Log in | Orbit' : 'Create your notebook | Orbit' }, [mode])
  const submit = async e => {
    e.preventDefault(); setMsg(null)
    if (mode === 'signup' && f.password.length < 8) return setMsg({ type: 'error', text: 'Please use a password of at least 8 characters.' })
    setBusy(true)
    try {
      const { user } = await api(`auth?action=${mode}`, { method: 'POST', body: f })
      setMsg({ type: 'success', text: mode === 'signup' ? 'Your notebook is ready. Opening it now.' : `Welcome back, ${user.name.split(' ')[0]}.` })
      setTimeout(() => onAuth(user), 650)
    } catch (x) {
      setMsg({ type: 'error', text: x.status === 401 ? 'That email or password does not match our records.' : x.message })
      setBusy(false)
    }
  }
  const set = k => e => setF({ ...f, [k]: e.target.value })
  return (
    <div className="auth">
      <section className="cover">
        <div className="brand"><BookMarked size={20} />Orbit</div>
        <div>
          <h2>A quiet place for<br />everything you are building.</h2>
          <p>Your projects, plans, habits and thoughts, kept together like a well loved notebook.</p>
          <div className="gilt" />
          <ul>
            <li><ListChecks size={17} />Tasks and projects that stay in order</li>
            <li><Briefcase size={17} />Business plans written chapter by chapter</li>
            <li><BookOpen size={17} />A daily journal with gentle prompts</li>
            <li><Sprout size={17} />Habits that grow a little every day</li>
          </ul>
        </div>
        <small>Little by little, one travels far.</small>
      </section>
      <section className="page">
        <motion.div className="auth-card" key={mode} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
          <h1>{mode === 'login' ? 'Welcome back' : 'Begin your notebook'}</h1>
          <p className="sub">{mode === 'login' ? 'Pick up right where you left off.' : 'It takes less than a minute, and it is yours to keep.'}</p>
          <form onSubmit={submit} noValidate>
            {mode === 'signup' && (
              <div className="field"><label htmlFor="name">Your name</label>
                <div className="input"><UserRound size={18} /><input id="name" autoComplete="name" value={f.name} onChange={set('name')} placeholder="How should we greet you?" /></div>
              </div>
            )}
            <div className="field"><label htmlFor="email">{mode === 'login' ? 'Email or username' : 'Email'}</label>
              <div className="input">{mode === 'login' ? <UserRound size={18} /> : <Mail size={18} />}<input id="email" type={mode === 'login' ? 'text' : 'email'} autoComplete="username" autoCapitalize="none" spellCheck={false} required value={f.email} onChange={set('email')} placeholder={mode === 'login' ? 'Your email or username' : 'you@example.com'} /></div>
            </div>
            <div className="field"><label htmlFor="pw">Password</label>
              <div className="input"><LockKeyhole size={18} />
                <input id="pw" type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required value={f.password} onChange={set('password')} placeholder={mode === 'login' ? 'Your password' : 'Choose a password'} />
                <button type="button" className="reveal" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(s => !s)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>
              {mode === 'signup' && <span className="hint">At least 8 characters.</span>}
            </div>
            <AnimatePresence>
              {msg && (
                <motion.div className={`form-msg ${msg.type}`} role={msg.type === 'error' ? 'alert' : 'status'} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                  {msg.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}{msg.text}
                </motion.div>
              )}
            </AnimatePresence>
            <button className="btn primary" style={{ width: '100%' }} disabled={busy}>
              {mode === 'login' ? 'Open my notebook' : 'Create my notebook'}{busy ? <Loader2 size={17} className="spin" /> : <ArrowRight size={17} />}
            </button>
          </form>
          <p className="switch">{mode === 'login' ? 'New to Orbit? ' : 'Already have a notebook? '}
            <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMsg(null) }}>{mode === 'login' ? 'Create an account' : 'Log in'}</button>
          </p>
        </motion.div>
      </section>
    </div>
  )
}
const EPIGRAPHS = {
  upcoming: 'The days ahead, laid out like stepping stones.',
  calendar: 'The whole month at a glance, with room to breathe.',
  all: 'Everything you have promised yourself, gathered in one place.',
  notes: 'Small thoughts, kept before they fly away.',
  habits: 'Tiny, faithful things, done again tomorrow.',
  business: 'Dreams, given a spine and a little arithmetic.',
  journal: 'A page for today. Nothing more is asked of you.',
  insights: 'A look back at the road, kindly.',
  people: 'The few you let into the margins of your notebook.',
  leads: 'Every enquiry, and what the team is saying about it.',
  library: 'Books that have kept people company for centuries.',
  admin: 'The keys to the house.',
  daily: 'A line to carry with you through the day.',
}
const LINES = ['Opening your notebook', 'Turning to today\'s page', 'Dusting the shelves', 'Mixing the paints', 'Finding your place']
function Loader() {
  const [i, setI] = useState(() => Math.floor(Math.random() * LINES.length))
  useEffect(() => { const t = setInterval(() => setI(v => (v + 1) % LINES.length), 1600); return () => clearInterval(t) }, [])
  return (
    <div className="splash" role="status" aria-label="Loading">
      <div className="loader-book" aria-hidden>
        <span className="lb-cover l" /><span className="lb-cover r" />
        <span className="lb-page p1" /><span className="lb-page p2" /><span className="lb-page p3" />
        <span className="lb-ribbon" />
      </div>
      <AnimatePresence mode="wait">
        <motion.p key={i} className="loader-line" initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }} transition={{ duration: 0.5 }}>{LINES[i]}</motion.p>
      </AnimatePresence>
    </div>
  )
}

function Workspace({ user, onLogout }) {
  const ws = useWorkspace(user)
  const habits = useHabits()
  const { projects, tasks } = ws
  const [view, setView] = useState({ type: 'today' })
  const cal = useCalendars(view.type === 'calendar')
  const leads = useLeads(!!user.leads, view.type === 'leads')
  const [layout, setLayout] = useState(() => localStorage.getItem('orbit:layout') || 'list')
  const [openId, setOpenId] = useState(null)
  const [palette, setPalette] = useState(false)
  const [q, setQ] = useState('')
  const [hideDone, setHideDone] = useState(true)
  const [menu, setMenu] = useState(false)
  const [filter, setFilter] = useState({ status: 'any', priority: 'any' })
  const [collapsed, setCollapsed] = useState(() => { try { return JSON.parse(localStorage.getItem('orbit:collapsed')) || {} } catch { return {} } })
  useEffect(() => localStorage.setItem('orbit:collapsed', JSON.stringify(collapsed)), [collapsed])
  const toggle = k => setCollapsed(c => ({ ...c, [k]: !c[k] }))
  const section = (k, label, extra) => (
    <div className="label row between section-head">
      <button className="section-toggle" onClick={() => toggle(k)} aria-expanded={!collapsed[k]}>
        {collapsed[k] ? <ChevronRight size={12} /> : <ChevronDown size={12} />}{label}
      </button>{extra}
    </div>
  )
  const addRef = useRef(), searchRef = useRef()
  const byId = useMemo(() => Object.fromEntries([...projects, ...ws.shared.projects].map(p => [p.id, p])), [projects, ws.shared.projects])

  useEffect(() => localStorage.setItem('orbit:layout', layout), [layout])
  useEffect(() => { setMenu(false); window.scrollTo({ top: 0 }); document.querySelector('.main')?.scrollTo({ top: 0 }) }, [view])
  useEffect(() => {
    const k = e => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setPalette(p => !p); return }
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return
      if (e.key === 'n') { e.preventDefault(); addRef.current?.focus() }
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus() }
      if (e.key === 'b') setLayout(l => (l === 'list' ? 'board' : 'list'))
      if (e.key === 't') setView({ type: 'today' })
      if (e.key === 'u') setView({ type: 'upcoming' })
      if (e.key === 'c' && !e.metaKey && !e.ctrlKey && !e.altKey) setView({ type: 'calendar' })
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])

  const t0 = today()
  const open = tasks.filter(t => t.status !== 'done')
  const counts = {
    today: open.filter(t => t.due && t.due <= t0).length,
    upcoming: open.filter(t => t.due && t.due > t0 && t.due <= addDays(7)).length,
    all: open.length,
  }

  const project = view.type === 'project' && byId[view.id]
  let visible = tasks
  if (view.type === 'today') visible = tasks.filter(t => (t.due && t.due <= t0 && t.status !== 'done') ||
    (t.status === 'doing') || (t.completedAt && iso(t.completedAt) === t0))
  if (view.type === 'upcoming') visible = open.filter(t => t.due && t.due > t0)
  if (project) visible = (project.shared ? ws.shared.tasks : tasks).filter(t => t.projectId === project.id)
  if (q) visible = visible.filter(t => `${t.title} ${t.tags?.join(' ')} ${t.notes}`.toLowerCase().includes(q.toLowerCase()))
  if (filter.status !== 'any') visible = visible.filter(t => t.status === filter.status)
  if (filter.priority !== 'any') visible = visible.filter(t => t.priority === filter.priority)
  const doneCount = visible.filter(t => t.status === 'done').length
  if (hideDone && filter.status === 'any' && view.type !== 'today' && layout === 'list') visible = visible.filter(t => t.status !== 'done')
  visible = sortTasks(visible)

  const newProject = async () => {
    const name = await askText('Name your new project', { placeholder: 'For example, Website relaunch' }); if (!name) return
    try {
      const p = await ws.addProject({ name: name.trim(), color: COLORS[projects.length % COLORS.length] })
      notify('Project created', 'success', p.name); setView({ type: 'project', id: p.id })
    } catch (e) { notify('Could not create the project', 'error', e.message) }
  }
  const logout = async () => { await api('auth?action=logout', { method: 'POST' }); onLogout() }

  const viewOnly = () => notify('This project is view only', 'info', `${project.ownerName} shared it with you. Only they can change it.`)
  const rowProps = project?.shared
    ? { projectsById: byId, onUpdate: viewOnly, onDelete: viewOnly, onOpen: viewOnly, showProject: false }
    : { projectsById: byId, onUpdate: ws.updateTask, onDelete: ws.deleteTask, onOpen: setOpenId, showProject: !project }
  const paletteItems = [
    { key: 'v-today', label: 'Today', hint: 'T', icon: <Sun size={14} />, run: () => setView({ type: 'today' }) },
    { key: 'v-up', label: 'Upcoming', hint: 'U', icon: <CalendarDays size={14} />, run: () => setView({ type: 'upcoming' }) },
    { key: 'v-cal', label: 'Calendar', hint: 'C', icon: <CalendarRange size={14} />, run: () => setView({ type: 'calendar' }) },
    { key: 'v-all', label: 'All tasks', icon: <Inbox size={14} />, run: () => setView({ type: 'all' }) },
    ...(user.leads ? [{ key: 'v-leads', label: 'Leads', icon: <Contact size={14} />, run: () => setView({ type: 'leads' }) }] : []),
    { key: 'v-pomo', label: 'Pomodoro', icon: <Timer size={14} />, run: () => setView({ type: 'pomodoro' }) },
    { key: 'v-notes', label: 'Notes', icon: <StickyNote size={14} />, run: () => setView({ type: 'notes' }) },
    { key: 'v-hab', label: 'Habits', icon: <Repeat size={14} />, run: () => setView({ type: 'habits' }) },
    { key: 'v-biz', label: 'Business plans', icon: <Briefcase size={14} />, run: () => setView({ type: 'business' }) },
    { key: 'v-journal', label: 'Journal', icon: <BookOpen size={14} />, run: () => setView({ type: 'journal' }) },
    { key: 'v-daily', label: 'Daily quote and affirmations', icon: <Quote size={14} />, run: () => setView({ type: 'daily' }) },
    { key: 'v-lib', label: 'Library', icon: <LibraryIcon size={14} />, run: () => setView({ type: 'library' }) },
    { key: 'v-people', label: 'People and sharing', icon: <Users size={14} />, run: () => setView({ type: 'people' }) },
    { key: 'v-ins', label: 'Insights', icon: <BarChart3 size={14} />, run: () => setView({ type: 'insights' }) },
    { key: 'a-new', label: 'New task', hint: 'N', icon: <Plus size={14} />, run: () => setTimeout(() => addRef.current?.focus(), 50) },
    { key: 'a-proj', label: 'New project', icon: <FolderKanban size={14} />, run: newProject },
    { key: 'a-lay', label: `Switch to ${layout === 'list' ? 'board' : 'list'}`, hint: 'B', icon: <Columns3 size={14} />, run: () => setLayout(layout === 'list' ? 'board' : 'list') },
    ...projects.map(p => ({ key: p.id, label: p.name, search: p.note, hint: 'Project', icon: <span className="swatch" style={{ background: p.color }} />, run: () => setView({ type: 'project', id: p.id }) })),
    ...ws.shared.projects.map(p => ({ key: p.id, label: p.name, search: p.note, hint: `Shared by ${p.ownerName}`, icon: <span className="swatch" style={{ background: p.color }} />, run: () => setView({ type: 'project', id: p.id }) })),
    ...tasks.map(t => ({ key: t.id, label: t.title, search: `${t.tags?.join(' ') || ''} ${t.notes || ''}`, hint: `${byId[t.projectId]?.name || ''}${t.status === 'done' ? ' · done' : ''}`, icon: <span className={`flag ${t.priority}`} />, run: () => setOpenId(t.id) })),
    ...ws.shared.tasks.map(t => ({ key: t.id, label: t.title, search: `${t.tags?.join(' ') || ''} ${t.notes || ''}`, hint: `${byId[t.projectId]?.name || 'Shared'} · shared`, icon: <span className={`flag ${t.priority}`} />, run: () => setView({ type: 'project', id: t.projectId }) })),
  ]

  const nav = (type, label, Icon, count) => (
    <button className={`nav ${view.type === type ? 'on' : ''}`} onClick={() => setView({ type })}>
      <Icon size={15} /><span className="grow">{label}</span>{count > 0 && <span className="count">{count}</span>}
    </button>
  )
  const hour = new Date().getHours()
  const pageName = project ? project.name : { today: 'Today', upcoming: 'Upcoming', calendar: 'Calendar', all: 'All tasks', insights: 'Insights', admin: 'Admin', notes: 'Notes',
    habits: 'Habits', business: 'Business plans', journal: 'Journal', daily: 'Daily quote', people: 'People', pomodoro: 'Pomodoro', library: 'Library', leads: 'Leads' }[view.type]
  useEffect(() => { document.title = `${pageName || 'Orbit'} | Orbit` }, [pageName])
  const title = project ? project.name : { today: `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${user.name.split(' ')[0]}`,
    upcoming: 'Upcoming', calendar: 'Calendar', all: 'All tasks', insights: 'Insights', admin: 'Admin', people: 'People and sharing', pomodoro: '', leads: 'Leads', library: 'Library', notes: 'Notes', habits: 'Habits', business: 'Business plans', journal: 'Journal', daily: 'Daily' }[view.type]

  return (
    <div className="app">
      <ArtBackdrop />
      <header className="topbar">
        <button className="icon" aria-label="Open menu" onClick={() => setMenu(true)}><Menu size={19} /></button>
        <div className="brand"><BookMarked size={18} />Orbit</div>
        <button className="icon" aria-label="Search" onClick={() => setPalette(true)}><Search size={17} /></button>
      </header>
      <AnimatePresence>{menu && <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMenu(false)} />}</AnimatePresence>
      <aside className={`side ${menu ? 'open' : ''}`} aria-label="Main navigation">
        <div className="row between"><div className="brand"><BookMarked size={20} />Orbit</div>
          <button className="icon close-menu" aria-label="Close menu" onClick={() => setMenu(false)}><X size={17} /></button></div>
        <button className="search-btn" onClick={() => setPalette(true)}><Search size={13} />Search<span className="kbd"><Command size={10} />K</span></button>
        {section('plan', 'Plan')}
        {!collapsed.plan && <>
        {nav('today', 'Today', Sun, counts.today)}
        {nav('upcoming', 'Upcoming', CalendarDays, counts.upcoming)}
        {nav('calendar', 'Calendar', CalendarRange)}
        {nav('all', 'All tasks', Inbox, counts.all)}
        {user.leads && nav('leads', 'Leads', Contact, leads.unread)}
        </>}
        {section('projects', 'Projects', <button className="icon xs" onClick={newProject} title="New project"><Plus size={13} /></button>)}
        {!collapsed.projects && <div className="projects">
          {projects.map(p => {
            const pt = tasks.filter(t => t.projectId === p.id)
            return (
              <button key={p.id} className={`nav ${view.id === p.id ? 'on' : ''}`} onClick={() => setView({ type: 'project', id: p.id })}>
                <Ring value={pct(pt)} color={p.color} size={16} stroke={2.5} />
                <span className="grow ellipsis">{p.name}</span>
                <span className="count">{pt.filter(t => t.status !== 'done').length || ''}</span>
              </button>
            )
          })}
        </div>}
        {ws.shared.projects.length > 0 && section('shared', 'Shared with me')}
        {ws.shared.projects.length > 0 && !collapsed.shared && <div className="projects">
          {ws.shared.projects.map(p => {
            const pt = ws.shared.tasks.filter(t => t.projectId === p.id)
            return (
              <button key={p.id} className={`nav ${view.id === p.id ? 'on' : ''}`} onClick={() => setView({ type: 'project', id: p.id })} title={`Shared by ${p.ownerName}`}>
                <Ring value={pct(pt)} color={p.color} size={16} stroke={2.5} />
                <span className="grow ellipsis">{p.name}</span>
                <EyeIcon size={12} className="muted" />
              </button>
            )
          })}
        </div>}
        {section('spaces', 'Spaces')}
        {!collapsed.spaces && <>
        {nav('notes', 'Notes', StickyNote)}
        {nav('habits', 'Habits', Repeat)}
        {nav('business', 'Business plans', Briefcase)}
        {nav('journal', 'Journal', BookOpen)}
        {nav('daily', 'Daily', Quote)}
        {nav('library', 'Library', LibraryIcon)}
        </>}
        {section('review', 'Review')}
        {!collapsed.review && <>
        {nav('insights', 'Insights', BarChart3)}
        {nav('people', 'People', Users)}
        {user.role === 'superadmin' && nav('admin', 'Admin', Shield)}
        </>}
        <div className="me row between">
          <a className="ellipsis grow" href={`mailto:${user.email}`} title="Email address">{user.username || user.email}</a>
          <ThemeToggle />
          <button className="icon xs" onClick={logout} title="Log out"><LogOut size={13} /></button>
        </div>
      </aside>

      <main className="main">
        <ImportBanner onImport={ws.importAll} />
        <AnimatePresence mode="wait">
          <motion.div key={view.type + (view.id || '')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            {view.type === 'today' && <TodayHero greeting={title} firstName={user.name.split(' ')[0]} quote={QUOTES[quoteIndex()]} onQuote={() => setView({ type: 'daily' })}>
              <div className="hero-tools"><ExportMenu view={view} tasks={tasks} projects={projects} byId={byId} /></div>
            </TodayHero>}
            {!['pomodoro', 'today'].includes(view.type) && <header className="head">
              <div className="row">
                {project && <Ring value={pct((project.shared ? ws.shared.tasks : tasks).filter(t => t.projectId === project.id))} color={project.color} size={44} />}
                <div>
                  {view.type === 'today' && <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>}
{project?.shared ? <><h1>{project.name}</h1><p className="shared-by"><EyeIcon size={13} />Shared by {project.ownerName}. You can read along; only they can make changes.</p></> : project ? <input className="h1" defaultValue={project.name} key={project.id} onBlur={e => e.target.value.trim() && ws.updateProject(project.id, { name: e.target.value.trim() })} /> : title && <><h1>{title}</h1>{EPIGRAPHS[view.type] && <p className="epigraph">{EPIGRAPHS[view.type]}</p>}</>}
                  {project && !project.shared && <input className="note" defaultValue={project.note} key={`n${project.id}`} placeholder="Add a description"
                    onBlur={e => ws.updateProject(project.id, { note: e.target.value })} />}
                </div>
              </div>
              <div className="row gap8 head-tools">
              {project && !project.shared && <ShareButton project={project} onSave={ids => ws.updateProject(project.id, { sharedWith: ids })} />}
              {project && !project.shared && (
                <div className="row gap4">
                  {COLORS.map(c => <button key={c} className={`cdot ${project.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => ws.updateProject(project.id, { color: c })} />)}
                  <button className="icon danger" title="Delete project" onClick={async () => (await askToast(`Delete "${project.name}"?`, { detail: 'All of its tasks go with it.' })) && (ws.deleteProject(project.id).then(() => notify('Project deleted', 'success', project.name)).catch(e => notify('Could not delete the project', 'error', e.message)), setView({ type: 'today' }))}><Trash2 size={15} /></button>
                </div>
              )}
              {view.type === 'calendar' && cal.sharedWith && <ShareButton project={{ name: 'My calendar', sharedWith: cal.sharedWith }} noun="calendar" onSave={cal.share}
                hint="They see every dated task: its title, time, status, priority and project name. Notes, tags and checklists stay private." />}
              <ExportMenu view={view} tasks={tasks} projects={projects} byId={byId} leads={leads} />
              </div>
            </header>}

            {view.type === 'calendar' ? (ws.loading ? <Skeleton /> : <CalendarView tasks={tasks} projects={projects} rowProps={rowProps} onAdd={ws.addTask} inputRef={addRef} shared={ws.shared} calendars={cal.calendars} />)
              : view.type === 'leads' ? <Leads store={leads} me={user} /> : view.type === 'admin' ? <Admin me={user} /> : view.type === 'people' ? <People onChange={ws.reload} /> : view.type === 'pomodoro' ? <Pomodoro tasks={tasks} /> : view.type === 'library' ? <Library /> : view.type === 'notes' ? <Notes /> : view.type === 'habits' ? <Habits habits={habits} />
              : view.type === 'business' ? <Plans /> : view.type === 'daily' ? <Daily /> : view.type === 'journal' ? <Journal /> : view.type === 'insights' ? <Insights tasks={tasks} projects={projects} open={id => setView({ type: 'project', id })} /> : (
              <>
                {view.type === 'today' && <>
                  <div className="today-row"><TodayStrip tasks={tasks} /><BookOfDay onOpen={() => setView({ type: 'library' })} /></div>
                  <HabitStrip habits={habits} />
                </>}
                {!project?.shared && <QuickAdd projects={projects} inputRef={addRef} onAdd={ws.addTask}
                  defaultProjectId={project?.id || projects[0]?.id} defaultDue={view.type === 'today' ? t0 : undefined} />}
                <div className="toolbar">
                  <div className="seg">
                    <button className={layout === 'list' ? 'on' : ''} onClick={() => setLayout('list')}><List size={13} />List</button>
                    <button className={layout === 'board' ? 'on' : ''} onClick={() => setLayout('board')}><Columns3 size={13} />Board</button>
                    {project && <button className={layout === 'sheets' ? 'on' : ''} onClick={() => setLayout('sheets')}><Table2 size={13} />Sheets</button>}
                    {project && <button className={layout === 'files' ? 'on' : ''} onClick={() => setLayout('files')}><Paperclip size={13} />Files</button>}
                  </div>
                  <div className="row gap8">
                    {layout === 'list' && view.type !== 'today' && doneCount > 0 &&
                      <button className="link small" onClick={() => setHideDone(h => !h)}>{hideDone ? `Show ${doneCount} done` : 'Hide done'}</button>}
                    <label className="filter-select"><Filter size={13} />
                      <select value={filter.status} onChange={e => setFilter(f => ({ ...f, status: e.target.value }))} aria-label="Filter by status">
                        <option value="any">Any status</option><option value="todo">To do</option><option value="doing">In progress</option><option value="done">Done</option>
                      </select>
                      <select value={filter.priority} onChange={e => setFilter(f => ({ ...f, priority: e.target.value }))} aria-label="Filter by priority">
                        <option value="any">Any priority</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
                      </select>
                    </label>
                    <label className="search"><Search size={13} /><input ref={searchRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Filter  /" />{q && <X size={13} onClick={() => setQ('')} />}</label>
                  </div>
                </div>
                {project && layout === 'sheets' ? <Sheets key={project.id} project={project} readOnly={!!project.shared} onSave={sheets => ws.updateProject(project.id, { sheets })} />
                  : project && layout === 'files' ? <ProjectFiles key={project.id} project={project} readOnly={!!project.shared} />
                  : ws.loading ? <Skeleton /> : layout === 'board'
                  ? <Board tasks={visible} projectsById={byId} onUpdate={rowProps.onUpdate} onOpen={rowProps.onOpen} />
                  : view.type === 'upcoming' ? <Grouped tasks={visible} rowProps={rowProps} />
                  : <TaskList tasks={visible} {...rowProps} />}
                {!(project && ['sheets', 'files'].includes(layout)) && !ws.loading && !visible.length && <Empty view={view.type} hasProjects={projects.length > 0} onNewProject={newProject} onAdd={() => addRef.current?.focus()} />}
              </>
            )}
          </motion.div>
        </AnimatePresence>
        {['today', 'upcoming', 'calendar', 'all', 'project'].includes(view.type) && <p className="hints muted small"><b>N</b> new task <b>/</b> filter <b>B</b> board <b>T</b> today <b>U</b> upcoming <b>C</b> calendar <b>Cmd K</b> jump</p>}
      </main>

      <AnimatePresence>
        {openId && <Drawer task={tasks.find(t => t.id === openId)} projects={projects} onUpdate={ws.updateTask} onDelete={ws.deleteTask} onClose={() => setOpenId(null)} />}
      </AnimatePresence>
      <Palette open={palette} onClose={() => setPalette(false)} items={paletteItems} />
    </div>
  )
}

function TodayStrip({ tasks }) {
  const t0 = today()
  const doneToday = tasks.filter(t => t.completedAt && iso(t.completedAt) === t0).length
  const overdue = tasks.filter(t => t.status !== 'done' && t.due && t.due < t0).length
  const dueToday = tasks.filter(t => t.status !== 'done' && t.due === t0).length
  const doing = tasks.filter(t => t.status === 'doing').length
  return (
    <div className="strip">
      {[[doneToday, 'Done today', 'good'], [dueToday, 'Due today', ''], [overdue, 'Overdue', overdue ? 'bad' : ''], [doing, 'In progress', '']].map(([n, l, c], i) => (
        <motion.div key={l} className={`stat ${c}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
          <b>{n}</b><span>{l}</span>
        </motion.div>
      ))}
    </div>
  )
}

function Grouped({ tasks, rowProps }) {
  const groups = {}
  tasks.forEach(t => { (groups[t.due] ||= []).push(t) })
  return Object.keys(groups).sort().map(d => (
    <section key={d}>
      <h2>{local(d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>
      <TaskList tasks={groups[d]} {...rowProps} />
    </section>
  ))
}

function Insights({ tasks, projects, open }) {
  const days = [...Array(14)].map((_, i) => addDays(i - 13))
  const done = days.map(d => tasks.filter(t => t.completedAt && iso(t.completedAt) === d).length)
  const max = Math.max(1, ...done)
  let streak = 0
  for (let i = done.length - 1; i >= 0; i--) { if (done[i]) streak++; else if (i !== done.length - 1) break }
  const week = done.slice(7).reduce((a, b) => a + b, 0), lastWeek = done.slice(0, 7).reduce((a, b) => a + b, 0)
  const open_ = tasks.filter(t => t.status !== 'done')
  return (
    <>
      <div className="strip">
        <div className="stat good"><b>{week}</b><span>Done this week</span></div>
        <div className="stat"><b>{week - lastWeek >= 0 ? '+' : ''}{week - lastWeek}</b><span>vs last week</span></div>
        <div className="stat"><b>{streak}</b><span>Day streak</span></div>
        <div className="stat bad"><b>{open_.filter(t => t.priority === 'high').length}</b><span>High priority open</span></div>
      </div>
      <h2>Completed, last 14 days</h2>
      <div className="chart">
        {days.map((d, i) => (
          <div key={d} className="barcol" title={`${d}: ${done[i]}`}>
            <span className="small muted">{done[i] || ''}</span>
            <motion.div className="barv" initial={{ height: 0 }} animate={{ height: `${(done[i] / max) * 100}%` }} transition={{ delay: i * 0.03 }} />
            <span className="small muted">{local(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
          </div>
        ))}
      </div>
      <h2>Projects</h2>
      <div className="grid">
        {projects.map((p, i) => {
          const pt = tasks.filter(t => t.projectId === p.id)
          return (
            <motion.button key={p.id} className="card" onClick={() => open(p.id)} whileHover={{ y: -3 }}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <div className="row between"><Ring value={pct(pt)} color={p.color} /><span className="big">{pct(pt)}%</span></div>
              <h3>{p.name}</h3>
              <p className="muted small">{pt.filter(t => t.status !== 'done').length} open, {pt.filter(t => t.status === 'doing').length} in progress</p>
            </motion.button>
          )
        })}
      </div>
    </>
  )
}

function ImportBanner({ onImport }) {
  const [data] = useState(() => { try { return JSON.parse(localStorage.getItem('orbit:v1')) } catch { return null } })
  const [hidden, setHidden] = useState(() => !!localStorage.getItem('orbit:imported'))
  if (!data?.projects?.length || hidden) return null
  const done = () => { localStorage.setItem('orbit:imported', '1'); setHidden(true) }
  return (
    <motion.div className="banner" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
      <Upload size={14} /><span className="grow">Found {data.projects.length} projects saved in this browser. Move them to your account?</span>
      <button className="btn primary sm" onClick={async () => { try { await onImport(data); done(); notify('Projects imported', 'success') } catch (e) { notify('Import failed', 'error', e.message) } }}>Import</button>
      <button className="icon xs" onClick={done}><X size={13} /></button>
    </motion.div>
  )
}

const Skeleton = () => <div className="list">{[...Array(5)].map((_, i) => <div key={i} className="skel" style={{ animationDelay: `${i * 0.08}s` }} />)}</div>

function Empty({ view, hasProjects, onNewProject, onAdd }) {
  if (!hasProjects) return (
    <EmptyState icon={FolderOpen} title="Start your first project" text="Projects hold your tasks together. Create one for each client, product or area of life."
      action={<button className="btn primary" onClick={onNewProject}><Plus size={15} />New project</button>} />
  )
  const copy = {
    today: ['A clear page', 'Nothing is due today. Add something small to begin, or simply enjoy the space.'],
    upcoming: ['Nothing scheduled yet', 'Give a task a date by writing words like "friday" or "next week" when you add it.'],
    all: ['Every task is done', 'There is nothing open anywhere. That deserves a moment.'],
    project: ['This project is empty', 'Add the first task above. Press N on a keyboard to jump straight there.'],
  }[view] || ['Nothing here yet', '']
  return <EmptyState icon={view === 'all' ? CheckCircle2 : InboxIcon} title={copy[0]} text={copy[1]}
    action={view !== 'all' && <button className="btn" onClick={onAdd}><Plus size={15} />Add a task</button>} />
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <motion.div className="empty-state" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <span className="seal"><Icon size={24} /></span><h3>{title}</h3>{text && <p>{text}</p>}{action}
    </motion.div>
  )
}

function Admin({ me }) {
  const [data, setData] = useState(null), [q, setQ] = useState(''), [err, setErr] = useState('')
  const load = () => api('admin').then(setData).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  const act = async (u, method, body, ask) => {
    if (ask && !(await askToast(ask))) return
    try {
      await api(`admin?id=${u.id}`, { method, body }); load()
      notify(method === 'DELETE' ? 'Account deleted' : 'Account updated', 'success', u.email)
    } catch (e) { notify('That did not work', 'error', e.message) }
  }
  if (err) return <p className="err">{err}</p>
  if (!data) return <Skeleton />
  const { stats } = data
  const when = d => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: '2-digit' }) : 'Never')
  const rows = data.users.filter(u => `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <div className="strip">
        <div className="stat"><b>{stats.users}</b><span>Accounts</span></div>
        <div className="stat good"><b>{stats.activeWeek}</b><span>Active this week</span></div>
        <div className="stat"><b>{stats.newWeek}</b><span>New this week</span></div>
        <div className="stat"><b>{stats.doneWeek}</b><span>Tasks done this week</span></div>
      </div>
      <div className="toolbar">
        <h2 style={{ margin: 0 }}>Accounts</h2>
        <label className="search"><Search size={13} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a person" /></label>
      </div>
      <div className="table">
        <div className="tr th"><span>Person</span><span>Role</span><span>Projects</span><span>Open / total</span><span>Joined</span><span>Last login</span><span /></div>
        {rows.map((u, i) => (
          <motion.div key={u.id} className={`tr ${u.disabled ? 'off' : ''}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}>
            <span className="ellipsis"><b>{u.name}</b><br /><a className="small" href={`mailto:${u.email}`}>{u.email}</a>{u.username && <span className="muted small"> @{u.username}</span>}</span>
            <span><span className={`badge ${u.role}`}>{u.role === 'superadmin' ? 'Superadmin' : 'User'}</span>{u.disabled && <span className="badge off">Disabled</span>}</span>
            <span>{u.projects}</span><span>{u.open} / {u.tasks}</span>
            <span className="muted small">{when(u.createdAt)}</span><span className="muted small">{when(u.lastLoginAt)}</span>
            <span className="row gap4 end">
              {u.id === me.id ? <span className="muted small">You</span> : <>
                <button className="link small" onClick={() => act(u, 'PATCH', { role: u.role === 'superadmin' ? 'user' : 'superadmin' }, `Change role for ${u.email}?`)}>{u.role === 'superadmin' ? 'Demote' : 'Make admin'}</button>
                <button className="link small" onClick={() => act(u, 'PATCH', { disabled: !u.disabled })}>{u.disabled ? 'Enable' : 'Disable'}</button>
                <button className="icon xs danger" title="Delete account" onClick={() => act(u, 'DELETE', null, `Delete ${u.email} and all their data? This cannot be undone.`)}><Trash2 size={12} /></button>
              </>}
            </span>
          </motion.div>
        ))}
      </div>
    </>
  )
}

const BINDINGS = [
  { id: 'deepsea', name: 'Deep Sea', color: '#0a1f44' },
  { id: 'rosewood', name: 'Rosewood', color: '#6e2638' },
  { id: 'meadow', name: 'Meadow', color: '#2e5a3a' },
  { id: 'indigo', name: 'Indigo Night', color: '#28336e' },
]

function ThemeToggle() {
  const [mode, setMode] = useState(() => localStorage.getItem('orbit:theme') || 'system')
  const [palette, setPalette] = useState(() => { const p = localStorage.getItem('orbit:palette'); return BINDINGS.some(b => b.id === p) ? p : 'deepsea' })
  const [open, setOpen] = useState(false)
  const ref = useRef()
  useEffect(() => {
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    }
    apply(); localStorage.setItem('orbit:theme', mode)
    const mq = matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [mode])
  useEffect(() => { document.documentElement.dataset.palette = palette; localStorage.setItem('orbit:palette', palette) }, [palette])
  useEffect(() => {
    const close = e => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close); return () => document.removeEventListener('mousedown', close)
  }, [])
  return (
    <div className="bindings" ref={ref}>
      <button className="icon xs" title="Appearance" aria-label="Appearance" onClick={() => setOpen(o => !o)}><PaletteIcon size={14} /></button>
      <AnimatePresence>
        {open && (
          <motion.div className="binding-menu" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.15 }}>
            <p className="label-sm">Binding</p>
            {BINDINGS.map(b => (
              <button key={b.id} className={`binding ${palette === b.id ? 'on' : ''}`} onClick={() => setPalette(b.id)}>
                <span className="book" style={{ background: b.color }} /><span className="grow">{b.name}</span>{palette === b.id && <Check size={14} />}
              </button>
            ))}
            <div className="seg">
              {[['light', Sun, 'Day'], ['dark', Moon, 'Night'], ['system', SunMoon, 'Auto']].map(([m, I, l]) => (
                <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}><I size={13} />{l}</button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
