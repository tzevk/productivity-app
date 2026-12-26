import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, X, Plus, Mail, Phone, MessageSquare, Trash2, SendHorizontal, Contact, Loader2, PencilLine } from 'lucide-react'
import { api, today, local } from './lib'
import { notify, ask } from './toast'
import { EmptyState } from './App'

export const LEAD_STATUS = { new: 'New', contacted: 'Contacted', qualified: 'Qualified', proposal: 'Proposal sent', won: 'Won', lost: 'Lost' }
const CLOSED = ['won', 'lost']
const PAGE = 50
const title = l => l.name || l.company || l.email || l.phone || 'Unnamed lead'
const when = at => {
  const d = new Date(at), mins = Math.round((Date.now() - d) / 6e4)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} min ago`
  if (d.toDateString() === new Date().toDateString()) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })
}
const without = (l, k) => { const { [k]: _, ...rest } = l; return rest }

// One shared list for the whole lead team. After the first load only changes are fetched:
// every 15 seconds on the Leads page, every 2 minutes elsewhere, never in a hidden tab.
export function useLeads(enabled, active) {
  const [state, setState] = useState({ leads: null, team: [], error: null })
  const mark = useRef(null), ref = useRef([]), pending = useRef(0)
  ref.current = state.leads || []

  const put = useCallback(l => setState(s => ({ ...s, leads: (s.leads || []).some(x => x.id === l.id)
    ? s.leads.map(x => (x.id === l.id ? { ...x, ...without(l, 'comments') } : x)) : [without(l, 'comments'), ...(s.leads || [])] })), [])
  const drop = useCallback(id => setState(s => ({ ...s, leads: (s.leads || []).filter(x => x.id !== id) })), [])

  const load = useCallback(async full => {
    if (pending.current) return // a change is being saved; its reply is newer than this answer would be
    const since = !full && mark.current
    const r = await api(`leads${since ? `?since=${encodeURIComponent(since)}` : ''}`)
    if (pending.current) return
    if (!since) { mark.current = r.now; return setState({ leads: r.leads, team: r.team, error: null }) }
    const map = new Map(ref.current.map(l => [l.id, l]))
    r.leads.forEach(l => map.set(l.id, l))
    if (r.total <= 2000 && map.size !== r.total) return load(true) // someone deleted a lead
    mark.current = r.now
    if (r.leads.length || state.error) setState(s => ({ ...s, team: r.team, error: null, leads: [...map.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }))
  }, [state.error])

  useEffect(() => {
    if (!enabled) return
    const go = () => { if (!document.hidden) load().catch(e => { if (!mark.current) setState(s => ({ ...s, error: e.message })) }) }
    go()
    const t = setInterval(go, active ? 15000 : 120000)
    document.addEventListener('visibilitychange', go)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', go) }
  }, [enabled, active, load])

  // Shows the change at once, then settles on what the server saved, or puts it back.
  const save = async (path, opts, id, guess) => {
    const before = ref.current.find(l => l.id === id)
    if (guess && before) put({ ...before, ...guess })
    pending.current++
    try { const l = await api(path, opts); if (l.id) put(l); return l }
    catch (e) { if (e.status === 404) drop(id); else if (guess && before) put(before); throw e }
    finally { pending.current-- }
  }
  const quiet = p => p.catch(e => { notify('Your change was not saved', 'error', e.message); return null })
  return { ...state, reload: () => load(true).catch(e => notify('Could not load leads', 'error', e.message)),
    unread: (state.leads || []).filter(l => l.unread).length,
    get: id => save(`leads?id=${id}`, {}, id),
    add: body => save('leads', { method: 'POST', body }),
    update: (id, body) => quiet(save(`leads?id=${id}`, { method: 'PATCH', body }, id, body)),
    seen: id => { const l = ref.current.find(x => x.id === id); if (l?.unread) save(`leads?id=${id}&action=seen`, { method: 'PATCH', body: {} }, id, { unread: false }).catch(() => {}) },
    say: (id, text) => save(`leads?id=${id}`, { method: 'POST', body: { text } }, id),
    unsay: (id, cid) => quiet(save(`leads?id=${id}&comment=${cid}`, { method: 'DELETE' }, id)),
    remove: async id => { await save(`leads?id=${id}`, { method: 'DELETE' }, id); drop(id) } }
}

const StatusSelect = ({ lead, onChange }) => (
  <select className={`lead-status s-${lead.status}`} value={lead.status} aria-label={`Status of ${title(lead)}`} onChange={e => onChange({ status: e.target.value })}>
    {Object.entries(LEAD_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
  </select>
)
const OwnerSelect = ({ lead, team, onChange }) => (
  <select className={lead.ownerId ? '' : 'muted'} value={lead.ownerId || ''} aria-label={`Owner of ${title(lead)}`} onChange={e => onChange({ ownerId: e.target.value || null })}>
    <option value="">No owner</option>{team.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
  </select>
)
// Typing a date passes through half-finished ones, so wait for a pause (or for the field to be left) before saving.
function DateInput({ value, onSave, ...rest }) {
  const [v, setV] = useState(value || ''), timer = useRef()
  useEffect(() => setV(value || ''), [value])
  useEffect(() => () => clearTimeout(timer.current), [])
  const commit = x => { clearTimeout(timer.current); if (x !== (value || '') && (!x || x >= '2000')) onSave(x || null) }
  return <input type="date" {...rest} value={v} onChange={e => { const x = e.target.value; setV(x); clearTimeout(timer.current); timer.current = setTimeout(() => commit(x), 700) }} onBlur={e => commit(e.target.value)} />
}
const isLate = l => l.followUp && l.followUp <= today() && !CLOSED.includes(l.status)

export function Leads({ store, me }) {
  const { leads, team, error } = store
  const [q, setQ] = useState(''), [status, setStatus] = useState('open'), [owner, setOwner] = useState('any'), [sort, setSort] = useState('newest')
  const [openId, setOpenId] = useState(null), [adding, setAdding] = useState(false), [limit, setLimit] = useState(PAGE)
  useEffect(() => setLimit(PAGE), [q, status, owner, sort])

  const base = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return (leads || []).filter(l => (owner === 'any' || (owner === 'none' ? !l.ownerId : l.ownerId === owner))
      && (!words.length || words.every(w => `${l.name} ${l.company} ${l.email} ${l.phone} ${l.product} ${l.interest} ${l.message} ${l.lastComment?.text || ''}`.toLowerCase().includes(w))))
  }, [leads, q, owner])
  const match = { open: l => !CLOSED.includes(l.status), unread: l => l.unread, due: isLate, all: () => true, ...Object.fromEntries(Object.keys(LEAD_STATUS).map(k => [k, l => l.status === k])) }
  const rows = useMemo(() => {
    const list = base.filter(match[status])
    if (sort === 'active') return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    if (sort === 'followup') return [...list].sort((a, b) => (a.followUp || '9999').localeCompare(b.followUp || '9999') || b.createdAt.localeCompare(a.createdAt))
    return list
  }, [base, status, sort])
  const tabs = [['open', 'Open'], ['unread', 'Unread'], ['due', 'Follow-up due'], ...Object.entries(LEAD_STATUS), ['all', 'All']]
  const current = (leads || []).find(l => l.id === openId)

  if (error && !leads) return <EmptyState icon={Contact} title="Leads did not load" text={error} action={<button className="btn" onClick={store.reload}>Try again</button>} />
  if (!leads) return <div className="list">{[...Array(5)].map((_, i) => <div key={i} className="skel" />)}</div>
  return (
    <div className="leads">
      <div className="toolbar">
        <div className="seg lead-tabs" role="group" aria-label="Show">
          {tabs.map(([k, label]) => {
            const n = base.filter(match[k]).length
            return <button key={k} className={status === k ? 'on' : ''} aria-pressed={status === k} onClick={() => setStatus(k)}>{label}{n > 0 && <span className="count">{n}</span>}</button>
          })}
        </div>
        <div className="row gap8 lead-tools">
          <label className="search"><Search size={13} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search leads" aria-label="Search leads" />{q && <X size={13} onClick={() => setQ('')} />}</label>
          <select value={owner} onChange={e => setOwner(e.target.value)} aria-label="Filter by owner">
            <option value="any">Any owner</option><option value={me.id}>Mine</option><option value="none">No owner</option>
            {team.filter(u => u.id !== me.id).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort by">
            <option value="newest">Newest first</option><option value="active">Recent activity</option><option value="followup">Follow-up date</option>
          </select>
          <button className="btn primary sm" onClick={() => setAdding(true)}><Plus size={14} />Add lead</button>
        </div>
      </div>

      {!rows.length ? (leads.length
        ? <EmptyState icon={Contact} title="No leads match" text="Try another search, owner or status." action={<button className="btn" onClick={() => { setQ(''); setOwner('any'); setStatus('all') }}>Show all leads</button>} />
        : <EmptyState icon={Contact} title="No leads yet" text="Enquiries from the website appear here for the whole team. You can also add one yourself." action={<button className="btn primary" onClick={() => setAdding(true)}><Plus size={15} />Add lead</button>} />
      ) : (
        <div className="lead-table" role="table" aria-label="Leads">
          <div className="lead-row lead-head" role="row">{['Lead', 'Enquiry', 'Status', 'Owner', 'Follow-up', 'Discussion'].map(h => <span role="columnheader" key={h}>{h}</span>)}</div>
          {rows.slice(0, limit).map(l => (
            <div className={`lead-row ${l.unread ? 'unread' : ''}`} role="row" key={l.id}>
              <div role="cell"><button className="lead-open" onClick={() => setOpenId(l.id)}>
                <b>{l.unread && <i className="lead-dot" title="Unread" />}{title(l)}</b>
                <span className="muted small ellipsis">{l.name && l.company ? l.company : l.email || l.phone}</span></button></div>
              <div role="cell"><button className="lead-open" onClick={() => setOpenId(l.id)} tabIndex={-1}>
                <span className="ellipsis">{l.product || l.interest || 'General enquiry'}</span>
                <span className="muted small ellipsis">{when(l.createdAt)}{l.message && `: ${l.message}`}</span></button></div>
              <div role="cell"><StatusSelect lead={l} onChange={b => store.update(l.id, b)} /></div>
              <div role="cell"><OwnerSelect lead={l} team={team} onChange={b => store.update(l.id, b)} /></div>
              <div role="cell"><DateInput className={isLate(l) ? 'late' : l.followUp ? '' : 'unset'} value={l.followUp} aria-label={`Follow-up for ${title(l)}`} onSave={followUp => store.update(l.id, { followUp })} /></div>
              <div role="cell"><button className="lead-open lead-talk" onClick={() => setOpenId(l.id)} aria-label={`Discussion on ${title(l)}, ${l.commentCount} message${l.commentCount === 1 ? '' : 's'}`}>
                {l.lastComment ? <><span className="lead-last"><b>{l.lastComment.mine ? 'You' : l.lastComment.name.split(' ')[0]}:</b> {l.lastComment.text}</span>
                  <span className="muted small row gap4"><MessageSquare size={12} />{l.commentCount}, {when(l.lastComment.at)}</span></>
                  : <span className="muted row gap4"><MessageSquare size={13} />Start a discussion</span>}</button></div>
            </div>
          ))}
        </div>
      )}
      {rows.length > limit && <button className="btn lead-more" onClick={() => setLimit(n => n + PAGE)}>Show more ({rows.length - limit} left)</button>}

      <AnimatePresence>
        {current && <LeadPanel key={current.id} lead={current} store={store} others={leads.filter(x => x.id !== current.id && current.email && x.email === current.email)} onOpen={setOpenId} onClose={() => setOpenId(null)} />}
        {adding && <LeadForm key="add" onClose={() => setAdding(false)} onSave={async f => { const l = await store.add(f); setAdding(false); setStatus('open'); setOwner('any'); setQ(''); notify('Lead added', 'success', title(l)) }} />}
      </AnimatePresence>
    </div>
  )
}

function Side({ label, onClose, children }) {
  const ref = useRef()
  useEffect(() => {
    const back = document.activeElement
    ref.current?.focus()
    const k = e => e.key === 'Escape' && !document.querySelector('.toast.ask') && onClose()
    window.addEventListener('keydown', k); return () => { window.removeEventListener('keydown', k); back?.focus?.() }
  }, [])
  return <>
    <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
    <motion.aside ref={ref} tabIndex={-1} role="dialog" aria-label={label} className="drawer lead-panel" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 36 }}>{children}</motion.aside>
  </>
}

const draftKey = id => `orbit:lead-draft:${id}`
function LeadPanel({ lead, store, others, onOpen, onClose }) {
  const [thread, setThread] = useState(null), [failed, setFailed] = useState(false), [editing, setEditing] = useState(false), [busy, setBusy] = useState(false)
  const [text, setText] = useState(() => sessionStorage.getItem(draftKey(lead.id)) || '')
  const end = useRef(), count = useRef(0)
  useEffect(() => { text ? sessionStorage.setItem(draftKey(lead.id), text) : sessionStorage.removeItem(draftKey(lead.id)) }, [text, lead.id])

  // Reload the thread when the lead changes on the server, and mark it read while it is open.
  const show = l => l?.comments && setThread(l.comments)
  useEffect(() => {
    let live = true
    store.get(lead.id).then(l => { if (live) { show(l); setFailed(false) } }).catch(() => live && setFailed(true))
    return () => { live = false }
  }, [lead.id, lead.updatedAt])
  useEffect(() => { if (lead.unread) store.seen(lead.id) }, [lead.id, lead.unread])
  useEffect(() => {
    if (thread && thread.length > count.current && count.current) end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    count.current = thread?.length || 0
  }, [thread])

  const change = async b => show(await store.update(lead.id, b))
  const send = async e => {
    e?.preventDefault(); if (!text.trim() || busy) return
    setBusy(true)
    try { show(await store.say(lead.id, text)); setText('') } // on failure the draft stays put
    catch (x) { notify('Your message was not sent', 'error', x.message) } finally { setBusy(false) }
  }
  const remove = async () => {
    if (!(await ask(`Delete ${title(lead)}?`, { detail: 'It goes for everyone, along with its discussion.' }))) return
    try { await store.remove(lead.id); onClose(); notify('Lead deleted', 'success', title(lead)) } catch (e) { notify('Could not delete the lead', 'error', e.message) }
  }
  if (editing) return <LeadForm lead={lead} onClose={() => setEditing(false)} onSave={async f => { if (await store.update(lead.id, f)) setEditing(false) }} />
  return (
    <Side label={title(lead)} onClose={onClose}>
      <div className="row between">
        <div className="lead-who"><h3>{title(lead)}</h3>{lead.name && lead.company && <p className="muted">{lead.company}</p>}</div>
        <div className="row gap4"><button className="icon" title="Edit details" aria-label="Edit details" onClick={() => setEditing(true)}><PencilLine size={15} /></button>
          <button className="icon danger" title="Delete lead" aria-label="Delete lead" onClick={remove}><Trash2 size={15} /></button>
          <button className="icon" aria-label="Close" onClick={onClose}><X size={16} /></button></div>
      </div>
      <div className="lead-links">
        {lead.email && <a href={`mailto:${lead.email}`}><Mail size={14} />{lead.email}</a>}
        {lead.phone && <a href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`}><Phone size={14} />{lead.phone}</a>}
      </div>
      <div className="fields">
        <label>Status<StatusSelect lead={lead} onChange={change} /></label>
        <label>Owner<OwnerSelect lead={lead} team={store.team} onChange={change} /></label>
        <label>Follow-up<DateInput value={lead.followUp} onSave={followUp => change({ followUp })} /></label>
        <div className="lead-meta"><span>Received</span>{new Date(lead.createdAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}<small className="muted">{lead.source}</small></div>
      </div>
      <h4>Enquiry</h4>
      <p className="lead-about">{[lead.product, lead.interest].filter(Boolean).join(', ') || 'General enquiry'}</p>
      {lead.message && <p className="lead-message">{lead.message}</p>}
      {others.length > 0 && <p className="small lead-others">Also from this person: {others.map(o => <button key={o.id} className="link small" onClick={() => onOpen(o.id)}>{o.product || o.interest || 'General enquiry'}, {when(o.createdAt)}</button>)}</p>}

      <h4>Discussion</h4>
      <div className="lead-thread" aria-live="polite">
        {!thread ? <p className="muted small">{failed ? 'The discussion did not load. It will try again shortly.' : 'Loading'}</p>
          : !thread.length ? <p className="muted small">No messages yet. Notes here are seen by the lead team only.</p>
          : thread.map(c => c.kind === 'event'
            ? <p key={c.id} className="lead-event">{c.mine ? 'You' : c.name} {c.text}<span>{when(c.at)}</span></p>
            : <div key={c.id} className={`lead-msg ${c.mine ? 'mine' : ''}`}><header><b>{c.mine ? 'You' : c.name}</b><span>{when(c.at)}</span>
              {c.mine && <button className="icon xs" aria-label="Delete message" title="Delete message" onClick={async () => (await ask('Delete this message?')) && show(await store.unsay(lead.id, c.id))}><Trash2 size={12} /></button>}</header><p>{c.text}</p></div>)}
        <span ref={end} />
      </div>
      <form className="lead-write" onSubmit={send}>
        <textarea rows={2} value={text} maxLength={4000} placeholder="Write to the team" aria-label="Write to the team" onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} />
        <button className="btn primary sm" disabled={busy || !text.trim()} aria-label="Send message">{busy ? <Loader2 size={15} className="spin" /> : <SendHorizontal size={15} />}</button>
      </form>
    </Side>
  )
}

