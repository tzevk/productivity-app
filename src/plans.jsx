import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, ArrowLeft, Compass, Users, Lightbulb, Coins, Megaphone, Target, ShieldAlert, Sparkles, Flag, LineChart, Wallet, Rocket, HeartHandshake, NotebookPen, Printer, Eye } from 'lucide-react'
import { api } from './lib'
import { notify, ask, askText } from './toast'
import { Ring } from './components'
import { ShareButton } from './people'

// The plan is read top to bottom like a story: why, who, what, how it earns, how it grows, what could go wrong.
const CHAPTERS = [
  { title: 'Foundation', note: 'Why this exists and where it is going.', items: [
    { key: 'vision', label: 'Vision', icon: Compass, prompt: 'Five years from now, what is true because this business exists?' },
    { key: 'mission', label: 'Mission', icon: Sparkles, prompt: 'What do you do every day, for whom, and why does it matter?' },
  ] },
  { title: 'Customer', note: 'The people you serve and what they struggle with.', items: [
    { key: 'customer', label: 'Ideal customer', icon: Users, prompt: 'Describe one real person who needs this. Role, situation, what they already tried.' },
    { key: 'problem', label: 'Problem', icon: Target, prompt: 'What hurts today? How do they solve it now, and what does that cost them?' },
  ] },
  { title: 'Offer', note: 'What you sell and why it wins.', items: [
    { key: 'solution', label: 'Solution', icon: Lightbulb, prompt: 'How does your product remove the problem? Keep it to the core three things.' },
    { key: 'offer', label: 'Offer and pricing', icon: Coins, prompt: 'Packages, price points, and what is included. Why is this price fair?' },
    { key: 'advantage', label: 'Unfair advantage', icon: ShieldAlert, prompt: 'What do you have that is hard to copy? Access, expertise, relationships, speed.' },
  ] },
  { title: 'Engine', note: 'How customers find you and how money moves.', items: [
    { key: 'channels', label: 'Channels', icon: Megaphone, prompt: 'Where will the next ten customers come from? Be specific.' },
    { key: 'revenue', label: 'Revenue streams', icon: LineChart, prompt: 'How do you get paid? One time, subscription, retainers, commissions.' },
    { key: 'costs', label: 'Costs', icon: Wallet, prompt: 'Fixed and variable costs per month. What does it cost to serve one customer?' },
  ] },
  { title: 'Direction', note: 'How you will know it is working.', items: [
    { key: 'metrics', label: 'Key metrics', icon: LineChart, prompt: 'The three numbers you check every week.' },
    { key: 'goals', label: 'Goals this quarter', icon: Flag, prompt: 'Objectives with a measurable result for each. Example: 10 paying clients by March.' },
    { key: 'milestones', label: 'Milestones', icon: Rocket, prompt: 'Dated steps between now and the goal.' },
  ] },
  { title: 'Reality', note: 'Honest checks that keep the plan grounded.', items: [
    { key: 'risks', label: 'Risks', icon: ShieldAlert, prompt: 'What could stop this? For each risk, one thing you will do about it.' },
    { key: 'team', label: 'People and partners', icon: HeartHandshake, prompt: 'Who helps you build this, and who do you still need?' },
    { key: 'reflection', label: 'Reflection', icon: NotebookPen, prompt: 'What did you learn this month? What will you change?' },
  ] },
]
const ALL = CHAPTERS.flatMap(c => c.items)
const STAGES = [['idea', 'Idea'], ['building', 'Building'], ['launched', 'Launched'], ['growing', 'Growing']]
const COLORS = ['#163d7a', '#9a3149', '#c9a24a', '#4a6fb5', '#3a7a48', '#6b4f9e', '#2c5aa0', '#7a5b3a']
const filled = p => ALL.filter(i => p.sections?.[i.key]?.trim()).length
const pctOf = p => Math.round((filled(p) / ALL.length) * 100)

