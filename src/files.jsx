import { useEffect, useRef, useState } from 'react'
import { Upload, Download, Trash2, FileText, Loader2, Paperclip } from 'lucide-react'
import { api } from './lib'
import { notify, ask } from './toast'

const MAX = 3 * 1024 * 1024
const size = n => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`
const toBase64 = file => new Promise((ok, fail) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result).split(',')[1] || '')
  r.onerror = () => fail(r.error); r.readAsDataURL(file)
})

export function ProjectFiles({ project, readOnly }) {
  const [files, setFiles] = useState(null)
  const [busy, setBusy] = useState(0)
  const [drag, setDrag] = useState(false)
  const input = useRef()

  useEffect(() => {
    setFiles(null)
    api(`files?projectId=${project.id}`).then(setFiles).catch(e => { setFiles([]); notify('Could not load files', 'error', e.message) })
  }, [project.id])

  const upload = async list => {
    for (const f of list) {
      if (f.size > MAX) { notify(`${f.name} is too large`, 'error', 'Files must be under 3 MB'); continue }
      setBusy(b => b + 1)
      try {
        const saved = await api('files', { method: 'POST', body: { projectId: project.id, name: f.name, type: f.type, data: await toBase64(f) } })
        setFiles(x => [saved, ...(x || [])]); notify('File uploaded', 'success', f.name)
      } catch (e) { notify(`Could not upload ${f.name}`, 'error', e.message) }
      finally { setBusy(b => b - 1) }
    }
  }
  const remove = async f => {
    if (!(await ask(`Delete "${f.name}"?`))) return
    try { await api(`files?id=${f.id}`, { method: 'DELETE' }); setFiles(x => x.filter(y => y.id !== f.id)) }
    catch (e) { notify('Could not delete the file', 'error', e.message) }
  }

  return (
    <div className="files">
      {!readOnly && (
        <div className={`dropzone ${drag ? 'on' : ''}`} onClick={() => input.current.click()}
          onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); upload([...e.dataTransfer.files]) }}>
          {busy ? <Loader2 size={18} className="spin" /> : <Upload size={18} />}
          <span>{busy ? 'Uploading…' : <>Drop files here or <b>browse</b></>}</span>
          <span className="muted small">Up to 3 MB each</span>
          <input ref={input} type="file" multiple hidden onChange={e => { upload([...e.target.files]); e.target.value = '' }} />
        </div>
      )}
      {files === null ? <p className="muted small">Loading files…</p>
        : !files.length ? <p className="muted small files-empty"><Paperclip size={13} />No files yet.</p>
        : <ul className="file-list">
          {files.map(f => (
            <li key={f.id}>
              <FileText size={16} />
              <a className="grow" href={`/api/files?id=${f.id}`} target="_blank" rel="noreferrer">{f.name}</a>
              <span className="muted small">{size(f.size)} · {new Date(f.createdAt).toLocaleDateString()}</span>
              <a className="icon" href={`/api/files?id=${f.id}&download=1`} title="Download"><Download size={15} /></a>
              {!readOnly && <button className="icon danger" title="Delete" onClick={() => remove(f)}><Trash2 size={15} /></button>}
            </li>
          ))}
        </ul>}
    </div>
  )
}
