# Zyga Dashboard (MVP)

Local-first assistant dashboard for Jeswin + Zyga.

## What this includes

- Dark-themed React dashboard
- Presence widget (Working/Idle with animated emoji)
- Kanban board (Inbox / In Progress / Review / Done)
- Conversation list panel (left sidebar)
- Memory vault with separate memory types:
  - session
  - profile (Jeswin)
  - identity (Zyga)
  - goal
- Goal progress cards
- Local storage on machine via SQLite (`server/data/zyga-dashboard.db`)

## Stack

- React + Vite
- Express API
- SQLite via `better-sqlite3`

## Run

```bash
cd dashboard
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:5000`

## Production-ish local run on port 500

```bash
cd dashboard
npm install
npm run build
npm start
```

Then open: `http://localhost:5000`

## Notes

- Everything is stored locally on this machine.
- This is the functionality-first foundation. Next pass can add live OpenClaw session sync, richer chat transcript view, and drag-drop Kanban.
