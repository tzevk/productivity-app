// Turns a page into a simple document model, then into Word, Excel, CSV, Markdown, JSON or PDF.
// doc = { title, subtitle?, sections: [{ heading?, text?: string[], table?: { columns: string[], rows: any[][] } }] }

const slug = s => (s || 'orbit').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const stamp = () => new Date().toISOString().slice(0, 10)
const save = (blob, name) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
const cell = v => (v == null ? '' : Array.isArray(v) ? v.join(', ') : String(v))

export const FORMATS = [
  { id: 'docx', label: 'Word', ext: 'docx' },
  { id: 'xlsx', label: 'Excel', ext: 'xlsx' },
  { id: 'pdf', label: 'PDF', ext: 'pdf' },
  { id: 'csv', label: 'CSV', ext: 'csv' },
  { id: 'md', label: 'Markdown', ext: 'md' },
  { id: 'json', label: 'JSON', ext: 'json' },
]

export async function exportDoc(doc, format) {
  const name = `${slug(doc.title)}-${stamp()}`
  if (format === 'json') return save(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }), `${name}.json`)
  if (format === 'md') return save(new Blob([toMarkdown(doc)], { type: 'text/markdown' }), `${name}.md`)
  if (format === 'csv') return save(new Blob(['\ufeff' + toCSV(doc)], { type: 'text/csv' }), `${name}.csv`)
  if (format === 'pdf') return printDoc(doc)
  if (format === 'docx') return save(await toDocx(doc), `${name}.docx`)
  if (format === 'xlsx') return save(await toXlsx(doc), `${name}.xlsx`)
}

function toMarkdown(doc) {
  const out = [`# ${doc.title}`, doc.subtitle ? `_${doc.subtitle}_` : '', '']
  for (const s of doc.sections) {
    if (s.heading) out.push(`## ${s.heading}`, '')
    for (const p of s.text || []) out.push(p, '')
    if (s.table) {
      out.push(`| ${s.table.columns.join(' | ')} |`, `| ${s.table.columns.map(() => '---').join(' | ')} |`)
      for (const r of s.table.rows) out.push(`| ${r.map(v => cell(v).replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ')} |`)
      out.push('')
    }
  }
  return out.join('\n')
}

function toCSV(doc) {
  const esc = v => { const s = cell(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  const tables = doc.sections.filter(s => s.table)
  if (!tables.length) return ['Section,Text', ...doc.sections.flatMap(s => (s.text || []).map(t => `${esc(s.heading || '')},${esc(t)}`))].join('\n')
  return tables.map(s => [s.heading ? esc(s.heading) : null, s.table.columns.map(esc).join(','), ...s.table.rows.map(r => r.map(esc).join(','))]
    .filter(x => x != null).join('\n')).join('\n\n')
}

async function toDocx(doc) {
  const { Document, Packer, Paragraph, HeadingLevel, Table, TableRow, TableCell, TextRun, WidthType, BorderStyle } = await import('docx')
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'D9CFC0' }
  const borders = { top: border, bottom: border, left: border, right: border }
  const children = [new Paragraph({ text: doc.title, heading: HeadingLevel.TITLE })]
  if (doc.subtitle) children.push(new Paragraph({ children: [new TextRun({ text: doc.subtitle, italics: true, color: '8B8073' })] }))
  for (const s of doc.sections) {
    if (s.heading) children.push(new Paragraph({ text: s.heading, heading: HeadingLevel.HEADING_2, spacing: { before: 280 } }))
    for (const p of s.text || []) children.push(...String(p).split('\n').map(line => new Paragraph({ text: line, spacing: { after: 80 } })))
    if (s.table?.rows.length) {
      const row = (vals, header) => new TableRow({ tableHeader: header, children: vals.map(v => new TableCell({ borders,
        shading: header ? { fill: 'F0E8D9' } : undefined,
        children: [new Paragraph({ children: [new TextRun({ text: cell(v), bold: header, size: 20 })] })] })) })
      children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [row(s.table.columns, true), ...s.table.rows.map(r => row(r, false))] }))
    }
  }
  return Packer.toBlob(new Document({ creator: 'Orbit', title: doc.title,
    styles: { default: { document: { run: { font: 'Georgia', size: 22 } } } }, sections: [{ children }] }))
}

async function toXlsx(doc) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const sheets = [], data = [], names = []
  const tables = doc.sections.filter(s => s.table)
  tables.forEach((s, i) => {
    data.push([s.table.columns.map(c => ({ value: c, fontWeight: 'bold', backgroundColor: '#F0E8D9' })),
      ...s.table.rows.map(r => r.map(v => ({ value: cell(v), wrap: true })))])
    names.push((s.heading || `Sheet ${i + 1}`).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))
    sheets.push(s.table.columns.map(c => ({ width: Math.min(60, Math.max(12, c.length + 4)) })))
  })
  const prose = doc.sections.filter(s => s.text?.length)
  if (prose.length || !tables.length) {
    data.push([[{ value: 'Section', fontWeight: 'bold', backgroundColor: '#F0E8D9' }, { value: 'Text', fontWeight: 'bold', backgroundColor: '#F0E8D9' }],
      ...prose.flatMap(s => s.text.map(t => [{ value: s.heading || '' }, { value: String(t), wrap: true }]))])
    names.push(tables.length ? 'Notes' : doc.title.slice(0, 31)); sheets.push([{ width: 28 }, { width: 90 }])
  }
  const used = new Set()
  const unique = n => { let x = n || 'Sheet', i = 2; while (used.has(x)) x = `${n.slice(0, 28)} ${i++}`; used.add(x); return x }
  return writeXlsxFile(data.map((d, i) => ({ sheet: unique(names[i]), data: d, columns: sheets[i], stickyRowsCount: 1 }))).toBlob()
}

function printDoc(doc) {
  const esc = s => cell(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
  const body = doc.sections.map(s => `${s.heading ? `<h2>${esc(s.heading)}</h2>` : ''}${(s.text || []).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}${s.table
    ? `<table><tr>${s.table.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${s.table.rows.map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>` : ''}`).join('')
  const w = window.open('', '_blank')
  w.document.write(`<!doctype html><title>${esc(doc.title)}</title><style>
    body{font-family:Georgia,serif;color:#2b2622;max-width:760px;margin:40px auto;padding:0 24px;line-height:1.6}
    h1{font-weight:400;font-size:32px;margin-bottom:4px}.sub{color:#8b8073;font-style:italic}h2{font-weight:400;margin-top:32px;border-bottom:1px solid #e6dccb;padding-bottom:4px}
    table{border-collapse:collapse;width:100%;font:13px system-ui,sans-serif}th,td{border:1px solid #e6dccb;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f0e8d9}
  </style><h1>${esc(doc.title)}</h1>${doc.subtitle ? `<p class="sub">${esc(doc.subtitle)}</p>` : ''}${body}`)
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300)
}
