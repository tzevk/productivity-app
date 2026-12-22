import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, ArrowLeft, Compass, Users, Lightbulb, Coins, Megaphone, Target, ShieldAlert, Sparkles, Flag, LineChart, Wallet, Rocket, HeartHandshake, NotebookPen, Printer, Eye, LayoutGrid, BookOpen, Calculator, Gem, Check } from 'lucide-react'
import { api } from './lib'
import { notify, ask, askText } from './toast'
import { Ring } from './components'
import { ShareButton } from './people'

// One plan, three ways to work on it:
//  Canvas  - the whole business on one page (Lean Canvas).
//  Story   - guided chapters, read top to bottom.
//  Numbers - unit economics and a 12-month projection that calculate as you type.
// Canvas and Story edit the same sections, so they never drift apart.

const S = {
  vision: { label: 'Vision', icon: Compass, prompt: 'Five years from now, what is true because this business exists?' },
  mission: { label: 'Mission', icon: Sparkles, prompt: 'What do you do every day, for whom, and why does it matter?' },
  customer: { label: 'Customer segments', icon: Users, prompt: 'Describe one real person who needs this. Role, situation, what they already tried.' },
  problem: { label: 'Problem', icon: Target, prompt: 'Top three problems. How do they solve them today, and what does that cost?' },
  uvp: { label: 'Unique value proposition', icon: Gem, prompt: 'One clear sentence: why you are different and worth paying attention to.' },
  solution: { label: 'Solution', icon: Lightbulb, prompt: 'How does your product remove each problem? Keep it to the core three things.' },
  offer: { label: 'Offer and pricing', icon: Coins, prompt: 'Packages, price points, and what is included. Why is this price fair?' },
  advantage: { label: 'Unfair advantage', icon: ShieldAlert, prompt: 'What do you have that cannot easily be copied or bought?' },
  channels: { label: 'Channels', icon: Megaphone, prompt: 'Where will the next ten customers come from? Be specific.' },
  revenue: { label: 'Revenue streams', icon: LineChart, prompt: 'How do you get paid? One time, subscription, retainers, commissions.' },
  costs: { label: 'Cost structure', icon: Wallet, prompt: 'Fixed and variable costs per month. What does it cost to serve one customer?' },
  metrics: { label: 'Key metrics', icon: LineChart, prompt: 'The three numbers you check every week.' },
  goals: { label: 'Goals this quarter', icon: Flag, prompt: 'Objectives with a measurable result for each. Example: 10 paying clients by March.' },
  milestones: { label: 'Milestones', icon: Rocket, prompt: 'Dated steps between now and the goal.' },
  risks: { label: 'Risks', icon: ShieldAlert, prompt: 'What could stop this? For each risk, one thing you will do about it.' },
  team: { label: 'People and partners', icon: HeartHandshake, prompt: 'Who helps you build this, and who do you still need?' },
  reflection: { label: 'Reflection', icon: NotebookPen, prompt: 'What did you learn this month? What will you change?' },
}
const CHAPTERS = [
  { title: 'Foundation', note: 'Why this exists and where it is going.', keys: ['vision', 'mission'] },
  { title: 'Customer', note: 'The people you serve and what they struggle with.', keys: ['customer', 'problem'] },
  { title: 'Offer', note: 'What you sell and why it wins.', keys: ['uvp', 'solution', 'offer', 'advantage'] },
  { title: 'Engine', note: 'How customers find you and how money moves.', keys: ['channels', 'revenue', 'costs'] },
  { title: 'Direction', note: 'How you will know it is working.', keys: ['metrics', 'goals', 'milestones'] },
  { title: 'Reality', note: 'Honest checks that keep the plan grounded.', keys: ['risks', 'team', 'reflection'] },
]
// Lean Canvas layout: each cell is [key, grid-area].
const CANVAS = [['problem', 'pr'], ['solution', 'so'], ['metrics', 'me'], ['uvp', 'uv'], ['advantage', 'ad'], ['channels', 'ch'], ['customer', 'cu'], ['costs', 'co'], ['revenue', 're']]
const ALL = Object.keys(S)
const STAGES = [['idea', 'Idea'], ['building', 'Building'], ['launched', 'Launched'], ['growing', 'Growing']]
const COLORS = ['#163d7a', '#9a3149', '#c9a24a', '#4a6fb5', '#3a7a48', '#6b4f9e', '#2c5aa0', '#7a5b3a']
const filled = p => ALL.filter(k => p.sections?.[k]?.trim()).length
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
    setPlans(ps => [p, ...ps]); setOpenId(p.id); notify('Plan started', 'success', 'Start with the canvas, then fill in the story and the numbers.')
  }
  const remove = async p => {
    if (!(await ask(`Delete the plan "${p.name}"?`, { detail: 'This cannot be undone.' }))) return
    setPlans(ps => ps.filter(x => x.id !== p.id)); setOpenId(null)
    try { await api(`plans?id=${p.id}`, { method: 'DELETE' }); notify('Plan deleted', 'success', p.name) } catch (e) { notify('Could not delete the plan', 'error', e.message) }
  }
  if (!plans) return <div className="skel tall" />
  const plan = plans.find(p => p.id === openId)
  const mine = plans.filter(p => !p.shared), theirs = plans.filter(p => p.shared)

  const card = (p, i) => (
    <motion.button key={p.id} className="card plan-card" style={{ '--c': p.color }} onClick={() => setOpenId(p.id)} whileHover={{ y: -3 }}
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
      <div className="row between"><Ring value={pctOf(p)} color={p.color} /><span className="badge">{STAGES.find(s => s[0] === p.stage)?.[1]}</span></div>
      <h3>{p.name}</h3>
      {p.tagline && <p className="small plan-card-tag">{p.tagline}</p>}
      <p className="small plan-card-meta">{p.shared ? <><Eye size={12} />Shared by {p.ownerName}</> : `${filled(p)} of ${ALL.length} sections written`}</p>
    </motion.button>
  )

  return (
    <AnimatePresence mode="wait">
      {plan ? <PlanDoc key={plan.id} plan={plan} update={update} onBack={() => setOpenId(null)} onDelete={() => remove(plan)} /> : (
        <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <p className="lede">Sketch the whole business on one canvas, tell its story chapter by chapter, and check that the numbers add up.</p>
          <div className="grid plans-grid">
            {mine.map(card)}
            <motion.button className="card ghost-card" onClick={create} whileHover={{ y: -3 }}><Plus size={18} /><span>Start a new plan</span></motion.button>
          </div>
          {theirs.length > 0 && <><div className="label shared-label">Shared with me</div><div className="grid plans-grid">{theirs.map(card)}</div></>}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Field({ k, plan, ro, save, compact }) {
  const it = S[k], has = !!plan.sections?.[k]?.trim()
  const grow = el => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px` } }
  return (
    <div className={`block ${has ? 'has' : ''} ${compact ? 'compact' : ''}`} style={{ '--c': plan.color }}>
      <div className="row gap8 bhead"><it.icon size={14} /><b>{it.label}</b>{has && <Check size={13} className="done" />}</div>
      <p className="prompt">{it.prompt}</p>
      <textarea readOnly={ro} ref={grow} key={`${k}-${plan.sections?.[k] || ''}`} defaultValue={plan.sections?.[k] || ''}
        placeholder={ro ? 'Not written yet' : 'Write freely, in your own words'}
        onBlur={e => !ro && save(k, e.target.value)} onInput={e => grow(e.target)} />
    </div>
  )
}

function PlanDoc({ plan, update, onBack, onDelete }) {
  const ro = !!plan.shared
  const [tab, setTab] = useState('canvas')
  const save = (key, value) => {
    if ((plan.sections?.[key] || '') === value) return
    update(plan.id, { sections: { ...plan.sections, [key]: value } })
  }
  const TABS = [['canvas', 'Canvas', LayoutGrid], ['story', 'Story', BookOpen], ['numbers', 'Numbers', Calculator]]

  return (
    <motion.div className="plan-doc" style={{ '--c': plan.color }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
      <div className="row between noprint">
        <button className="link small row gap4" onClick={onBack}><ArrowLeft size={13} />All plans</button>
        <div className="row gap4">
          {!ro && <ShareButton project={plan} noun="plan" onSave={ids => update(plan.id, { sharedWith: ids })} />}
          <button className="icon" title="Print or save as PDF" onClick={() => window.print()}><Printer size={14} /></button>
          {!ro && <button className="icon danger" title="Delete plan" onClick={onDelete}><Trash2 size={14} /></button>}
        </div>
      </div>

      <header className="plan-hero">
        <Ring value={pctOf(plan)} color={plan.color} size={64} stroke={4} />
        <div className="grow">
          {ro && <p className="shared-by"><Eye size={13} />Shared by {plan.ownerName}. You can read along; only they can make changes.</p>}
          <input className="h1" readOnly={ro} defaultValue={plan.name} onBlur={e => !ro && e.target.value.trim() && update(plan.id, { name: e.target.value.trim() })} />
          <input className="note" readOnly={ro} defaultValue={plan.tagline} placeholder="Your one line pitch: We help [who] do [what] so they can [result]."
            onBlur={e => !ro && update(plan.id, { tagline: e.target.value })} />
          <div className="row gap8 plan-hero-meta">
            <div className="seg noprint">
              {STAGES.map(([id, l]) => <button key={id} disabled={ro && plan.stage !== id} className={plan.stage === id ? 'on' : ''} onClick={() => !ro && update(plan.id, { stage: id })}>{l}</button>)}
            </div>
            <span className="small plan-progress">{filled(plan)} of {ALL.length} sections written</span>
          </div>
        </div>
      </header>

      <div className="plan-tabs noprint" role="tablist">
        {TABS.map(([id, l, Icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <Icon size={15} />{l}{tab === id && <motion.span layoutId="plan-tab" className="plan-tab-bar" />}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {tab === 'canvas' && <>
            <p className="plan-hint">The whole business on one page. Fill each box with a few short lines, then go deeper in Story.</p>
            <div className="canvas">
              {CANVAS.map(([k, area]) => <div key={k} style={{ gridArea: area }}><Field k={k} plan={plan} ro={ro} save={save} compact /></div>)}
            </div>
          </>}

          {tab === 'story' && <>
            <nav className="chapters noprint">
              {CHAPTERS.map((c, i) => {
                const done = c.keys.filter(k => plan.sections?.[k]?.trim()).length
                return <a key={c.title} href={`#ch-${i}`}><span>{String(i + 1).padStart(2, '0')}</span>{c.title}<i className={done === c.keys.length ? 'full' : ''}>{done}/{c.keys.length}</i></a>
              })}
            </nav>
            {CHAPTERS.map((c, ci) => (
              <section key={c.title} id={`ch-${ci}`} className="chapter">
                <div className="chapter-head"><span className="num">{String(ci + 1).padStart(2, '0')}</span><div><h2>{c.title}</h2><p className="chapter-note">{c.note}</p></div></div>
                <div className={`blocks n${c.keys.length === 3 ? 3 : 2}`}>
                  {c.keys.map(k => <Field key={k} k={k} plan={plan} ro={ro} save={save} />)}
                </div>
              </section>
            ))}
          </>}

          {tab === 'numbers' && <Numbers plan={plan} ro={ro} update={update} />}
        </motion.div>
      </AnimatePresence>
      <p className="muted small center plan-foot">Saved automatically. Revisit this plan at the start of every month.</p>
    </motion.div>
  )
}

