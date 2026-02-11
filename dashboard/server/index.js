import express from 'express'
import cors from 'cors'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { db, now } from './db.js'

const app = express()
const PORT = Number(process.env.PORT || 500)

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
  const updated = db.prepare('SELECT * FROM assistant_state WHERE id = 1').get()
  res.json(updated)
})

app.get('/api/tasks', (_, res) => {
  const rows = db.prepare('SELECT * FROM tasks ORDER BY updated_at DESC').all()
  res.json(rows)
})

app.post('/api/tasks', (req, res) => {
  const { title, description = '', status = 'inbox', priority = 'medium' } = req.body
  const ts = now()
  const info = db
    .prepare(
      'INSERT INTO tasks (title, description, status, priority, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(title, description, status, priority, ts, ts)
  const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid)
  res.status(201).json(row)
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

  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id)
  res.json(updated)
})

app.get('/api/memories', (_, res) => {
  const rows = db.prepare('SELECT * FROM memories ORDER BY memory_type, updated_at DESC').all()
  res.json(rows)
})

app.post('/api/memories', (req, res) => {
  const { memory_type, title, content } = req.body
  const ts = now()
  const info = db
    .prepare('INSERT INTO memories (memory_type, title, content, updated_at) VALUES (?, ?, ?, ?)')
    .run(memory_type, title, content, ts)
  const row = db.prepare('SELECT * FROM memories WHERE id = ?').get(info.lastInsertRowid)
  res.status(201).json(row)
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
  const updated = db.prepare('SELECT * FROM memories WHERE id = ?').get(id)
  res.json(updated)
})

app.get('/api/conversations', (_, res) => {
  const rows = db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC').all()
  res.json(rows)
})

app.post('/api/conversations', (req, res) => {
  const { title, channel = 'webchat', preview = '' } = req.body
  const ts = now()
  const info = db
    .prepare('INSERT INTO conversations (title, channel, preview, updated_at) VALUES (?, ?, ?, ?)')
    .run(title, channel, preview, ts)
  const row = db.prepare('SELECT * FROM conversations WHERE id = ?').get(info.lastInsertRowid)
  res.status(201).json(row)
})

app.get('/api/goals', (_, res) => {
  const rows = db.prepare('SELECT * FROM goals ORDER BY updated_at DESC').all()
  res.json(rows)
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
  const updated = db.prepare('SELECT * FROM goals WHERE id = ?').get(id)
  res.json(updated)
})

app.use(express.static(distPath))
app.get('*', (_, res) => {
  res.sendFile(path.join(distPath, 'index.html'))
})

app.listen(PORT, () => {
  console.log(`Zyga dashboard API running on http://localhost:${PORT}`)
})
