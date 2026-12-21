import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Sun, CalendarDays, Inbox, BarChart3, Plus, LogOut, List, Columns3, Search, Command, Trash2, FolderKanban, Upload, X, Shield, StickyNote, Repeat, Quote, Briefcase, BookOpen, Moon, SunMoon } from 'lucide-react'
import { api, today, addDays, iso } from './lib'
import { useWorkspace } from './store'
import { Notes, Habits, HabitStrip, useHabits, QuoteCard, Daily } from './spaces'
import { Plans } from './plans'
import { Journal } from './journal'
import { ExportMenu } from './ExportMenu'
import { QuickAdd, TaskList, Board, Drawer, Palette, FocusTimer, Ring, PRIO_RANK } from './components'

const COLORS = ['#5b5bd6', '#0f9d77', '#e5484d', '#f5a524', '#0090ff', '#8e4ec6', '#d6409f', '#12a594']
const pct = ts => (ts.length ? Math.round((ts.filter(t => t.status === 'done').length / ts.length) * 100) : 0)
const sortTasks = ts => [...ts].sort((a, b) =>
  ({ doing: 0, todo: 1, done: 2 })[a.status] - ({ doing: 0, todo: 1, done: 2 })[b.status] ||
  (a.due || '9999').localeCompare(b.due || '9999') || PRIO_RANK[a.priority] - PRIO_RANK[b.priority])

export default function App() {
  const [user, setUser] = useState(undefined)
  useEffect(() => { api('auth?action=me').then(r => setUser(r.user)).catch(() => setUser(null)) }, [])
  if (user === undefined) return <div className="splash"><span className="dot big" /></div>
  return user ? <Workspace user={user} onLogout={() => setUser(null)} /> : <Auth onAuth={setUser} />
}

function Auth({ onAuth }) {
  const [mode, setMode] = useState('login'), [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('')
    try { onAuth((await api(`auth?action=${mode}`, { method: 'POST', body: f })).user) } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  return (
    <div className="auth">
      <motion.div className="auth-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="brand"><span className="dot" />Orbit</div>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your workspace'}</h1>
        <p className="muted">Every project, every task, one calm place.</p>
        <form onSubmit={submit}>
          <AnimatePresence>
            {mode === 'signup' && (
              <motion.input initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                placeholder="Your name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
            )}
          </AnimatePresence>
          <input type="email" placeholder="Email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required />
          <input type="password" placeholder="Password (8+ characters)" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} required minLength={8} />
          {err && <p className="err">{err}</p>}
          <button className="btn primary" disabled={busy}>{busy ? 'One moment' : mode === 'login' ? 'Log in' : 'Get started'}</button>
        </form>
        <button className="link" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setErr('') }}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
        </button>
      </motion.div>
    </div>
  )
}

