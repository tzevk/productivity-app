import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { UserPlus, Check, X, Users, Share2, Clock } from 'lucide-react'
import { api } from './lib'
import { notify, ask } from './toast'
import { EmptyState } from './App'

const useConnections = () => {
  const [list, setList] = useState(null)
  const load = () => api('connections').then(setList).catch(e => { setList([]); notify('Could not load your people', 'error', e.message) })
  useEffect(() => { load() }, [])
  return [list, load]
}

export function People({ onChange }) {
  const [list, load] = useConnections()
  const [who, setWho] = useState(''), [busy, setBusy] = useState(false)
  const send = async e => {
    e.preventDefault(); if (!who.trim()) return
    setBusy(true)
    try {
      const r = await api('connections', { method: 'POST', body: { identifier: who } })
      notify(r.accepted ? `You are now connected with ${r.name}` : `Request sent to ${r.name}`, 'success', r.accepted ? 'You can share projects, plans and notes with each other.' : 'They will see it on their People page.')
      setWho(''); load()
    } catch (e) { notify('Could not send the request', 'error', e.message) } finally { setBusy(false) }
  }
  const accept = async c => {
    try { await api(`connections?id=${c.id}`, { method: 'PATCH' }); notify(`Connected with ${c.person.name}`, 'success'); load() }
    catch (e) { notify('Could not accept', 'error', e.message) }
  }
  const remove = async c => {
    const label = c.status === 'accepted' ? `Disconnect from ${c.person.name}?` : `Remove this request?`
    if (!(await ask(label, { detail: c.status === 'accepted' ? 'Anything you share with each other stops being shared.' : '', yes: 'Remove' }))) return
    try { await api(`connections?id=${c.id}`, { method: 'DELETE' }); notify('Removed', 'success', c.person.name); load(); onChange?.() }
    catch (e) { notify('Could not remove', 'error', e.message) }
  }
  const groups = list && {
    incoming: list.filter(c => c.status === 'pending' && c.direction === 'received'),
    connected: list.filter(c => c.status === 'accepted'),
    sent: list.filter(c => c.status === 'pending' && c.direction === 'sent'),
  }
  const row = (c, actions) => (
    <motion.div layout key={c.id} className="person" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <span className="avatar">{c.person.name.slice(0, 1).toUpperCase()}</span>
      <div className="grow"><b>{c.person.name}</b><span className="muted small">{c.person.username ? `@${c.person.username}` : c.person.email}</span></div>
      {actions}
    </motion.div>
  )
  return (
    <div className="people">
      <p className="lede">Connect with someone, then choose which projects, plans, notes or calendar they can read. Nothing is shared until you tick their name in a Share menu.</p>
      <form className="block connect" onSubmit={send}>
        <UserPlus size={17} />
        <input value={who} onChange={e => setWho(e.target.value)} placeholder="Their username or email" aria-label="Username or email" />
        <button className="btn primary sm" disabled={busy}>Send request</button>
      </form>
      {!list ? <p className="muted">Opening your address book.</p> : !list.length ? (
        <EmptyState icon={Users} title="No one here yet" text="Send a request above. Once they accept, you can share projects, plans and notes with them." />
      ) : <>
        {groups.incoming.length > 0 && <><h3 className="section-h">Waiting for you</h3>
          {groups.incoming.map(c => row(c, <div className="row gap4"><button className="btn primary sm" onClick={() => accept(c)}><Check size={13} />Accept</button><button className="icon xs" aria-label="Decline" onClick={() => remove(c)}><X size={13} /></button></div>))}</>}
        {groups.connected.length > 0 && <><h3 className="section-h">Connected</h3>
          {groups.connected.map(c => row(c, <button className="link small danger" onClick={() => remove(c)}>Disconnect</button>))}</>}
        {groups.sent.length > 0 && <><h3 className="section-h">Requests you sent</h3>
          {groups.sent.map(c => row(c, <div className="row gap8"><span className="muted small row gap4"><Clock size={12} />Waiting</span><button className="icon xs" aria-label="Cancel request" onClick={() => remove(c)}><X size={13} /></button></div>))}</>}
      </>}
    </div>
  )
}

export function ShareButton({ project, onSave, noun = 'project', hint }) {
  const [open, setOpen] = useState(false), [list] = useConnections(), ref = useRef()
  useEffect(() => {
    if (!open) return
    const k = e => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', k); return () => document.removeEventListener('mousedown', k)
  }, [open])
  const people = (list || []).filter(c => c.status === 'accepted')
  const ids = project.sharedWith || []
  const toggle = async c => {
    const on = ids.includes(c.person.id)
    try { await onSave(on ? ids.filter(x => x !== c.person.id) : [...ids, c.person.id]) }
    catch (e) { return notify('Could not change sharing', 'error', e.message) }
    notify(on ? `Stopped sharing with ${c.person.name}` : `Shared with ${c.person.name}`, 'success', on ? '' : `They can now read this ${noun}.`)
  }
  return (
    <div className="share-wrap" ref={ref}>
      <button className={`btn ghost sm ${ids.length ? 'on' : ''}`} onClick={() => setOpen(o => !o)}><Share2 size={14} />{ids.length ? `Shared with ${ids.length}` : 'Share'}</button>
      <AnimatePresence>{open && (
        <motion.div className="share-menu" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}>
          <p className="muted small">Who can read "{project.name}"</p>
          {!list ? <p className="small">Loading</p> : !people.length ? <p className="small">Connect with someone on the People page first.</p>
            : people.map(c => (
              <label key={c.id} className="share-opt"><input type="checkbox" checked={ids.includes(c.person.id)} onChange={() => toggle(c)} />
                <span className="avatar sm">{c.person.name[0].toUpperCase()}</span><span className="grow">{c.person.name}</span></label>
            ))}
          {hint && <p className="muted small share-hint">{hint}</p>}
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}