export function Plans() {
  const [plans, setPlans] = useState(null), [openId, setOpenId] = useState(null)
  useEffect(() => { api('plans').then(setPlans).catch(() => setPlans([])) }, [])
  const update = (id, patch) => {
    setPlans(ps => ps.map(p => (p.id === id ? { ...p, ...patch } : p)))
    return api(`plans?id=${id}`, { method: 'PATCH', body: patch }).catch(e => notify('Your plan was not saved', 'error', e.message))
  }
  const create = async () => {
    const name = await askText('Name the business or idea', { placeholder: 'For example, Quarry app', yes: 'Start plan' }); if (!name) return
    const p = await api('plans', { method: 'POST', body: { name: name.trim(), color: COLORS[(plans?.length || 0) % COLORS.length], stage: 'idea', sections: {} } })
    setPlans(ps => [p, ...ps]); setOpenId(p.id); notify('Plan started', 'success', 'Write a little in each chapter. It saves as you go.')
  }
  const remove = async p => {
    if (!(await ask(`Delete the plan "${p.name}"?`, { detail: 'This cannot be undone.' }))) return
    setPlans(ps => ps.filter(x => x.id !== p.id)); setOpenId(null)
    try { await api(`plans?id=${p.id}`, { method: 'DELETE' }); notify('Plan deleted', 'success', p.name) } catch (e) { notify('Could not delete the plan', 'error', e.message) }
  }
  if (!plans) return <div className="skel tall" />
  const plan = plans.find(p => p.id === openId)

  return (
    <AnimatePresence mode="wait">
      {plan ? <PlanDoc key={plan.id} plan={plan} update={update} onBack={() => setOpenId(null)} onDelete={() => remove(plan)} /> : (
        <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <p className="lede">A business plan is a conversation with your future self. Write it in plain words, revisit it monthly, and let it change as you learn.</p>
          <div className="grid plans-grid">
            {plans.filter(p => !p.shared).map((p, i) => (
              <motion.button key={p.id} className="card plan-card" onClick={() => setOpenId(p.id)} whileHover={{ y: -3 }}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <div className="row between"><Ring value={pctOf(p)} color={p.color} /><span className="badge">{STAGES.find(s => s[0] === p.stage)?.[1]}</span></div>
                <h3>{p.name}</h3>
                {p.tagline && <p className="muted small">{p.tagline}</p>}
                <p className="muted small">{filled(p)} of {ALL.length} sections written</p>
              </motion.button>
            ))}
            <motion.button className="card ghost-card" onClick={create} whileHover={{ y: -3 }}>
              <Plus size={18} /><span>Start a new plan</span>
            </motion.button>
          </div>
          {plans.some(p => p.shared) && <>
            <div className="label shared-label">Shared with me</div>
            <div className="grid plans-grid">
              {plans.filter(p => p.shared).map(p => (
                <motion.button key={p.id} className="card plan-card" onClick={() => setOpenId(p.id)} whileHover={{ y: -3 }}>
                  <div className="row between"><Ring value={pctOf(p)} color={p.color} /><span className="badge">{STAGES.find(s => s[0] === p.stage)?.[1]}</span></div>
                  <h3>{p.name}</h3>
                  {p.tagline && <p className="muted small">{p.tagline}</p>}
                  <p className="muted small row gap4"><Eye size={12} />Shared by {p.ownerName}</p>
                </motion.button>
              ))}
            </div>
          </>}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function PlanDoc({ plan, update, onBack, onDelete }) {
  const ro = !!plan.shared
  const save = (key, value) => {
    if ((plan.sections?.[key] || '') === value) return
    update(plan.id, { sections: { ...plan.sections, [key]: value } })
  }
  return (
    <motion.div className="plan-doc" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
      <div className="row between noprint">
        <button className="link small row gap4" onClick={onBack}><ArrowLeft size={13} />All plans</button>
        <div className="row gap4">
          {!ro && <ShareButton project={plan} noun="plan" onSave={ids => update(plan.id, { sharedWith: ids })} />}
          <button className="icon" title="Print or save as PDF" onClick={() => window.print()}><Printer size={14} /></button>
          {!ro && <button className="icon danger" title="Delete plan" onClick={onDelete}><Trash2 size={14} /></button>}
        </div>
      </div>
      <header className="plan-head">
        <div className="row"><Ring value={pctOf(plan)} color={plan.color} size={52} />
          <div className="grow">
            {ro && <p className="shared-by"><Eye size={13} />Shared by {plan.ownerName}. You can read along; only they can make changes.</p>}
            <input className="h1" readOnly={ro} defaultValue={plan.name} onBlur={e => !ro && e.target.value.trim() && update(plan.id, { name: e.target.value.trim() })} />
            <input className="note" readOnly={ro} defaultValue={plan.tagline} placeholder="Your one line pitch: We help [who] do [what] so they can [result]."
              onBlur={e => !ro && update(plan.id, { tagline: e.target.value })} />
          </div>
        </div>
        <div className="seg noprint">
          {STAGES.map(([id, l]) => <button key={id} disabled={ro && plan.stage !== id} className={plan.stage === id ? 'on' : ''} onClick={() => !ro && update(plan.id, { stage: id })}>{l}</button>)}
        </div>
      </header>

      <nav className="chapters noprint">
        {CHAPTERS.map((c, i) => {
          const done = c.items.filter(x => plan.sections?.[x.key]?.trim()).length
          return <a key={c.title} href={`#ch-${i}`}><span>{String(i + 1).padStart(2, '0')}</span>{c.title}<i className={done === c.items.length ? 'full' : ''}>{done}/{c.items.length}</i></a>
        })}
      </nav>

      {CHAPTERS.map((c, ci) => (
        <section key={c.title} id={`ch-${ci}`} className="chapter">
          <div className="chapter-head"><span className="num">{String(ci + 1).padStart(2, '0')}</span><div><h2>{c.title}</h2><p className="muted">{c.note}</p></div></div>
          <div className={`blocks n${c.items.length}`}>
            {c.items.map(it => {
              const has = !!plan.sections?.[it.key]?.trim()
              return (
                <div key={it.key} className={`block ${has ? 'has' : ''}`} style={{ '--c': plan.color }}>
                  <div className="row gap8 bhead"><it.icon size={14} /><b>{it.label}</b></div>
                  <p className="prompt">{it.prompt}</p>
                  <textarea readOnly={ro} ref={el => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px` } }} defaultValue={plan.sections?.[it.key] || ''} placeholder={ro ? 'Not written yet' : 'Write freely, in your own words'}
                    onBlur={e => !ro && save(it.key, e.target.value)}
                    onInput={e => { e.target.style.height = 'auto'; e.target.style.height = `${e.target.scrollHeight}px` }} />
                </div>
              )
            })}
          </div>
        </section>
      ))}
      <p className="muted small center">Saved automatically. Revisit this plan at the start of every month.</p>
    </motion.div>
  )
}
