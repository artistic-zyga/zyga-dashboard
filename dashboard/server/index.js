import express from 'express'
import cors from 'cors'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { db, now } from './db.js'

const app = express()
const PORT = Number(process.env.PORT || 5000)

app.use(cors())
app.use(express.json())

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const distPath = path.resolve(__dirname, '..', 'dist')

app.get('/api/health', (_, res) => res.json({ ok: true, service: 'zyga-dashboard-api', time: now() }))

app.get('/api/state', (_, res) => {
  const row = db.prepare('SELECT * FROM assistant_state WHERE id = 1').get()
  row.sub_agents = JSON.parse(row.sub_agents || '[]')
  res.json(row)
})

app.patch('/api/state', (req, res) => {
  const { status, current_task, sub_agents, last_heartbeat, model, tokens_used, estimated_cost, uptime_since, status_note, emoji } = req.body
  db.prepare(
    `UPDATE assistant_state
     SET status = COALESCE(?, status),
         current_task = COALESCE(?, current_task),
         sub_agents = COALESCE(?, sub_agents),
         last_heartbeat = COALESCE(?, last_heartbeat),
         model = COALESCE(?, model),
         tokens_used = COALESCE(?, tokens_used),
         estimated_cost = COALESCE(?, estimated_cost),
         uptime_since = COALESCE(?, uptime_since),
         status_note = COALESCE(?, status_note),
         emoji = COALESCE(?, emoji),
         updated_at = ?
     WHERE id = 1`
  ).run(
    status,
    current_task,
    sub_agents ? JSON.stringify(sub_agents) : null,
    last_heartbeat,
    model,
    tokens_used,
    estimated_cost,
    uptime_since,
    status_note,
    emoji,
    now()
  )
  const row = db.prepare('SELECT * FROM assistant_state WHERE id = 1').get()
  row.sub_agents = JSON.parse(row.sub_agents || '[]')
  res.json(row)
})

app.get('/api/tasks', (req, res) => {
  const { status, priority, category } = req.query
  let q = 'SELECT * FROM tasks WHERE 1=1'
  const params = []
  if (status) {
    q += ' AND status = ?'
    params.push(status)
  }
  if (priority) {
    q += ' AND priority = ?'
    params.push(priority)
  }
  if (category) {
    q += ' AND category = ?'
    params.push(category)
  }
  q += ' ORDER BY updated_at DESC'
  res.json(db.prepare(q).all(...params))
})

