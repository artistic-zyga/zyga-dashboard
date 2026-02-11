import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API = 'http://localhost:500/api'
const COLUMNS = [
  { key: 'inbox', label: 'Inbox' },
  { key: 'in-progress', label: 'In Progress' },
  { key: 'review', label: 'Review' },
  { key: 'done', label: 'Done' },
]

function App() {
  const [state, setState] = useState(null)
  const [tasks, setTasks] = useState([])
  const [memories, setMemories] = useState([])
  const [conversations, setConversations] = useState([])
  const [goals, setGoals] = useState([])

  const [taskTitle, setTaskTitle] = useState('')
  const [taskDesc, setTaskDesc] = useState('')

  const [newMemory, setNewMemory] = useState({ memory_type: 'session', title: '', content: '' })

  const refresh = async () => {
    const [s, t, m, c, g] = await Promise.all([
      fetch(`${API}/state`).then((r) => r.json()),
      fetch(`${API}/tasks`).then((r) => r.json()),
      fetch(`${API}/memories`).then((r) => r.json()),
      fetch(`${API}/conversations`).then((r) => r.json()),
      fetch(`${API}/goals`).then((r) => r.json()),
    ])
    setState(s)
    setTasks(t)
    setMemories(m)
    setConversations(c)
    setGoals(g)
  }

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 20000)
    return () => clearInterval(id)
  }, [])

  const tasksByColumn = useMemo(() => {
    const groups = Object.fromEntries(COLUMNS.map((c) => [c.key, []]))
    tasks.forEach((task) => {
      const key = groups[task.status] ? task.status : 'inbox'
      groups[key].push(task)
    })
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

  const moveTask = async (task, dir) => {
    const index = COLUMNS.findIndex((c) => c.key === task.status)
    const next = COLUMNS[index + dir]
    if (!next) return
    await fetch(`${API}/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next.key }),
    })
    refresh()
  }

  const saveMemory = async (e) => {
    e.preventDefault()
    if (!newMemory.title.trim() || !newMemory.content.trim()) return
    await fetch(`${API}/memories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        memory_type: newMemory.memory_type,
        title: newMemory.title.trim(),
        content: newMemory.content.trim(),
      }),
    })
    setNewMemory({ memory_type: 'session', title: '', content: '' })
    refresh()
  }

  const setMode = async (mode) => {
    await fetch(`${API}/state`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, status_note: mode === 'working' ? 'Heads down building' : 'Ready for next task' }),
    })
    refresh()
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1>Zyga</h1>
        <p className="sub">Jeswin’s assistant dashboard</p>
        <section>
          <h3>Conversations</h3>
          {conversations.map((c) => (
            <div className="card convo" key={c.id}>
              <strong>{c.title}</strong>
              <span>{c.channel}</span>
              <p>{c.preview}</p>
            </div>
          ))}
        </section>
      </aside>

      <main className="main">
        <header className="top">
          <div>
            <h2>Mission Control</h2>
            <p>Function-first board with memory + progress tracking.</p>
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
          <h3>Kanban</h3>
          <form className="task-form" onSubmit={addTask}>
            <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Add a task" />
            <input
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              placeholder="Short description"
            />
            <button type="submit">Add</button>
          </form>

          <div className="kanban">
            {COLUMNS.map((col) => (
              <div className="column" key={col.key}>
                <h4>{col.label}</h4>
                {(tasksByColumn[col.key] || []).map((task) => (
                  <div className="card" key={task.id}>
                    <strong>{task.title}</strong>
                    <p>{task.description}</p>
                    <div className="row">
                      <button onClick={() => moveTask(task, -1)}>◀</button>
                      <span>{task.priority}</span>
                      <button onClick={() => moveTask(task, 1)}>▶</button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="panel split">
          <div>
            <h3>Memory Vault</h3>
            <form className="memory-form" onSubmit={saveMemory}>
              <select
                value={newMemory.memory_type}
                onChange={(e) => setNewMemory((prev) => ({ ...prev, memory_type: e.target.value }))}
              >
                <option value="session">Session</option>
                <option value="profile">Jeswin Profile</option>
                <option value="identity">Zyga Identity</option>
                <option value="goal">Goal Memory</option>
              </select>
              <input
                value={newMemory.title}
                onChange={(e) => setNewMemory((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Memory title"
              />
              <textarea
                value={newMemory.content}
                onChange={(e) => setNewMemory((prev) => ({ ...prev, content: e.target.value }))}
                placeholder="Write what should be remembered..."
              />
              <button type="submit">Save Memory</button>
            </form>
          </div>
          <div className="memory-list">
            {memories.map((m) => (
              <article className="card" key={m.id}>
                <small>{m.memory_type}</small>
                <strong>{m.title}</strong>
                <p>{m.content}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="panel">
          <h3>Goal Progress</h3>
          <div className="goals">
            {goals.map((g) => (
              <div key={g.id} className="card">
                <strong>{g.name}</strong>
                <div className="meter">
                  <span style={{ width: `${Math.max(0, Math.min(100, g.progress))}%` }} />
                </div>
                <p>{g.progress}% · {g.notes}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}

export default App
