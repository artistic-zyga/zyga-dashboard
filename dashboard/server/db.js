import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'

const dataDir = path.resolve('server', 'data')
fs.mkdirSync(dataDir, { recursive: true })

const db = new Database(path.join(dataDir, 'zyga-dashboard.db'))
db.pragma('journal_mode = WAL')

db.exec(`
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'inbox',
  priority TEXT NOT NULL DEFAULT 'medium',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  memory_type TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'webchat',
  preview TEXT DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversation_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assistant_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  mode TEXT NOT NULL DEFAULT 'idle',
  status_note TEXT DEFAULT '',
  emoji TEXT NOT NULL DEFAULT '⚡',
  updated_at TEXT NOT NULL
);
`)

const now = () => new Date().toISOString()

const seed = () => {
  const taskCount = db.prepare('SELECT COUNT(*) AS count FROM tasks').get().count
  if (taskCount === 0) {
    const insert = db.prepare(
      'INSERT INTO tasks (title, description, status, priority, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    const ts = now()
    insert.run('Finalize dashboard MVP', 'Core layout + APIs + Kanban wiring', 'in-progress', 'high', ts, ts)
    insert.run('Define growth goals', 'Web development + marketing learning goals', 'inbox', 'medium', ts, ts)
  }

  const memoryCount = db.prepare('SELECT COUNT(*) AS count FROM memories').get().count
  if (memoryCount === 0) {
    const insert = db.prepare(
      'INSERT INTO memories (memory_type, title, content, updated_at) VALUES (?, ?, ?, ?)'
    )
    const ts = now()
    insert.run('profile', 'About Jeswin', 'Partner, builder mindset, exploring web dev + digital growth.', ts)
    insert.run('identity', 'About Zyga', 'Female persona, witty, human-first values, loves Bollywood music.', ts)
    insert.run('session', 'Current session', 'Scoping and building local dashboard on port 500.', ts)
    insert.run('goal', 'Learning Tracks', 'Web development, marketing, digital marketing, social media.', ts)
  }

  const convoCount = db.prepare('SELECT COUNT(*) AS count FROM conversations').get().count
  if (convoCount === 0) {
    const insert = db.prepare(
      'INSERT INTO conversations (title, channel, preview, updated_at) VALUES (?, ?, ?, ?)'
    )
    const ts = now()
    const webchatId = insert.run('Webchat Session', 'webchat', 'Planning assistant dashboard and workflow.', ts)
      .lastInsertRowid
    const telegramId = insert.run('Telegram Session', 'telegram', 'Connectivity test and quick Q&A.', ts)
      .lastInsertRowid

    const msgInsert = db.prepare(
      'INSERT INTO conversation_messages (conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)'
    )
    msgInsert.run(webchatId, 'user', 'Could you build a dashboard on port 500?', ts)
    msgInsert.run(webchatId, 'assistant', 'Yes — building functionality-first MVP now.', ts)
    msgInsert.run(telegramId, 'user', 'Who is the father of the nation of India?', ts)
    msgInsert.run(telegramId, 'assistant', 'Mahatma Gandhi.', ts)
  }

  const goalCount = db.prepare('SELECT COUNT(*) AS count FROM goals').get().count
  if (goalCount === 0) {
    const insert = db.prepare('INSERT INTO goals (name, progress, notes, updated_at) VALUES (?, ?, ?, ?)')
    const ts = now()
    insert.run('Learn Web Development', 18, 'Build real products weekly', ts)
    insert.run('Digital Marketing Practice', 10, 'Experiment with content + analytics', ts)
  }

  db.prepare(
    `INSERT INTO assistant_state (id, mode, status_note, emoji, updated_at)
     VALUES (1, 'working', 'Building your dashboard', '⚡', ?)
     ON CONFLICT(id) DO NOTHING`
  ).run(now())
}

seed()

export { db, now }
