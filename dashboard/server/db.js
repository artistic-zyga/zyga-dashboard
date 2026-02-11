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
  task_code TEXT,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'backlog',
  priority TEXT NOT NULL DEFAULT 'medium',
  category TEXT DEFAULT 'general',
  created_by TEXT DEFAULT 'Jeswin',
  due_date TEXT,
  linked_deliverable TEXT,
  status_notes TEXT DEFAULT '',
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
  status TEXT NOT NULL DEFAULT 'idle',
  current_task TEXT DEFAULT '',
  sub_agents TEXT DEFAULT '[]',
  last_heartbeat TEXT,
  model TEXT DEFAULT 'openai-codex/gpt-5.3-codex',
  tokens_used INTEGER DEFAULT 0,
  estimated_cost REAL DEFAULT 0,
  uptime_since TEXT,
  status_note TEXT DEFAULT '',
  emoji TEXT NOT NULL DEFAULT '⚡',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL,
  action_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  details TEXT DEFAULT '',
  severity TEXT NOT NULL DEFAULT 'info',
  related_task TEXT
);

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  response TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  seen_at TEXT
);

CREATE TABLE IF NOT EXISTS deliverables (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'report',
  path_or_url TEXT NOT NULL,
  tags TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
`)

const now = () => new Date().toISOString()

const ensureColumn = (table, columnDef) => {
  const [name] = columnDef.split(' ')
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name)
  if (!cols.includes(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${columnDef}`)
}

ensureColumn('assistant_state', "status TEXT NOT NULL DEFAULT 'idle'")
ensureColumn('assistant_state', "current_task TEXT DEFAULT ''")
ensureColumn('assistant_state', "sub_agents TEXT DEFAULT '[]'")
ensureColumn('assistant_state', 'last_heartbeat TEXT')
ensureColumn('assistant_state', "model TEXT DEFAULT 'openai-codex/gpt-5.3-codex'")
ensureColumn('assistant_state', 'tokens_used INTEGER DEFAULT 0')
ensureColumn('assistant_state', 'estimated_cost REAL DEFAULT 0')
ensureColumn('assistant_state', 'uptime_since TEXT')

ensureColumn('tasks', 'task_code TEXT')
ensureColumn('tasks', "category TEXT DEFAULT 'general'")
ensureColumn('tasks', "created_by TEXT DEFAULT 'Jeswin'")
ensureColumn('tasks', 'due_date TEXT')
ensureColumn('tasks', 'linked_deliverable TEXT')
ensureColumn('tasks', "status_notes TEXT DEFAULT ''")

const seed = () => {
  const ts = now()
  const taskCount = db.prepare('SELECT COUNT(*) AS count FROM tasks').get().count
  if (taskCount === 0) {
    const insert = db.prepare(`
      INSERT INTO tasks
      (task_code, title, description, status, priority, category, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    insert.run('ZYGA-001', 'Finalize dashboard MVP', 'Core layout + APIs + Kanban wiring', 'in-progress', 'high', 'product', 'Zyga', ts, ts)
    insert.run('ZYGA-002', 'Implement PRD panels', 'Status + Activity + Notes + Deliverables', 'to-do', 'critical', 'product', 'Jeswin', ts, ts)
  }

  const memoryCount = db.prepare('SELECT COUNT(*) AS count FROM memories').get().count
  if (memoryCount === 0) {
    const insert = db.prepare('INSERT INTO memories (memory_type, title, content, updated_at) VALUES (?, ?, ?, ?)')
    insert.run('profile', 'About Jeswin', 'Partner, builder mindset, exploring web dev + digital growth.', ts)
    insert.run('identity', 'About Zyga', 'Female persona, witty, human-first values, loves Bollywood music.', ts)
    insert.run('goal', 'Learning Tracks', 'Web development, marketing, digital marketing, social media.', ts)
  }

  const convoCount = db.prepare('SELECT COUNT(*) AS count FROM conversations').get().count
  if (convoCount === 0) {
    const insert = db.prepare('INSERT INTO conversations (title, channel, preview, updated_at) VALUES (?, ?, ?, ?)')
    const webchatId = insert.run('Webchat Session', 'webchat', 'Planning assistant dashboard and workflow.', ts).lastInsertRowid
    const msgInsert = db.prepare('INSERT INTO conversation_messages (conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)')
    msgInsert.run(webchatId, 'user', 'Could you build a dashboard on port 500?', ts)
    msgInsert.run(webchatId, 'assistant', 'Yes — building functionality-first MVP now.', ts)
  }

  const goalCount = db.prepare('SELECT COUNT(*) AS count FROM goals').get().count
  if (goalCount === 0) {
    const insert = db.prepare('INSERT INTO goals (name, progress, notes, updated_at) VALUES (?, ?, ?, ?)')
    insert.run('Learn Web Development', 18, 'Build real products weekly', ts)
    insert.run('Digital Marketing Practice', 10, 'Experiment with content + analytics', ts)
  }

  db.prepare(`
    INSERT INTO assistant_state
    (id, status, current_task, sub_agents, last_heartbeat, model, tokens_used, estimated_cost, uptime_since, status_note, emoji, updated_at)
    VALUES (1, 'working', 'Implementing PRD-aligned dashboard', '[{"name":"UI Agent","task":"Building panel system"}]', ?, 'openai-codex/gpt-5.3-codex', 0, 0, ?, 'Heads down building', '⚡', ?)
    ON CONFLICT(id) DO NOTHING
  `).run(ts, ts, ts)

  const logCount = db.prepare('SELECT COUNT(*) AS count FROM activity_logs').get().count
  if (logCount === 0) {
    const insert = db.prepare('INSERT INTO activity_logs (timestamp, action_type, summary, details, severity, related_task) VALUES (?, ?, ?, ?, ?, ?)')
    insert.run(ts, 'task_started', 'Started PRD implementation', 'Scaffolded core dashboard modules.', 'info', 'ZYGA-002')
    insert.run(ts, 'file_created', 'Created docx-reader skill', 'Added parser script + skill metadata.', 'success', null)
  }

  const noteCount = db.prepare('SELECT COUNT(*) AS count FROM notes').get().count
  if (noteCount === 0) {
    db.prepare('INSERT INTO notes (content, status, response, created_at, seen_at) VALUES (?, ?, ?, ?, ?)').run(
      'Prioritize functionality over visual polish in v1.',
      'seen',
      'Acknowledged and applied in build plan.',
      ts,
      ts
    )
  }

  const delCount = db.prepare('SELECT COUNT(*) AS count FROM deliverables').get().count
  if (delCount === 0) {
    db.prepare('INSERT INTO deliverables (title, kind, path_or_url, tags, created_at) VALUES (?, ?, ?, ?, ?)').run(
      'Dashboard MVP Repo Snapshot',
      'code',
      '/home/zyga/.openclaw/workspace/dashboard',
      'mvp,react,sqlite',
      ts
    )
  }
}

seed()

export { db, now }
