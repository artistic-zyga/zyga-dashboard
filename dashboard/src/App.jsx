import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API = import.meta.env.VITE_API_BASE || 'http://localhost:5000/api'
const KANBAN = ['backlog', 'to-do', 'in-progress', 'review', 'done']

const badgeClass = (s) => ({ working: 'ok', idle: 'warn', sleeping: 'sleep', offline: 'bad' }[s] || 'warn')

export default function App() {
  const [tab, setTab] = useState('overview')
  const [state, setState] = useState(null)
  const [tasks, setTasks] = useState([])
  const [activity, setActivity] = useState([])
  const [notes, setNotes] = useState([])
  const [deliverables, setDeliverables] = useState([])
  const [conversations, setConversations] = useState([])
  const [selectedConversation, setSelectedConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [memories, setMemories] = useState([])

  const [quickTask, setQuickTask] = useState('')
  const [noteDraft, setNoteDraft] = useState('')
  const [deliverableDraft, setDeliverableDraft] = useState({ title: '', path_or_url: '', kind: 'report' })

  const fetchAll = async () => {
    const [s, t, a, n, d, c, m] = await Promise.all([
      fetch(`${API}/state`).then((r) => r.json()),
      fetch(`${API}/tasks`).then((r) => r.json()),
      fetch(`${API}/activity`).then((r) => r.json()),
      fetch(`${API}/notes`).then((r) => r.json()),
      fetch(`${API}/deliverables`).then((r) => r.json()),
      fetch(`${API}/conversations`).then((r) => r.json()),
      fetch(`${API}/memories`).then((r) => r.json()),
    ])
    setState(s)
    setTasks(t)
    setActivity(a)
    setNotes(n)
    setDeliverables(d)
    setConversations(c)
    setMemories(m)
    if (!selectedConversation && c[0]) setSelectedConversation(c[0])
  }

  useEffect(() => {
    fetchAll()
    const timer = setInterval(fetchAll, 20000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!selectedConversation) return
    fetch(`${API}/conversations/${selectedConversation.id}/messages`).then((r) => r.json()).then(setMessages)
  }, [selectedConversation])

  const grouped = useMemo(() => {
    const out = Object.fromEntries(KANBAN.map((k) => [k, []]))
    tasks.forEach((t) => out[out[t.status] ? t.status : 'backlog'].push(t))
    return out
  }, [tasks])

  const addTask = async () => {
    if (!quickTask.trim()) return
    await fetch(`${API}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: quickTask.trim(), status: 'to-do', priority: 'high', created_by: 'Jeswin' }),
    })
    await fetch(`${API}/activity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action_type: 'task_created', summary: `Jeswin added task: ${quickTask.trim()}`, severity: 'info' }),
    })
    setQuickTask('')
    fetchAll()
  }

  const moveTask = async (task, status) => {
    await fetch(`${API}/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    await fetch(`${API}/activity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action_type: 'task_updated', summary: `${task.task_code || task.id} moved to ${status}`, severity: 'success' }),
    })
    fetchAll()
  }

  const postNote = async () => {
    if (!noteDraft.trim()) return
    await fetch(`${API}/notes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: noteDraft.trim() }) })
    setNoteDraft('')
    fetchAll()
  }

  const markNote = async (id, status) => {
    await fetch(`${API}/notes/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) })
    fetchAll()
  }

  const addDeliverable = async () => {
    if (!deliverableDraft.title.trim() || !deliverableDraft.path_or_url.trim()) return
    await fetch(`${API}/deliverables`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(deliverableDraft),
    })
    setDeliverableDraft({ title: '', path_or_url: '', kind: 'report' })
    fetchAll()
  }

  return (
    <div className='layout'>
      <aside className='sidebar'>
        <h1>Zyga ⚡</h1>
        <p className='sub'>Command Dashboard</p>
        <div className='tablist'>
          {['overview', 'kanban', 'activity', 'notes', 'deliverables', 'chat', 'memory'].map((t) => (
            <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
      </aside>

      <main className='main'>
        {state && (
          <section className='panel status'>
            <div className={`status-badge ${badgeClass(state.status)}`}>{state.status?.toUpperCase()}</div>
            <div><b>Current Task:</b> {state.current_task || '—'}</div>
            <div><b>Heartbeat:</b> {state.last_heartbeat || '—'}</div>
            <div><b>Model:</b> {state.model} · <b>Tokens:</b> {state.tokens_used} · <b>Cost:</b> ${state.estimated_cost}</div>
            <div><b>Uptime Since:</b> {state.uptime_since || '—'}</div>
            <div><b>Sub-agents:</b> {(state.sub_agents || []).map((s) => `${s.name}: ${s.task}`).join(' | ') || 'none'}</div>
          </section>
        )}

        {tab === 'overview' && (
          <section className='grid2'>
            <section className='panel'>
              <h3>Quick Add Task</h3>
              <div className='row'><input value={quickTask} onChange={(e) => setQuickTask(e.target.value)} placeholder='Add high-priority task...' /><button onClick={addTask}>Add</button></div>
            </section>
            <section className='panel'>
              <h3>Recent Activity</h3>
              {activity.slice(0, 6).map((a) => <div key={a.id} className={`log ${a.severity}`}>{a.timestamp} · {a.summary}</div>)}
            </section>
          </section>
        )}

        {tab === 'kanban' && (
          <section className='panel'>
            <h3>Kanban Board</h3>
            <div className='kanban'>
              {KANBAN.map((col) => (
                <div key={col} className='column' onDragOver={(e) => e.preventDefault()} onDrop={(e) => moveTask(JSON.parse(e.dataTransfer.getData('task')), col)}>
                  <h4>{col}</h4>
                  {grouped[col].map((task) => (
                    <article key={task.id} className='card' draggable onDragStart={(e) => e.dataTransfer.setData('task', JSON.stringify(task))}>
                      <strong>{task.task_code || task.id} · {task.title}</strong>
                      <p>{task.description}</p>
                      <small>{task.priority} · {task.category} · by {task.created_by}</small>
                    </article>
                  ))}
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === 'activity' && (
          <section className='panel'>
            <h3>Activity Log</h3>
            {activity.map((a) => (
              <details key={a.id} className={`log ${a.severity}`}>
                <summary>{a.timestamp} · {a.action_type} · {a.summary}</summary>
                <p>{a.details || 'No additional details.'}</p>
              </details>
            ))}
          </section>
        )}

        {tab === 'notes' && (
          <section className='panel'>
            <h3>Notes (Human → AI)</h3>
            <div className='row'><textarea value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder='Drop note for Zyga...' /><button onClick={postNote}>Save Note</button></div>
            {notes.map((n) => (
              <article key={n.id} className='card'>
                <p>{n.content}</p>
                <small>{n.status} · {n.created_at}</small>
                <div className='row'>
                  <button onClick={() => markNote(n.id, 'seen')}>Mark seen</button>
                  <button onClick={() => markNote(n.id, 'actioned')}>Mark actioned</button>
                </div>
              </article>
            ))}
          </section>
        )}

        {tab === 'deliverables' && (
          <section className='panel'>
            <h3>Deliverables / Docs</h3>
            <div className='row'>
              <input placeholder='Title' value={deliverableDraft.title} onChange={(e) => setDeliverableDraft((d) => ({ ...d, title: e.target.value }))} />
              <input placeholder='Path or URL' value={deliverableDraft.path_or_url} onChange={(e) => setDeliverableDraft((d) => ({ ...d, path_or_url: e.target.value }))} />
              <button onClick={addDeliverable}>Add</button>
            </div>
            {deliverables.map((d) => <div key={d.id} className='card'><b>{d.title}</b><p>{d.path_or_url}</p><small>{d.kind} · {d.tags}</small></div>)}
          </section>
        )}

        {tab === 'chat' && (
          <section className='grid2'>
            <section className='panel'>
              <h3>Conversations</h3>
              {conversations.map((c) => <button key={c.id} className={`card convo ${selectedConversation?.id === c.id ? 'active' : ''}`} onClick={() => setSelectedConversation(c)}><b>{c.title}</b><p>{c.preview}</p></button>)}
            </section>
            <section className='panel'>
              <h3>Thread</h3>
              {messages.map((m) => <div key={m.id} className={`msg ${m.role}`}><b>{m.role}</b><p>{m.content}</p></div>)}
            </section>
          </section>
        )}

        {tab === 'memory' && (
          <section className='panel'>
            <h3>Memory Store</h3>
            {memories.map((m) => <article key={m.id} className='card'><small>{m.memory_type}</small><b>{m.title}</b><p>{m.content}</p></article>)}
          </section>
        )}
      </main>
    </div>
  )
}