function Workspace({ user, onLogout }) {
  const ws = useWorkspace(user)
  const habits = useHabits()
  const { projects, tasks } = ws
  const [view, setView] = useState({ type: 'today' })
  const [layout, setLayout] = useState(() => localStorage.getItem('orbit:layout') || 'list')
  const [openId, setOpenId] = useState(null)
  const [palette, setPalette] = useState(false)
  const [q, setQ] = useState('')
  const [hideDone, setHideDone] = useState(true)
  const addRef = useRef(), searchRef = useRef()
  const byId = useMemo(() => Object.fromEntries(projects.map(p => [p.id, p])), [projects])

  useEffect(() => localStorage.setItem('orbit:layout', layout), [layout])
  useEffect(() => {
    const k = e => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setPalette(p => !p); return }
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return
      if (e.key === 'n') { e.preventDefault(); addRef.current?.focus() }
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus() }
      if (e.key === 'b') setLayout(l => (l === 'list' ? 'board' : 'list'))
      if (e.key === 't') setView({ type: 'today' })
      if (e.key === 'u') setView({ type: 'upcoming' })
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
  if (project) visible = tasks.filter(t => t.projectId === project.id)
  if (q) visible = visible.filter(t => `${t.title} ${t.tags?.join(' ')} ${t.notes}`.toLowerCase().includes(q.toLowerCase()))
  const doneCount = visible.filter(t => t.status === 'done').length
  if (hideDone && view.type !== 'today' && layout === 'list') visible = visible.filter(t => t.status !== 'done')
  visible = sortTasks(visible)

  const newProject = async () => {
    const name = prompt('Project name'); if (!name?.trim()) return
    const p = await ws.addProject({ name: name.trim(), color: COLORS[projects.length % COLORS.length] })
    setView({ type: 'project', id: p.id })
  }
  const logout = async () => { await api('auth?action=logout', { method: 'POST' }); onLogout() }

  const rowProps = { projectsById: byId, onUpdate: ws.updateTask, onDelete: ws.deleteTask, onOpen: setOpenId, showProject: !project }
  const paletteItems = [
    { key: 'v-today', label: 'Today', hint: 'T', icon: <Sun size={14} />, run: () => setView({ type: 'today' }) },
    { key: 'v-up', label: 'Upcoming', hint: 'U', icon: <CalendarDays size={14} />, run: () => setView({ type: 'upcoming' }) },
    { key: 'v-all', label: 'All tasks', icon: <Inbox size={14} />, run: () => setView({ type: 'all' }) },
    { key: 'v-notes', label: 'Notes', icon: <StickyNote size={14} />, run: () => setView({ type: 'notes' }) },
    { key: 'v-hab', label: 'Habits', icon: <Repeat size={14} />, run: () => setView({ type: 'habits' }) },
    { key: 'v-biz', label: 'Business plans', icon: <Briefcase size={14} />, run: () => setView({ type: 'business' }) },
    { key: 'v-journal', label: 'Journal', icon: <BookOpen size={14} />, run: () => setView({ type: 'journal' }) },
    { key: 'v-daily', label: 'Daily quote and affirmations', icon: <Quote size={14} />, run: () => setView({ type: 'daily' }) },
    { key: 'v-ins', label: 'Insights', icon: <BarChart3 size={14} />, run: () => setView({ type: 'insights' }) },
    { key: 'a-new', label: 'New task', hint: 'N', icon: <Plus size={14} />, run: () => setTimeout(() => addRef.current?.focus(), 50) },
    { key: 'a-proj', label: 'New project', icon: <FolderKanban size={14} />, run: newProject },
    { key: 'a-lay', label: `Switch to ${layout === 'list' ? 'board' : 'list'}`, hint: 'B', icon: <Columns3 size={14} />, run: () => setLayout(layout === 'list' ? 'board' : 'list') },
    ...projects.map(p => ({ key: p.id, label: p.name, hint: 'Project', icon: <span className="swatch" style={{ background: p.color }} />, run: () => setView({ type: 'project', id: p.id }) })),
    ...open.map(t => ({ key: t.id, label: t.title, hint: byId[t.projectId]?.name, icon: <span className={`flag ${t.priority}`} />, run: () => setOpenId(t.id) })),
  ]

  const nav = (type, label, Icon, count) => (
    <button className={`nav ${view.type === type ? 'on' : ''}`} onClick={() => setView({ type })}>
      <Icon size={15} /><span className="grow">{label}</span>{count > 0 && <span className="count">{count}</span>}
    </button>
  )
  const hour = new Date().getHours()
  const title = project ? project.name : { today: `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${user.name.split(' ')[0]}`,
    upcoming: 'Upcoming', all: 'All tasks', insights: 'Insights', admin: 'Admin', notes: 'Notes', habits: 'Habits', business: 'Business plans', journal: 'Journal', daily: '' }[view.type]

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><span className="dot" />Orbit</div>
        <button className="search-btn" onClick={() => setPalette(true)}><Search size={13} />Search<span className="kbd"><Command size={10} />K</span></button>
        <div className="label">Plan</div>
        {nav('today', 'Today', Sun, counts.today)}
        {nav('upcoming', 'Upcoming', CalendarDays, counts.upcoming)}
        {nav('all', 'All tasks', Inbox, counts.all)}
        <div className="label">Spaces</div>
        {nav('notes', 'Notes', StickyNote)}
        {nav('habits', 'Habits', Repeat)}
        {nav('business', 'Business plans', Briefcase)}
        {nav('journal', 'Journal', BookOpen)}
        {nav('daily', 'Daily', Quote)}
        <div className="label">Review</div>
        {nav('insights', 'Insights', BarChart3)}
        {user.role === 'superadmin' && nav('admin', 'Admin', Shield)}
        <div className="label row between">Projects<button className="icon xs" onClick={newProject} title="New project"><Plus size={13} /></button></div>
        <div className="projects">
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
        </div>
        <FocusTimer />
        <div className="me row between">
          <span className="ellipsis small">{user.email}</span>
          <ThemeToggle />
          <button className="icon xs" onClick={logout} title="Log out"><LogOut size={13} /></button>
        </div>
      </aside>

      <main className="main">
        <AnimatePresence>{ws.error && <motion.div className="toast" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>{ws.error}</motion.div>}</AnimatePresence>
        <ImportBanner onImport={ws.importAll} />
        <AnimatePresence mode="wait">
          <motion.div key={view.type + (view.id || '')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            <header className="head">
              <div className="row">
                {project && <Ring value={pct(tasks.filter(t => t.projectId === project.id))} color={project.color} size={44} />}
                <div>
                  {view.type === 'today' && <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>}
 {project ? <input className="h1" defaultValue={project.name} key={project.id} onBlur={e => e.target.value.trim() && ws.updateProject(project.id, { name: e.target.value.trim() })} /> : title && <h1>{title}</h1>}
                  {project && <input className="note" defaultValue={project.note} key={`n${project.id}`} placeholder="Add a description"
                    onBlur={e => ws.updateProject(project.id, { note: e.target.value })} />}
                </div>
              </div>
              <div className="row gap8 head-tools">
              {project && (
                <div className="row gap4">
                  {COLORS.map(c => <button key={c} className={`cdot ${project.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => ws.updateProject(project.id, { color: c })} />)}
                  <button className="icon danger" title="Delete project" onClick={() => confirm(`Delete "${project.name}" and all its tasks?`) && (ws.deleteProject(project.id), setView({ type: 'today' }))}><Trash2 size={15} /></button>
                </div>
              )}
              <ExportMenu view={view} tasks={tasks} projects={projects} byId={byId} />
              </div>
            </header>

            {view.type === 'admin' ? <Admin me={user} /> : view.type === 'notes' ? <Notes /> : view.type === 'habits' ? <Habits habits={habits} />
              : view.type === 'business' ? <Plans /> : view.type === 'daily' ? <Daily /> : view.type === 'journal' ? <Journal /> : view.type === 'insights' ? <Insights tasks={tasks} projects={projects} open={id => setView({ type: 'project', id })} /> : (
              <>
                {view.type === 'today' && <>
                  <div className="today-top"><QuoteCard onOpen={() => setView({ type: 'daily' })} /><TodayStrip tasks={tasks} /></div>
                  <HabitStrip habits={habits} />
                </>}
                <QuickAdd projects={projects} inputRef={addRef} onAdd={ws.addTask}
                  defaultProjectId={project?.id || projects[0]?.id} defaultDue={view.type === 'today' ? t0 : undefined} />
                <div className="toolbar">
                  <div className="seg">
                    <button className={layout === 'list' ? 'on' : ''} onClick={() => setLayout('list')}><List size={13} />List</button>
                    <button className={layout === 'board' ? 'on' : ''} onClick={() => setLayout('board')}><Columns3 size={13} />Board</button>
                  </div>
                  <div className="row gap8">
                    {layout === 'list' && view.type !== 'today' && doneCount > 0 &&
                      <button className="link small" onClick={() => setHideDone(h => !h)}>{hideDone ? `Show ${doneCount} done` : 'Hide done'}</button>}
                    <label className="search"><Search size={13} /><input ref={searchRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Filter  /" />{q && <X size={13} onClick={() => setQ('')} />}</label>
                  </div>
                </div>
                {ws.loading ? <Skeleton /> : layout === 'board'
                  ? <Board tasks={visible} projectsById={byId} onUpdate={ws.updateTask} onOpen={setOpenId} />
                  : view.type === 'upcoming' ? <Grouped tasks={visible} rowProps={rowProps} />
                  : <TaskList tasks={visible} {...rowProps} />}
                {!ws.loading && !visible.length && <Empty view={view.type} />}
              </>
            )}
          </motion.div>
        </AnimatePresence>
        {['today', 'upcoming', 'all', 'project'].includes(view.type) && <p className="hints muted small"><b>N</b> new task <b>/</b> filter <b>B</b> board <b>T</b> today <b>U</b> upcoming <b>Cmd K</b> jump</p>}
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
      <h2>{new Date(d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>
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
            <span className="small muted">{new Date(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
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
      <button className="btn primary sm" onClick={async () => { await onImport(data); done() }}>Import</button>
      <button className="icon xs" onClick={done}><X size={13} /></button>
    </motion.div>
  )
}

const Skeleton = () => <div className="list">{[...Array(5)].map((_, i) => <div key={i} className="skel" style={{ animationDelay: `${i * 0.08}s` }} />)}</div>

function Empty({ view }) {
  const msg = { today: 'Nothing due today. Plan something, or enjoy the space.', upcoming: 'Nothing scheduled ahead. Add a date with words like "fri" or "next week".',
    all: 'No open tasks anywhere.', project: 'No tasks here yet. Press N to add one.' }[view]
  return <motion.p className="muted empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{msg}</motion.p>
}

function Admin({ me }) {
  const [data, setData] = useState(null), [q, setQ] = useState(''), [err, setErr] = useState('')
  const load = () => api('admin').then(setData).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  const act = async (u, method, body, ask) => {
    if (ask && !confirm(ask)) return
    try { await api(`admin?id=${u.id}`, { method, body }); load() } catch (e) { setErr(e.message) }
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
            <span className="ellipsis"><b>{u.name}</b><br /><span className="muted small">{u.email}</span></span>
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

function ThemeToggle() {
  const [mode, setMode] = useState(() => localStorage.getItem('orbit:theme') || 'system')
  useEffect(() => {
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    }
    apply(); localStorage.setItem('orbit:theme', mode)
    const mq = matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [mode])
  const next = { system: 'light', light: 'dark', dark: 'system' }[mode]
  const Icon = { system: SunMoon, light: Sun, dark: Moon }[mode]
  return <button className="icon xs" title={`Theme: ${mode} (click for ${next})`} onClick={() => setMode(next)}><Icon size={13} /></button>
}