app.post('/api/tasks', (req, res) => {
  const {
    task_code,
    title,
    description = '',
    status = 'backlog',
    priority = 'medium',
    category = 'general',
    created_by = 'Jeswin',
    due_date = null,
    linked_deliverable = null,
    status_notes = '',
  } = req.body
  if (!title?.trim()) return res.status(400).json({ error: 'title required' })
  const ts = now()
  const code = task_code || `ZYGA-${String(Date.now()).slice(-4)}`
  const info = db
    .prepare(
      `INSERT INTO tasks
      (task_code, title, description, status, priority, category, created_by, due_date, linked_deliverable, status_notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(code, title.trim(), description, status, priority, category, created_by, due_date, linked_deliverable, status_notes, ts, ts)
  res.status(201).json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid))
})

app.patch('/api/tasks/:id', (req, res) => {
  const { id } = req.params
  const { title, description, status, priority, category, due_date, linked_deliverable, status_notes } = req.body
  db.prepare(
    `UPDATE tasks
     SET title = COALESCE(?, title),
         description = COALESCE(?, description),
         status = COALESCE(?, status),
         priority = COALESCE(?, priority),
         category = COALESCE(?, category),
         due_date = COALESCE(?, due_date),
         linked_deliverable = COALESCE(?, linked_deliverable),
         status_notes = COALESCE(?, status_notes),
         updated_at = ?
     WHERE id = ?`
  ).run(title, description, status, priority, category, due_date, linked_deliverable, status_notes, now(), id)
  res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id))
})

app.get('/api/memories', (req, res) => {
  const q = req.query.q?.toString().trim()
  if (!q) return res.json(db.prepare('SELECT * FROM memories ORDER BY memory_type, updated_at DESC').all())
  res.json(
    db
      .prepare('SELECT * FROM memories WHERE title LIKE ? OR content LIKE ? OR memory_type LIKE ? ORDER BY updated_at DESC')
      .all(`%${q}%`, `%${q}%`, `%${q}%`)
  )
})

app.post('/api/memories', (req, res) => {
  const { memory_type, title, content } = req.body
  if (!memory_type || !title?.trim() || !content?.trim()) return res.status(400).json({ error: 'memory_type, title, content required' })
  const info = db.prepare('INSERT INTO memories (memory_type, title, content, updated_at) VALUES (?, ?, ?, ?)').run(memory_type, title.trim(), content.trim(), now())
  res.status(201).json(db.prepare('SELECT * FROM memories WHERE id = ?').get(info.lastInsertRowid))
})

app.get('/api/conversations', (_, res) => res.json(db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC').all()))

app.get('/api/conversations/:id/messages', (req, res) => res.json(db.prepare('SELECT * FROM conversation_messages WHERE conversation_id = ? ORDER BY id ASC').all(req.params.id)))

app.post('/api/conversations/:id/messages', (req, res) => {
  const { id } = req.params
  const { role = 'user', content } = req.body
  if (!content?.trim()) return res.status(400).json({ error: 'content required' })
  const ts = now()
  const info = db.prepare('INSERT INTO conversation_messages (conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)').run(id, role, content.trim(), ts)
  db.prepare('UPDATE conversations SET preview = ?, updated_at = ? WHERE id = ?').run(content.trim(), ts, id)
  res.status(201).json(db.prepare('SELECT * FROM conversation_messages WHERE id = ?').get(info.lastInsertRowid))
})

app.get('/api/activity', (req, res) => {
  const { severity, action_type } = req.query
  let q = 'SELECT * FROM activity_logs WHERE 1=1'
  const params = []
  if (severity) {
    q += ' AND severity = ?'
    params.push(severity)
  }
  if (action_type) {
    q += ' AND action_type = ?'
    params.push(action_type)
  }
  q += ' ORDER BY timestamp DESC LIMIT 300'
  res.json(db.prepare(q).all(...params))
})

app.post('/api/activity', (req, res) => {
  const { action_type, summary, details = '', severity = 'info', related_task = null } = req.body
  if (!action_type || !summary) return res.status(400).json({ error: 'action_type and summary required' })
  const ts = now()
  const info = db.prepare('INSERT INTO activity_logs (timestamp, action_type, summary, details, severity, related_task) VALUES (?, ?, ?, ?, ?, ?)').run(ts, action_type, summary, details, severity, related_task)
  res.status(201).json(db.prepare('SELECT * FROM activity_logs WHERE id = ?').get(info.lastInsertRowid))
})

app.get('/api/notes', (_, res) => res.json(db.prepare('SELECT * FROM notes ORDER BY created_at DESC').all()))

app.post('/api/notes', (req, res) => {
  const { content } = req.body
  if (!content?.trim()) return res.status(400).json({ error: 'content required' })
  const info = db.prepare('INSERT INTO notes (content, status, response, created_at) VALUES (?, ?, ?, ?)').run(content.trim(), 'pending', '', now())
  res.status(201).json(db.prepare('SELECT * FROM notes WHERE id = ?').get(info.lastInsertRowid))
})

app.patch('/api/notes/:id', (req, res) => {
  const { id } = req.params
  const { status, response } = req.body
  const seenAt = status && status !== 'pending' ? now() : null
  db.prepare('UPDATE notes SET status = COALESCE(?, status), response = COALESCE(?, response), seen_at = COALESCE(?, seen_at) WHERE id = ?').run(status, response, seenAt, id)
  res.json(db.prepare('SELECT * FROM notes WHERE id = ?').get(id))
})

app.get('/api/deliverables', (_, res) => res.json(db.prepare('SELECT * FROM deliverables ORDER BY created_at DESC').all()))

app.post('/api/deliverables', (req, res) => {
  const { title, kind = 'report', path_or_url, tags = '' } = req.body
  if (!title?.trim() || !path_or_url?.trim()) return res.status(400).json({ error: 'title and path_or_url required' })
  const info = db.prepare('INSERT INTO deliverables (title, kind, path_or_url, tags, created_at) VALUES (?, ?, ?, ?, ?)').run(title.trim(), kind, path_or_url.trim(), tags, now())
  res.status(201).json(db.prepare('SELECT * FROM deliverables WHERE id = ?').get(info.lastInsertRowid))
})

app.get('/api/goals', (_, res) => res.json(db.prepare('SELECT * FROM goals ORDER BY updated_at DESC').all()))

app.use(express.static(distPath))
app.get('*', (_, res) => res.sendFile(path.join(distPath, 'index.html')))

app.listen(PORT, () => console.log(`Zyga dashboard API running on http://localhost:${PORT}`))
