import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Trash2, Download, Upload, Table2 } from 'lucide-react'
import { ask, notify } from './toast'

// Spreadsheet-style tables kept on the project. Cells may hold text, numbers or
// formulas such as =A1+B2*2 or =SUM(B1:B10) (SUM, AVERAGE, MIN, MAX, COUNT).

const colName = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26) } return s }
const colIndex = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1
const uid = () => Math.random().toString(36).slice(2, 10)
const blank = (name, rows = 12, cols = 6) => ({ id: uid(), name, cells: Array.from({ length: rows }, () => Array(cols).fill('')) })

// Parse CSV/TSV text, honouring quoted fields with commas, quotes and newlines.
function parseDelimited(text, delim) {
  const rows = []; let row = [], cur = '', q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += ch }
    else if (ch === '"') q = true
    else if (ch === delim) { row.push(cur); cur = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = '' }
    else cur += ch
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row) }
  return rows
}

const tidy = rows => {
  rows = rows.map(r => r.map(v => (v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v))))
  while (rows.length && rows[rows.length - 1].every(v => v === '')) rows.pop()
  if (!rows.length) return null
  const cols = Math.max(1, ...rows.map(r => r.length))
  return rows.map(r => [...r, ...Array(cols - r.length).fill('')])
}

// Returns [{ name, cells }]: one entry per tab for .xlsx, one for CSV/TSV.
async function readSheetFile(file) {
  const ext = file.name.split('.').pop().toLowerCase(), base = file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Imported'
  let out
  if (ext === 'xlsx') {
    const { default: readXlsx } = await import('read-excel-file/browser')
    const books = await readXlsx(file)
    out = books.map(b => ({ name: books.length > 1 ? b.sheet : base, cells: tidy(b.data) }))
  } else if (['csv', 'tsv', 'txt'].includes(ext)) {
    const text = (await file.text()).replace(/^\uFEFF/, '')
    out = [{ name: base, cells: tidy(parseDelimited(text, ext === 'tsv' || (ext === 'txt' && text.includes('\t')) ? '\t' : ',')) }]
  } else throw new Error('Use a .csv, .tsv or .xlsx file.')
  out = out.filter(s => s.cells)
  if (!out.length) throw new Error('That file is empty.')
  return out
}

function evaluate(cells, r, c, seen = new Set()) {
  const raw = cells[r]?.[c] ?? ''
  if (typeof raw !== 'string' || !raw.startsWith('=')) return raw
  const key = `${r},${c}`
  if (seen.has(key)) return '#CYCLE'
  seen.add(key)
  const num = (rr, cc) => { const v = evaluate(cells, rr, cc, new Set(seen)); const n = parseFloat(v); return Number.isFinite(n) ? n : 0 }
  const range = (a, b) => {
    const [, ac, ar] = a.match(/([A-Z]+)(\d+)/), [, bc, br] = b.match(/([A-Z]+)(\d+)/)
    const out = []
    for (let i = Math.min(+ar, +br) - 1; i <= Math.max(+ar, +br) - 1; i++)
      for (let j = Math.min(colIndex(ac), colIndex(bc)); j <= Math.max(colIndex(ac), colIndex(bc)); j++) {
        const v = evaluate(cells, i, j, new Set(seen)); if (v !== '' && Number.isFinite(parseFloat(v))) out.push(parseFloat(v))
      }
    return out
  }
  const fns = { SUM: a => a.reduce((x, y) => x + y, 0), AVERAGE: a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), MIN: a => (a.length ? Math.min(...a) : 0), MAX: a => (a.length ? Math.max(...a) : 0), COUNT: a => a.length }
  try {
    let expr = raw.slice(1).toUpperCase()
    expr = expr.replace(/\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\(([A-Z]+\d+):([A-Z]+\d+)\)/g, (_, f, a, b) => String(fns[f === 'AVG' ? 'AVERAGE' : f](range(a, b))))
    expr = expr.replace(/\b([A-Z]+)(\d+)\b/g, (_, cl, rw) => String(num(+rw - 1, colIndex(cl))))
    if (!/^[\d+\-*/().\s]*$/.test(expr)) return '#ERROR'
    const v = Function(`"use strict";return (${expr || 0})`)()
    return Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : '#ERROR'
  } catch { return '#ERROR' }
}

