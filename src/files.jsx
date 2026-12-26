import { useEffect, useMemo, useRef, useState } from 'react'
import { Upload, Download, Trash2, FileText, Loader2, Paperclip, Folder, FolderPlus, FolderInput, Pencil, ChevronRight } from 'lucide-react'
import { api } from './lib'
import { notify, ask, askText } from './toast'

const MAX = 3 * 1024 * 1024
const size = n => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`
const toBase64 = file => new Promise((ok, fail) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result).split(',')[1] || '')
  r.onerror = () => fail(r.error); r.readAsDataURL(file)
})

export function ProjectFiles({ project, readOnly }) {
  const [files, setFiles] = useState(null)
  const [folders, setFolders] = useState([])
  const [open, setOpen] = useState(null) // id of the open folder, null at the top level
  const [busy, setBusy] = useState(0)
  const [drag, setDrag] = useState(false)
  const input = useRef()

  useEffect(() => {
    setFiles(null)
    Promise.all([api(`files?projectId=${project.id}`), api(`files?action=folders&projectId=${project.id}`)])
      .then(([f, d]) => { setFolders(d); setFiles(f) }).catch(e => { setFiles([]); notify('Could not load files', 'error', e.message) })
  }, [project.id])

  // Folder chain from the top level down to `id`.
  const pathTo = id => { const p = []; for (let f = folders.find(x => x.id === id); f; f = folders.find(x => x.id === f.parentId)) p.unshift(f); return p }
  const here = pathTo(open)
  const inside = folders.filter(f => f.parentId === open).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  const shown = (files || []).filter(f => f.folderId === open)
  const places = useMemo(() => folders.map(f => ({ id: f.id, label: pathTo(f.id).map(x => x.name).join(' / ') }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })), [folders])
  const count = id => {
    const n = files.filter(f => f.folderId === id).length + folders.filter(f => f.parentId === id).length
    return n ? `${n} item${n === 1 ? '' : 's'}` : 'Empty'
  }

  const addFolder = async () => {
    const name = await askText('Name the folder', { placeholder: 'e.g. Drawings' })
    if (!name) return
    try { const saved = await api('files?action=folders', { method: 'POST', body: { projectId: project.id, parentId: open, name } }); setFolders(x => [...x, saved]) }
    catch (e) { notify('Could not create the folder', 'error', e.message) }
  }
  const renameFolder = async f => {
    const name = await askText('Rename folder', { value: f.name, yes: 'Rename' })
    if (!name || name === f.name) return
    try { const saved = await api(`files?action=folders&id=${f.id}`, { method: 'PATCH', body: { name } }); setFolders(x => x.map(y => y.id === f.id ? saved : y)) }
    catch (e) { notify('Could not rename the folder', 'error', e.message) }
  }
  const removeFolder = async f => {
    if (!(await ask(`Delete the folder "${f.name}"?`, { detail: 'Anything inside moves up a level. No files are deleted.' }))) return
    try {
      await api(`files?action=folders&id=${f.id}`, { method: 'DELETE' })
      setFiles(x => x.map(y => y.folderId === f.id ? { ...y, folderId: f.parentId } : y))
      setFolders(x => x.filter(y => y.id !== f.id).map(y => y.parentId === f.id ? { ...y, parentId: f.parentId } : y))
    } catch (e) { notify('Could not delete the folder', 'error', e.message) }
  }
  const move = async (f, folderId) => {
    try {
      const saved = await api(`files?id=${f.id}`, { method: 'PATCH', body: { folderId } })
      setFiles(x => x.map(y => y.id === f.id ? saved : y))
      notify('File moved', 'success', folderId ? places.find(p => p.id === folderId)?.label : 'All files')
    } catch (e) { notify('Could not move the file', 'error', e.message) }
  }

  const upload = async list => {
    for (const f of list) {
      if (f.size > MAX) { notify(`${f.name} is too large`, 'error', 'Files must be under 3 MB'); continue }
      setBusy(b => b + 1)
      try {
        const saved = await api('files', { method: 'POST', body: { projectId: project.id, folderId: open, name: f.name, type: f.type, data: await toBase64(f) } })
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
      <div className="files-bar">
        <nav className="crumbs" aria-label="Folder">
          {open ? <button onClick={() => setOpen(null)}>All files</button> : <b>All files</b>}
          {here.map(f => (
            <span key={f.id}><ChevronRight size={13} />{f.id === open ? <b>{f.name}</b> : <button onClick={() => setOpen(f.id)}>{f.name}</button>}</span>
          ))}
        </nav>
        {!readOnly && files && <button className="btn sm" onClick={addFolder}><FolderPlus size={14} />New folder</button>}
      </div>
      {!readOnly && (
        <div className={`dropzone ${drag ? 'on' : ''}`} onClick={() => input.current.click()}
          onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); upload([...e.dataTransfer.files]) }}>
          {busy ? <Loader2 size={18} className="spin" /> : <Upload size={18} />}
          <span>{busy ? 'Uploading…' : <>Drop files {open ? `into ${here.at(-1)?.name}` : 'here'} or <b>browse</b></>}</span>
          <span className="muted small">Up to 3 MB each</span>
          <input ref={input} type="file" multiple hidden onChange={e => { upload([...e.target.files]); e.target.value = '' }} />
        </div>
      )}
      {files === null ? <p className="muted small">Loading files…</p>
        : !shown.length && !inside.length ? <p className="muted small files-empty"><Paperclip size={13} />{open ? 'This folder is empty.' : 'No files yet.'}</p>
        : <ul className="file-list">
          {inside.map(f => (
            <li key={f.id} className="folder">
              <Folder size={16} />
              <button className="grow" onClick={() => setOpen(f.id)}>{f.name}</button>
              <span className="muted small">{count(f.id)}</span>
              {!readOnly && <button className="icon" title="Rename folder" onClick={() => renameFolder(f)}><Pencil size={14} /></button>}
              {!readOnly && <button className="icon danger" title="Delete folder" onClick={() => removeFolder(f)}><Trash2 size={15} /></button>}
            </li>
          ))}
          {shown.map(f => (
            <li key={f.id}>
              <FileText size={16} />
              <a className="grow" href={`/api/files?id=${f.id}`} target="_blank" rel="noreferrer">{f.name}</a>
              <span className="muted small">{size(f.size)} · {new Date(f.createdAt).toLocaleDateString()}</span>
              <a className="icon" href={`/api/files?id=${f.id}&download=1`} title="Download"><Download size={15} /></a>
              {!readOnly && folders.length > 0 && (
                <label className="icon file-move" title="Move to folder"><FolderInput size={15} />
                  <select value={f.folderId || ''} onChange={e => move(f, e.target.value || null)} aria-label={`Move ${f.name} to folder`}>
                    <option value="">All files</option>
                    {places.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </label>
              )}
              {!readOnly && <button className="icon danger" title="Delete" onClick={() => remove(f)}><Trash2 size={15} /></button>}
            </li>
          ))}
        </ul>}
    </div>
  )
}
