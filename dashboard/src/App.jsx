import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API = import.meta.env.VITE_API_BASE || 'http://localhost:5000/api'
const KANBAN = ['backlog', 'to-do', 'in-progress', 'review', 'done']
const PRIORITIES = ['critical', 'high', 'medium', 'low']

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
  const [taskCategory, setTaskCategory] = useState('general')
  const [taskPriority, setTaskPriority] = useState('high')
  const [taskFilters, setTaskFilters] = useState({ q: '', priority: 'all', category: 'all', creator: 'all' })
  const [activityFilters, setActivityFilters] = useState({ q: '', severity: 'all', action: 'all' })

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

  const filteredTasks = useMemo(() => tasks.filter((t) => {
    const textOk = !taskFilters.q || `${t.task_code || ''} ${t.title} ${t.description} ${t.status_notes || ''}`.toLowerCase().includes(taskFilters.q.toLowerCase())
    const pOk = taskFilters.priority === 'all' || t.priority === taskFilters.priority
    const cOk = taskFilters.category === 'all' || t.category === taskFilters.category
    const crOk = taskFilters.creator === 'all' || t.created_by === taskFilters.creator
    return textOk && pOk && cOk && crOk
  }), [tasks, taskFilters])

  const grouped = useMemo(() => {
    const out = Object.fromEntries(KANBAN.map((k) => [k, []]))
    filteredTasks.forEach((t) => out[out[t.status] ? t.status : 'backlog'].push(t))
    return out
  }, [filteredTasks])

  const filteredActivity = useMemo(() => activity.filter((a) => {
    const txt = `${a.action_type} ${a.summary} ${a.details || ''}`.toLowerCase()
    const qOk = !activityFilters.q || txt.includes(activityFilters.q.toLowerCase())
    const sOk = activityFilters.severity === 'all' || a.severity === activityFilters.severity
    const aOk = activityFilters.action === 'all' || a.action_type === activityFilters.action
    return qOk && sOk && aOk
  }), [activity, activityFilters])

  const categories = [...new Set(tasks.map((t) => t.category).filter(Boolean))]
  const creators = [...new Set(tasks.map((t) => t.created_by).filter(Boolean))]
  const actionTypes = [...new Set(activity.map((a) => a.action_type).filter(Boolean))]

  const addTask = async () => {
    if (!quickTask.trim()) return
    await fetch(`${API}/tasks`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: quickTask.trim(), status: 'to-do', priority: taskPriority, category: taskCategory, created_by: 'Jeswin' }),
    })
    await fetch(`${API}/activity`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action_type: 'task_created', summary: `Jeswin added task: ${quickTask.trim()}`, severity: 'info' }),
    })
    setQuickTask('')
    fetchAll()
  }

  const moveTask = async (task, status) => {
    await fetch(`${API}/tasks/${task.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) })
    await fetch(`${API}/activity`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action_type: 'task_updated', summary: `${task.task_code || task.id} moved to ${status}`, severity: 'success' }) })
    fetchAll()
  }

  const updateTaskField = async (task, patch) => {
    await fetch(`${API}/tasks/${task.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) })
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
    await fetch(`${API}/deliverables`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(deliverableDraft) })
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
          <>
            <section className='panel overview-hero'>
              <div>
                <p className='eyebrow'>Phase 1 Foundation</p>
                <h2>Zyga Design Token System</h2>
                <p className='subtle'>Approve this foundation first. Then we apply it across all 7 panels.</p>
              </div>
              <div className='hero-pills'>
                <span className='pill'>Glass Morphism</span>
                <span className='pill'>Electric Orange ⚡</span>
                <span className='pill'>Premium Dark Ops</span>
              </div>
            </section>

            <section className='grid2'>
              <section className='panel'>
                <h3>Color Palette</h3>
                <div className='token-grid'>
                  {[['Base-0', '#070b17'], ['Base-1', '#0a0a1a'], ['Base-2', '#0f1629'], ['Accent', '#ff6b35'], ['Accent Soft', '#ff946f'], ['Success', '#29d38c'], ['Warning', '#f6b73c'], ['Error', '#ff4f6e']].map(([label, hex]) => (
                    <div key={label} className='token-card'>
                      <div className='swatch' style={{ background: hex }} />
                      <b>{label}</b>
                      <small>{hex}</small>
                    </div>
                  ))}
                </div>
              </section>

              <section className='panel'>
                <h3>Typography Samples</h3>
                <p className='font-display'>Space Mono — Dashboard Display / Headings</p>
                <p className='font-body'>Outfit — Body copy, data labels, panel content for readability.</p>
                <div className='glass-demo'>
                  <strong>Glass Card Component</strong>
                  <p>Layered translucency + blur + soft border + depth shadow + hover lift.</p>
                </div>
              </section>
            </section>

            <section className='grid2'>
              <section className='panel'>
                <h3>Overview Checkpoint — Quick Add Task</h3>
                <div className='row'>
                  <input value={quickTask} onChange={(e) => setQuickTask(e.target.value)} placeholder='Add high-priority task...' />
                  <select value={taskPriority} onChange={(e) => setTaskPriority(e.target.value)}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
                  <input value={taskCategory} onChange={(e) => setTaskCategory(e.target.value)} placeholder='category' />
                  <button onClick={addTask}>Add</button>
                </div>
              </section>
              <section className='panel'>
                <h3>Overview Checkpoint — Activity Feed</h3>
                {filteredActivity.slice(0, 6).map((a) => <div key={a.id} className={`log ${a.severity}`}>{a.timestamp} · {a.summary}</div>)}
              </section>
            </section>
          </>
        )}

        {tab === 'kanban' && (
          <section className='panel'>
            <h3>Kanban Board</h3>
            <div className='row filters'>
              <input placeholder='Search tasks...' value={taskFilters.q} onChange={(e) => setTaskFilters((f) => ({ ...f, q: e.target.value }))} />
              <select value={taskFilters.priority} onChange={(e) => setTaskFilters((f) => ({ ...f, priority: e.target.value }))}><option value='all'>all priority</option>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
              <select value={taskFilters.category} onChange={(e) => setTaskFilters((f) => ({ ...f, category: e.target.value }))}><option value='all'>all category</option>{categories.map((c) => <option key={c}>{c}</option>)}</select>
              <select value={taskFilters.creator} onChange={(e) => setTaskFilters((f) => ({ ...f, creator: e.target.value }))}><option value='all'>all creator</option>{creators.map((c) => <option key={c}>{c}</option>)}</select>
            </div>
            <div className='kanban'>
              {KANBAN.map((col) => (
                <div key={col} className='column' onDragOver={(e) => e.preventDefault()} onDrop={(e) => moveTask(JSON.parse(e.dataTransfer.getData('task')), col)}>
                  <h4>{col}</h4>
                  {grouped[col].map((task) => (
                    <article key={task.id} className='card' draggable onDragStart={(e) => e.dataTransfer.setData('task', JSON.stringify(task))}>
                      <strong>{task.task_code || task.id} · {task.title}</strong>
                      <p>{task.description}</p>
                      <small>{task.priority} · {task.category} · by {task.created_by}</small>
                      <div className='row mini'>
                        <input placeholder='status note' defaultValue={task.status_notes || ''} onBlur={(e) => updateTaskField(task, { status_notes: e.target.value })} />
                      </div>
                      <div className='row mini'>
                        <select defaultValue={task.linked_deliverable || ''} onChange={(e) => updateTaskField(task, { linked_deliverable: e.target.value || null })}>
                          <option value=''>link deliverable</option>
                          {deliverables.map((d) => <option key={d.id} value={d.path_or_url}>{d.title}</option>)}
                        </select>
                      </div>
                      {task.linked_deliverable && <a href={task.linked_deliverable} target='_blank' rel='noreferrer'>open deliverable</a>}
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
            <div className='row filters'>
              <input placeholder='Search activity...' value={activityFilters.q} onChange={(e) => setActivityFilters((f) => ({ ...f, q: e.target.value }))} />
              <select value={activityFilters.severity} onChange={(e) => setActivityFilters((f) => ({ ...f, severity: e.target.value }))}><option value='all'>all severity</option>{['info', 'success', 'warning', 'error'].map((s) => <option key={s}>{s}</option>)}</select>
              <select value={activityFilters.action} onChange={(e) => setActivityFilters((f) => ({ ...f, action: e.target.value }))}><option value='all'>all actions</option>{actionTypes.map((a) => <option key={a}>{a}</option>)}</select>
            </div>
            {filteredActivity.map((a) => (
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