export function Sheets({ project, readOnly, onSave }) {
  const [sheets, setSheets] = useState(() => project.sheets?.length ? project.sheets : [])
  const [active, setActive] = useState(sheets[0]?.id)
  const [sel, setSel] = useState(null) // [r, c]
  const [editing, setEditing] = useState(false)
  const timer = useRef()
  const sheet = sheets.find(s => s.id === active) || sheets[0]

  const commit = next => { setSheets(next); clearTimeout(timer.current); timer.current = setTimeout(() => onSave(next), 600) }
  useEffect(() => () => clearTimeout(timer.current), [])
  const patch = fn => commit(sheets.map(s => (s.id === sheet.id ? fn(structuredClone(s)) : s)))

  const addSheet = () => { const s = blank(`Sheet ${sheets.length + 1}`); commit([...sheets, s]); setActive(s.id); setSel(null) }
  const fileRef = useRef()
  const upload = async e => {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    try {
      const added = (await readSheetFile(file)).map(x => ({ id: uid(), ...x }))
      commit([...sheets, ...added]); setActive(added[0].id); setSel(null)
      notify(added.length > 1 ? `Imported ${added.length} sheets` : `Imported ${added[0].cells.length} rows`)
    } catch (err) { notify('Could not import sheet', 'error', err.message || 'Could not read that file.') }
  }
  const uploadInput = <input ref={fileRef} type="file" hidden accept=".csv,.tsv,.txt,.xlsx" onChange={upload} />

  const removeSheet = async () => {
    if (!(await ask(`Delete "${sheet.name}"?`, { detail: 'Everything in this sheet will be removed.' }))) return
    const next = sheets.filter(s => s.id !== sheet.id); commit(next); setActive(next[0]?.id); setSel(null)
  }
  const setCell = (r, c, v) => patch(s => { s.cells[r][c] = v; return s })
  const addRow = () => patch(s => { s.cells.push(Array(s.cells[0]?.length || 1).fill('')); return s })
  const addCol = () => patch(s => { s.cells.forEach(row => row.push('')); return s })
  const delRow = r => patch(s => { if (s.cells.length > 1) s.cells.splice(r, 1); return s })
  const delCol = c => patch(s => { if (s.cells[0].length > 1) s.cells.forEach(row => row.splice(c, 1)); return s })

  const shown = useMemo(() => sheet?.cells.map((row, r) => row.map((_, c) => evaluate(sheet.cells, r, c))), [sheet])

  const download = () => {
    const esc = v => (/[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v)
    const csv = shown.map(row => row.map(esc).join(',')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `${project.name} - ${sheet.name}.csv`; a.click(); URL.revokeObjectURL(a.href)
  }

  const onKey = e => {
    if (!sel || editing) return
    const [r, c] = sel, rows = sheet.cells.length, cols = sheet.cells[0].length
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Tab: [0, e.shiftKey ? -1 : 1] }
    if (moves[e.key]) { e.preventDefault(); const [dr, dc] = moves[e.key]; setSel([Math.max(0, Math.min(rows - 1, r + dr)), Math.max(0, Math.min(cols - 1, c + dc))]) }
    else if (readOnly) return
    else if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); setEditing(true) }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); setCell(r, c, '') }
    else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) { e.preventDefault(); setCell(r, c, e.key); setEditing(true) }
  }

  if (!sheet) return (
    <div className="sheet-empty">
      <Table2 size={26} />
      <p>{readOnly ? 'No sheets in this project yet.' : 'Keep tables, budgets and lists alongside your tasks.'}</p>
      {!readOnly && <div className="row gap8">
        <button className="btn primary sm" onClick={addSheet}><Plus size={14} />New sheet</button>
        <button className="btn sm" onClick={() => fileRef.current.click()}><Upload size={14} />Upload sheet</button>
        {uploadInput}
      </div>}
    </div>
  )

  const raw = sel ? sheet.cells[sel[0]]?.[sel[1]] ?? '' : ''
  return (
    <div className="sheets">
      <div className="sheet-tabs">
        {sheets.map(s => s.id === sheet.id && !readOnly
          ? <input key={s.id} className="sheet-tab on" defaultValue={s.name} onBlur={e => e.target.value.trim() && patch(x => ({ ...x, name: e.target.value.trim() }))} />
          : <button key={s.id} className={`sheet-tab ${s.id === sheet.id ? 'on' : ''}`} onClick={() => { setActive(s.id); setSel(null) }}>{s.name}</button>)}
        {!readOnly && <button className="icon" title="New sheet" onClick={addSheet}><Plus size={14} /></button>}
        {!readOnly && <button className="icon" title="Upload sheet (.csv, .tsv, .xlsx)" onClick={() => fileRef.current.click()}><Upload size={14} /></button>}
        {!readOnly && uploadInput}
        <span className="grow" />
        <button className="icon" title="Download as CSV" onClick={download}><Download size={14} /></button>
        {!readOnly && <button className="icon danger" title="Delete sheet" onClick={removeSheet}><Trash2 size={14} /></button>}
      </div>
      <div className="formula">
        <b>{sel ? `${colName(sel[1])}${sel[0] + 1}` : ''}</b>
        <input value={raw} disabled={!sel || readOnly} placeholder={readOnly ? '' : 'Select a cell. Try =SUM(B1:B5)'} onChange={e => sel && setCell(sel[0], sel[1], e.target.value)} />
      </div>
      <div className="sheet-wrap" tabIndex={0} onKeyDown={onKey}>
        <table className="sheet">
          <thead><tr><th />{sheet.cells[0].map((_, c) => <th key={c} onContextMenu={e => { if (!readOnly) { e.preventDefault(); delCol(c) } }} title={readOnly ? '' : 'Right-click to delete column'}>{colName(c)}</th>)}</tr></thead>
          <tbody>
            {sheet.cells.map((row, r) => (
              <tr key={r}>
                <th onContextMenu={e => { if (!readOnly) { e.preventDefault(); delRow(r) } }} title={readOnly ? '' : 'Right-click to delete row'}>{r + 1}</th>
                {row.map((_, c) => {
                  const on = sel?.[0] === r && sel?.[1] === c, v = shown[r][c]
                  return (
                    <td key={c} className={`${on ? 'on' : ''} ${v !== '' && Number.isFinite(+v) ? 'num' : ''}`} onMouseDown={() => { if (!on) { setSel([r, c]); setEditing(false) } }} onDoubleClick={() => !readOnly && setEditing(true)}>
                      {on && editing
                        ? <input autoFocus value={sheet.cells[r][c]} onChange={e => setCell(r, c, e.target.value)}
                            onBlur={() => setEditing(false)}
                            onKeyDown={e => { if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); setEditing(false); setSel([Math.min(sheet.cells.length - 1, r + (e.key === 'Enter')), Math.min(row.length - 1, c + (e.key === 'Tab'))]); e.currentTarget.closest('.sheet-wrap').focus() } if (e.key === 'Escape') { setEditing(false); e.currentTarget.closest('.sheet-wrap').focus() } }} />
                        : v}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!readOnly && <div className="row gap8 sheet-actions">
        <button className="btn sm" onClick={addRow}><Plus size={13} />Row</button>
        <button className="btn sm" onClick={addCol}><Plus size={13} />Column</button>
        <span className="muted small">Type to edit, Enter to confirm, arrows to move. Right-click a row or column header to delete it.</span>
      </div>}
    </div>
  )
}