const INPUTS = [
  ['price', 'Price per customer', 'per month', true],
  ['unitCost', 'Cost to serve one customer', 'per month', true],
  ['fixedCosts', 'Fixed costs', 'per month: rent, salaries, tools', true],
  ['cash', 'Cash in the bank today', 'starting cash', true],
  ['customers', 'Paying customers today', 'count', false],
  ['newPerMonth', 'New customers each month', 'count', false],
  ['churnPct', 'Customers lost each month', '% who leave', false],
]

function Numbers({ plan, ro, update }) {
  const [n, setN] = useState(() => ({ price: 0, unitCost: 0, fixedCosts: 0, customers: 0, newPerMonth: 0, churnPct: 0, cash: 0, ...plan.numbers }))
  const cur = plan.currency || '₹'
  const fmt = v => `${v < 0 ? '−' : ''}${cur}${Math.abs(Math.round(v)).toLocaleString('en-IN')}`
  const set = (k, v) => setN(x => ({ ...x, [k]: v }))
  const persist = () => update(plan.id, { numbers: Object.fromEntries(Object.entries(n).map(([k, v]) => [k, Number(v) || 0])) })

  const m = useMemo(() => {
    const v = Object.fromEntries(Object.entries(n).map(([k, x]) => [k, Number(x) || 0]))
    const margin = v.price - v.unitCost, marginPct = v.price ? (margin / v.price) * 100 : 0
    const breakEven = margin > 0 ? Math.ceil(v.fixedCosts / margin) : null
    let c = v.customers, cash = v.cash, runOut = null, beMonth = null
    const months = Array.from({ length: 12 }, (_, i) => {
      c = Math.max(0, c * (1 - v.churnPct / 100) + v.newPerMonth)
      const revenue = c * v.price, profit = c * margin - v.fixedCosts
      cash += profit
      if (runOut == null && cash < 0) runOut = i + 1
      if (beMonth == null && profit >= 0 && (v.fixedCosts > 0 || revenue > 0)) beMonth = i + 1
      return { m: i + 1, customers: Math.round(c), revenue, profit, cash }
    })
    return { margin, marginPct, breakEven, months, runOut, beMonth, yearRevenue: months.reduce((a, x) => a + x.revenue, 0), yearProfit: months.reduce((a, x) => a + x.profit, 0) }
  }, [n])

  const max = Math.max(1, ...m.months.map(x => Math.max(x.revenue, Math.abs(x.profit))))
  const empty = !Number(n.price) && !Number(n.fixedCosts)

  return (
    <div className="numbers">
      <div className="numbers-grid">
        <div className="block num-inputs">
          <div className="row between bhead"><b>Your assumptions</b>
            {!ro && <select className="cur" value={cur} onChange={e => update(plan.id, { currency: e.target.value })}>
              {['₹', '$', '€', '£', '¥'].map(c => <option key={c}>{c}</option>)}
            </select>}
          </div>
          {INPUTS.map(([k, label, hint, money]) => (
            <label key={k} className="num-field">
              <span><b>{label}</b><small>{hint}</small></span>
              <span className="num-in">{money && <i>{cur}</i>}<input type="number" inputMode="decimal" min="0" readOnly={ro} value={n[k]}
                onChange={e => set(k, e.target.value)} onBlur={() => !ro && persist()} />{k === 'churnPct' && <i>%</i>}</span>
            </label>
          ))}
        </div>

        <div className="num-results">
          <div className="kpis">
            <Kpi label="Margin per customer" value={fmt(m.margin)} sub={`${Math.round(m.marginPct)}% of price`} bad={m.margin < 0} />
            <Kpi label="Break-even" value={m.breakEven == null ? '—' : `${m.breakEven.toLocaleString('en-IN')}`} sub={m.breakEven == null ? 'Price must exceed cost to serve' : 'paying customers needed'} />
            <Kpi label="Revenue, next 12 months" value={fmt(m.yearRevenue)} sub={`Profit ${fmt(m.yearProfit)}`} bad={m.yearProfit < 0} />
            <Kpi label="Cash after 12 months" value={fmt(m.months[11].cash)} bad={m.months[11].cash < 0}
              sub={m.runOut ? `Runs out in month ${m.runOut}` : m.beMonth ? `Profitable from month ${m.beMonth}` : 'Stays positive'} />
          </div>

          <div className="block chart-card">
            <div className="row between bhead"><b>12-month projection</b>
              <span className="legend"><i className="lg rev" />Revenue <i className="lg pro" />Profit</span></div>
            {empty ? <p className="plan-hint">Enter a price and your costs to see the projection.</p> : (
              <div className="bars" role="img" aria-label="Monthly revenue and profit for the next 12 months">
                {m.months.map(x => (
                  <div key={x.m} className="bar-col" title={`Month ${x.m}: ${x.customers} customers, revenue ${fmt(x.revenue)}, profit ${fmt(x.profit)}`}>
                    <div className="bar-pos">
                      <span className="bar rev" style={{ height: `${(x.revenue / max) * 100}%` }} />
                      {x.profit > 0 && <span className="bar pro" style={{ height: `${(x.profit / max) * 100}%` }} />}
                    </div>
                    <div className="bar-neg">{x.profit < 0 && <span className="bar loss" style={{ height: `${(-x.profit / max) * 100}%` }} />}</div>
                    <small>{x.m}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {!empty && <div className="block table-card">
        <table className="proj">
          <thead><tr><th>Month</th><th>Customers</th><th>Revenue</th><th>Profit</th><th>Cash</th></tr></thead>
          <tbody>{m.months.map(x => (
            <tr key={x.m}><td>{x.m}</td><td>{x.customers.toLocaleString('en-IN')}</td><td>{fmt(x.revenue)}</td>
              <td className={x.profit < 0 ? 'neg' : ''}>{fmt(x.profit)}</td><td className={x.cash < 0 ? 'neg' : ''}>{fmt(x.cash)}</td></tr>
          ))}</tbody>
        </table>
      </div>}
    </div>
  )
}

const Kpi = ({ label, value, sub, bad }) => (
  <div className={`block kpi ${bad ? 'bad' : ''}`}><small>{label}</small><b>{value}</b>{sub && <span>{sub}</span>}</div>
)
