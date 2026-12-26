import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle2, AlertCircle, Info, HelpCircle, X } from 'lucide-react'

// notify('Saved', 'success', 'detail') from anywhere. ask('Delete this?') returns a promise of true/false.
// Every message, including confirmations, is drawn by <Toaster /> as the same little notebook slip.
const listeners = new Set()
const emit = t => listeners.forEach(fn => fn({ id: Math.random().toString(36).slice(2), ...t }))
export const notify = (title, type = 'success', detail = '') => emit({ title, type, detail })
export const ask = (title, { detail = '', yes = 'Delete', no = 'Keep it' } = {}) =>
  new Promise(resolve => emit({ title, detail, type: 'ask', yes, no, resolve }))
// askText('Name your project', { placeholder, value }) resolves the trimmed text, or null.
export const askText = (title, { detail = '', placeholder = '', value = '', yes = 'Create', no = 'Cancel' } = {}) =>
  new Promise(resolve => emit({ title, detail, placeholder, value, type: 'ask', input: true, yes, no, resolve: v => resolve(typeof v === 'string' && v.trim() ? v.trim() : null) }))

function AskBody({ t, close }) {
  const ref = useRef(null)
  const done = () => close(t, t.input ? ref.current.value : true)
  return (
    <form className="toast-ask" onSubmit={e => { e.preventDefault(); done() }} onKeyDown={e => e.key === 'Escape' && close(t, false)}>
      {t.input && <input ref={ref} autoFocus placeholder={t.placeholder} defaultValue={t.value} aria-label={t.title} maxLength={100} />}
      <div className="toast-actions">
        <button type="button" className="ghost sm" onClick={() => close(t, false)}>{t.no}</button>
        <button type="submit" className={`sm ${t.input ? 'primary' : 'toast-yes'}`} autoFocus={!t.input}>{t.yes}</button>
      </div>
    </form>
  )
}

const ICON = { success: CheckCircle2, error: AlertCircle, info: Info, ask: HelpCircle }
const LABEL = { success: 'Written down', error: 'A small snag', info: 'A note in the margin', ask: 'Before you turn the page' }

export function Toaster() {
  const [items, setItems] = useState([])
  const close = (t, answer = false) => { t.resolve?.(answer); setItems(x => x.filter(y => y.id !== t.id)) }
  useEffect(() => {
    const add = t => {
      setItems(x => [...x.slice(-2), t])
      if (t.type !== 'ask') setTimeout(() => setItems(x => x.filter(y => y.id !== t.id)), t.type === 'error' ? 5200 : 2400)
    }
    listeners.add(add); return () => listeners.delete(add)
  }, [])
  return (
    <div className="toasts" role="status" aria-live="polite">
      <AnimatePresence>
        {items.length > 0 && <motion.div key="veil" className="toast-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }} onClick={() => items.forEach(t => close(t, false))} />}
      </AnimatePresence>
      <AnimatePresence>
        {items.map(t => {
          const I = ICON[t.type] || Info
          return (
            <motion.div key={t.id} layout className={`toast ${t.type}`} role={t.type === 'ask' ? 'alertdialog' : undefined}
              initial={{ opacity: 0, y: 14, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
              <span className="toast-seal"><I size={16} /></span>
              <div className="grow">
                <span className="toast-kicker">{LABEL[t.type] || LABEL.info}</span>
                <b>{t.title}</b>
                {t.detail && <span className="toast-detail">{t.detail}</span>}
                {t.type === 'ask' && <AskBody t={t} close={close} />}
              </div>
              <button className="icon xs" aria-label="Dismiss" onClick={() => close(t, false)}><X size={13} /></button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
