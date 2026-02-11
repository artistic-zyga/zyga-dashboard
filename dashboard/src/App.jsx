import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API = import.meta.env.VITE_API_BASE || 'http://localhost:5000/api'
const COLUMNS = [
  { key: 'inbox', label: 'Inbox' },
  { key: 'in-progress', label: 'In Progress' },
  { key: 'review', label: 'Review' },
  { key: 'done', label: 'Done' },
]

export default function App() {
  const [state, setState] = useState(null)
  const [tasks, setTasks] = useState([])
  const [memories, setMemories] = useState([])
  const [conversations, setConversations] = useState([])
  const [goals, setGoals] = useState([])
  const [selectedConversation, setSelectedConversation] = useState(null)
  const [messages, setMessages] = useState([])

  const [taskTitle, setTaskTitle] = useState('')
  const [taskDesc, setTaskDesc] = useState('')
  const [memorySearch, setMemorySearch] = useState('')
  const [chatDraft, setChatDraft] = useState('')
  const [newMemory, setNewMemory] = useState({ memory_type: 'session', title: '', content: '' })

  const fetchMemories = async (q = '') => {
    const url = q ? `${API}/memories?q=${encodeURIComponent(q)}` : `${API}/memories`
    setMemories(await fetch(url).then((r) => r.json()))
  }

  const refresh = async () => {
    const [s, t, c, g] = await Promise.all([
      fetch(`${API}/state`).then((r) => r.json()),
      fetch(`${API}/tasks`).then((r) => r.json()),
      fetch(`${API}/conversations`).then((r) => r.json()),
      fetch(`${API}/goals`).then((r) => r.json()),
    ])
    setState(s)
    setTasks(t)
    setConversations(c)
    setGoals(g)
    fetchMemories(memorySearch)
    if (!selectedConversation && c[0]) setSelectedConversation(c[0])
  }

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 20000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!selectedConversation) return
    fetch(`${API}/conversations/${selectedConversation.id}/messages`)
      .then((r) => r.json())
      .then(setMessages)
  }, [selectedConversation])

  const tasksByColumn = useMemo(() => {
    const groups = Object.fromEntries(COLUMNS.map((c) => [c.key, []]))
    tasks.forEach((task) => groups[groups[task.status] ? task.status : 'inbox'].push(task))
    return groups
  }, [tasks])

  const addTask = async (e) => {
    e.preventDefault()
    if (!taskTitle.trim()) return
    await fetch(`${API}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: taskTitle.trim(), description: taskDesc.trim() }),
    })
    setTaskTitle('')
    setTaskDesc('')
    refresh()
  }

  const onDropTask = async (task, status) => {
    await fetch(`${API}/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    refresh()
  }

  const saveMemory = async (e) => {
    e.preventDefault()
    if (!newMemory.title.trim() || !newMemory.content.trim()) return
    await fetch(`${API}/memories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newMemory, title: newMemory.title.trim(), content: newMemory.content.trim() }),
    })
    setNewMemory({ memory_type: 'session', title: '', content: '' })
    fetchMemories(memorySearch)
  }

  const setMode = async (mode) => {
    await fetch(`${API}/state`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, status_note: mode === 'working' ? 'Heads down building' : 'Ready for next task' }),
    })
    refresh()
  }

  const sendMessage = async () => {
    if (!chatDraft.trim() || !selectedConversation) return
    await fetch(`${API}/conversations/${selectedConversation.id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'user', content: chatDraft.trim() }),
    })
    setChatDraft('')
    refresh()
  }

  const createTaskFromMessage = async (m) => {
    if (!selectedConversation) return
    await fetch(`${API}/conversations/${selectedConversation.id}/task-from-message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: m.content, priority: 'medium' }),
    })
    refresh()
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1>Zyga ⚡</h1>
        <p className="sub">Jeswin’s mission dashboard</p>
        <section>
          <h3>Conversations</h3>
          {conversations.map((c) => (
            <button key={c.id} className={`card convo ${selectedConversation?.id === c.id ? 'active' : ''}`} onClick={() => setSelectedConversation(c)}>
              <strong>{c.title}</strong>
              <span>{c.channel}</span>
              <p>{c.preview}</p>
            </button>
          ))}
        </section>
      </aside>

      <main className="main">
        <header className="top">
          <div>
            <h2>Mission Control</h2>
            <p>Functionality-first build with session memory + kanban + thread tracking.</p>
          </div>
          {state && (
            <div className={`presence ${state.mode}`}>
              <span className="emoji">{state.emoji}</span>
              <div>
                <strong>{state.mode === 'working' ? 'Working' : 'Idle'}</strong>
                <p>{state.status_note}</p>
              </div>
            </div>
          )}
        </header>

        <section className="controls">
          <button onClick={() => setMode('working')}>Set Working</button>
          <button onClick={() => setMode('idle')}>Set Idle</button>
        </section>

        <section className="panel">
          <h3>Kanban (Drag & Drop)</h3>
          <form className="task-form" onSubmit={addTask}>
            <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Add a task" />
            <input value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)} placeholder="Short description" />
            <button type="submit">Add</button>
          </form>

          <div className="kanban">
            {COLUMNS.map((col) => (
              <div key={col.key} className="column" onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDropTask(JSON.parse(e.dataTransfer.getData('task')), col.key)}>
                <h4>{col.label}</h4>
                {(tasksByColumn[col.key] || []).map((task) => (
                  <div key={task.id} className="card" draggable onDragStart={(e) => e.dataTransfer.setData('task', JSON.stringify(task))}>
                    <strong>{task.title}</strong>
                    <p>{task.description}</p>
                    <small>{task.priority}</small>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="panel split">
          <div>
            <h3>Thread Viewer</h3>
            <div className="thread-box">
              {messages.map((m) => (
                <div key={m.id} className={`msg ${m.role}`}>
                  <strong>{m.role}</strong>
                  <p>{m.content}</p>
                  <button onClick={() => createTaskFromMessage(m)}>Create task</button>
                </div>
              ))}
            </div>
            <div className="row" style={{ gap: '.5rem' }}>
              <input value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} placeholder="Add note to this thread..." />
              <button onClick={sendMessage}>Save</button>
            </div>
          </div>

          <div>
            <h3>Memory Vault</h3>
            <div className="row" style={{ marginBottom: '.5rem', gap: '.5rem' }}>
              <input value={memorySearch} onChange={(e) => setMemorySearch(e.target.value)} placeholder="Search memory" />
              <button onClick={() => fetchMemories(memorySearch)}>Find</button>
            </div>
            <form className="memory-form" onSubmit={saveMemory}>
              <select value={newMemory.memory_type} onChange={(e) => setNewMemory((prev) => ({ ...prev, memory_type: e.target.value }))}>
                <option value="session">Session</option>
                <option value="profile">Jeswin Profile</option>
                <option value="identity">Zyga Identity</option>
                <option value="goal">Goal Memory</option>
              </select>
              <input value={newMemory.title} onChange={(e) => setNewMemory((prev) => ({ ...prev, title: e.target.value }))} placeholder="Memory title" />
              <textarea value={newMemory.content} onChange={(e) => setNewMemory((prev) => ({ ...prev, content: e.target.value }))} placeholder="Write what should be remembered..." />
              <button type="submit">Save Memory</button>
            </form>
            <div className="memory-list">
              {memories.map((m) => (
                <article className="card" key={m.id}>
                  <small>{m.memory_type}</small>
                  <strong>{m.title}</strong>
                  <p>{m.content}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="panel">
          <h3>Goal Progress</h3>
          <div className="goals">
            {goals.map((g) => (
              <div key={g.id} className="card">
                <strong>{g.name}</strong>
                <div className="meter"><span style={{ width: `${Math.max(0, Math.min(100, g.progress))}%` }} /></div>
                <p>{g.progress}% · {g.notes}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
