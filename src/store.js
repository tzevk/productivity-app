import { useCallback, useEffect, useState } from 'react'
import { api } from './lib'
import { notify } from './toast'

// Who can see my calendar, and the calendars other people share with me. `sharedWith` is null until loaded.
export function useCalendars(active) {
  const [state, setState] = useState({ sharedWith: null, calendars: [] })
  useEffect(() => {
    if (active) api('tasks?action=calendar').then(setState).catch(e => notify('Could not load shared calendars', 'error', e.message))
  }, [active])
  const share = async ids => {
    const { sharedWith } = await api('tasks?action=calendar', { method: 'PATCH', body: { sharedWith: ids } })
    setState(s => ({ ...s, sharedWith }))
  }
  return { ...state, share }
}

// All data for the signed-in user, with optimistic updates.
export function useWorkspace(user) {
  const [projects, setProjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [shared, setShared] = useState({ projects: [], tasks: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    const [p, t] = await Promise.all([api('projects'), api('tasks')])
    // Projects other people shared with me arrive flagged; keep them apart so my own lists stay mine.
    setProjects(p.filter(x => !x.shared)); setTasks(t.filter(x => !x.readOnly))
    setShared({ projects: p.filter(x => x.shared), tasks: t.filter(x => x.readOnly) }); setLoading(false)
  }, [])
  useEffect(() => { if (user) load().catch(e => { setLoading(false); notify('Could not load your workspace', 'error', e.message) }) }, [user, load])

  const fail = (e, rollback) => { rollback(); notify('Your change was not saved', 'error', e.message) }

  const addTask = async data => {
    const temp = { id: `tmp-${Date.now()}`, status: 'todo', priority: 'medium', tags: [], subtasks: [], notes: '', due: null, ...data }
    setTasks(t => [temp, ...t])
    try { const saved = await api('tasks', { method: 'POST', body: data }); setTasks(t => t.map(x => (x.id === temp.id ? saved : x))) }
    catch (e) { fail(e, () => setTasks(t => t.filter(x => x.id !== temp.id))) }
  }
  const updateTask = async (id, patch) => {
    if (patch.due === null) patch = { ...patch, time: null }
    const before = tasks.find(t => t.id === id)
    const extra = patch.status === 'done' ? { completedAt: new Date().toISOString() } : patch.status ? { completedAt: null } : {}
    setTasks(t => t.map(x => (x.id === id ? { ...x, ...patch, ...extra } : x)))
    try { await api(`tasks?id=${id}`, { method: 'PATCH', body: patch }) }
    catch (e) { fail(e, () => setTasks(t => t.map(x => (x.id === id ? before : x)))) }
  }
  const deleteTask = async id => {
    const before = tasks
    setTasks(t => t.filter(x => x.id !== id))
    try { await api(`tasks?id=${id}`, { method: 'DELETE' }) } catch (e) { fail(e, () => setTasks(before)) }
  }
  const addProject = async data => {
    const saved = await api('projects', { method: 'POST', body: data })
    setProjects(p => [...p, saved]); return saved
  }
  const updateProject = async (id, patch) => {
    setProjects(p => p.map(x => (x.id === id ? { ...x, ...patch } : x)))
    try { await api(`projects?id=${id}`, { method: 'PATCH', body: patch }) } catch (e) { notify('Your change was not saved', 'error', e.message) }
  }
  const deleteProject = async id => {
    setProjects(p => p.filter(x => x.id !== id)); setTasks(t => t.filter(x => x.projectId !== id))
    await api(`projects?id=${id}`, { method: 'DELETE' })
  }
  const importAll = async payload => { await api('tasks?action=import', { method: 'POST', body: payload }); await load() }

  return { projects, tasks, shared, reload: load, loading, error, addTask, updateTask, deleteTask, addProject, updateProject, deleteProject, importAll }
}