const FORM = [['name', 'Name', 'text', 120], ['company', 'Company', 'text', 160], ['email', 'Email', 'email', 200], ['phone', 'Phone', 'tel', 40], ['product', 'Product', 'text', 160], ['interest', 'Interested in', 'text', 80]]
function LeadForm({ lead, onSave, onClose }) {
  const [f, setF] = useState(() => Object.fromEntries([...FORM.map(x => x[0]), 'message'].map(k => [k, lead?.[k] || '']))), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const submit = async e => {
    e.preventDefault()
    if (!f.name.trim() && !f.company.trim()) return setErr('Add a name or a company.')
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr('Check the email address.')
    setErr(''); setBusy(true)
    try { await onSave(f) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <Side label={lead ? 'Edit lead' : 'Add lead'} onClose={onClose}>
      <div className="row between"><h3>{lead ? 'Edit lead' : 'Add lead'}</h3><button className="icon" aria-label="Close" onClick={onClose}><X size={16} /></button></div>
      <form onSubmit={submit} noValidate>
        <div className="fields">{FORM.map(([k, label, type, max]) => <label key={k}>{label}<input type={type} value={f[k]} maxLength={max} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>)}</div>
        <h4><label htmlFor="lead-message">What they need</label></h4>
        <textarea id="lead-message" className="notes" value={f.message} maxLength={4000} onChange={e => setF({ ...f, message: e.target.value })} />
        {err && <p className="lead-err" role="alert">{err}</p>}
        <div className="row gap8 lead-save"><button className="btn primary" disabled={busy}>{lead ? 'Save changes' : 'Add lead'}</button><button type="button" className="btn" onClick={onClose}>Cancel</button></div>
      </form>
    </Side>
  )
}
