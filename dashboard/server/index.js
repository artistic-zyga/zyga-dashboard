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

app.get('/api/health', (_, res) => {
  res.json({ ok: true, service: 'zyga-dashboard-api', time: now() })
})

app.get('/api/state', (_, res) => {
  const state = db.prepare('SELECT * FROM assistant_state WHERE id = 1').get()
  res.json(state)
})

app.patch('/api/state', (req, res) => {
  const { mode, status_note, emoji } = req.body
  db.prepare(
    `UPDATE assistant_state
     SET mode = COALESCE(?, mode),
         status_note = COALESCE(?, status_note),
         emoji = COALESCE(?, emoji),
         updated_at = ?
     WHERE id = 1`
  ).run(mode, status_note, emoji, now())
  res.json(db.prepare('SELECT * FROM assistant_state WHERE id = 1').get())
})

app.get('/api/tasks', (_, res) => {
  res.json(db.prepare('SELECT * FROM tasks ORDER BY updated_at DESC').all())
})

app.post('/api/tasks', (req, res) => {
  const { title, description = '', status = 'inbox', priority = 'medium' } = req.body
  if (!title?.trim()) return res.status(400).json({ error: 'title required' })
  const ts = now()
  const info = db
    .prepare(
      'INSERT INTO tasks (title, description, status, priority, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(title.trim(), description, status, priority, ts, ts)
  res.status(201).json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid))
})

app.patch('/api/tasks/:id', (req, res) => {
  const { id } = req.params
  const { title, description, status, priority } = req.body
  db.prepare(
    `UPDATE tasks
     SET title = COALESCE(?, title),
         description = COALESCE(?, description),
         status = COALESCE(?, status),
         priority = COALESCE(?, priority),
         updated_at = ?
     WHERE id = ?`
  ).run(title, description, status, priority, now(), id)
  res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id))
})

app.get('/api/memories', (req, res) => {
  const q = req.query.q?.toString().trim()
  if (!q) return res.json(db.prepare('SELECT * FROM memories ORDER BY memory_type, updated_at DESC').all())

  const rows = db
    .prepare(
      `SELECT * FROM memories
       WHERE title LIKE ? OR content LIKE ? OR memory_type LIKE ?
       ORDER BY updated_at DESC`
    )
    .all(`%${q}%`, `%${q}%`, `%${q}%`)
  res.json(rows)
})

app.post('/api/memories', (req, res) => {
  const { memory_type, title, content } = req.body
  if (!memory_type || !title?.trim() || !content?.trim()) {
    return res.status(400).json({ error: 'memory_type, title, content required' })
  }
  const info = db
    .prepare('INSERT INTO memories (memory_type, title, content, updated_at) VALUES (?, ?, ?, ?)')
    .run(memory_type, title.trim(), content.trim(), now())
  res.status(201).json(db.prepare('SELECT * FROM memories WHERE id = ?').get(info.lastInsertRowid))
})

app.patch('/api/memories/:id', (req, res) => {
  const { id } = req.params
  const { memory_type, title, content } = req.body
  db.prepare(
    `UPDATE memories
     SET memory_type = COALESCE(?, memory_type),
         title = COALESCE(?, title),
         content = COALESCE(?, content),
         updated_at = ?
     WHERE id = ?`
  ).run(memory_type, title, content, now(), id)
  res.json(db.prepare('SELECT * FROM memories WHERE id = ?').get(id))
})

app.get('/api/conversations', (_, res) => {
  res.json(db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC').all())
})

app.get('/api/conversations/:id/messages', (req, res) => {
  const { id } = req.params
  res.json(
    db.prepare('SELECT * FROM conversation_messages WHERE conversation_id = ? ORDER BY id ASC').all(id)
  )
})

app.post('/api/conversations/:id/messages', (req, res) => {
  const { id } = req.params
  const { role = 'user', content } = req.body
  if (!content?.trim()) return res.status(400).json({ error: 'content required' })
  const ts = now()
  const info = db
    .prepare('INSERT INTO conversation_messages (conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)')
    .run(id, role, content.trim(), ts)

  db.prepare('UPDATE conversations SET preview = ?, updated_at = ? WHERE id = ?').run(content.trim(), ts, id)

  res.status(201).json(db.prepare('SELECT * FROM conversation_messages WHERE id = ?').get(info.lastInsertRowid))
})

app.post('/api/conversations/:id/task-from-message', (req, res) => {
  const { id } = req.params
  const { message, priority = 'medium' } = req.body
  if (!message?.trim()) return res.status(400).json({ error: 'message required' })
  const ts = now()
  const info = db
    .prepare(
      'INSERT INTO tasks (title, description, status, priority, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(`From chat #${id}`, message.trim(), 'inbox', priority, ts, ts)

  res.status(201).json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid))
})

app.get('/api/goals', (_, res) => {
  res.json(db.prepare('SELECT * FROM goals ORDER BY updated_at DESC').all())
})

app.patch('/api/goals/:id', (req, res) => {
  const { id } = req.params
  const { name, progress, notes } = req.body
  db.prepare(
    `UPDATE goals
     SET name = COALESCE(?, name),
         progress = COALESCE(?, progress),
         notes = COALESCE(?, notes),
         updated_at = ?
     WHERE id = ?`
  ).run(name, progress, notes, now(), id)
  res.json(db.prepare('SELECT * FROM goals WHERE id = ?').get(id))
})

app.use(express.static(distPath))
app.get('*', (_, res) => {
  res.sendFile(path.join(distPath, 'index.html'))
})

app.listen(PORT, () => {
  console.log(`Zyga dashboard API running on http://localhost:${PORT}`)
})
