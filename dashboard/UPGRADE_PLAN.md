# Zyga Command Dashboard — Upgrade Plan (PRD + Design Upgrade)

## Objectives
- Align implementation with PRD panels (Overview, Kanban, Activity, Notes, Deliverables, Chat, Memory).
- Upgrade visual quality to premium dark glass-morphism style.
- Keep local-first architecture with OpenClaw integration points.

## References Studied
- `/home/zyga/reference/mudrii-dashboard`
- `/home/zyga/reference/tugcan-dashboard`

## Phase 1 — Design System (Done)
- Added typography pairing: Space Mono + Outfit.
- Applied dark navy + electric orange accent palette.
- Implemented glass cards, soft gradients, blur/backdrop effects.
- Added status pulse/ glow styles and improved spacing hierarchy.
- Improved sidebar active states and micro-interactions.

## Phase 2 — Overview + Core Panels (Done)
- Status panel with PRD fields.
- Kanban with drag/drop across 5 columns.
- Activity log stream with severity styling + details.
- Notes panel with pending/seen/actioned flows.
- Deliverables list/create.
- Embedded chat + memory viewer tabs.

## Phase 3 — Data Fidelity (In Progress)
- Expand task filters: category, priority, creator.
- Add status notes and due-date editing UI.
- Link deliverables to tasks visually.

## Phase 4 — Real-time Integration (Next)
- OpenClaw Gateway WS client for live updates.
- Auto-refresh fallback + reconnect strategy.
- Activity ingestion from helper scripts and cron events.

## Phase 5 — Polish + Production Hardening (Next)
- Accessibility pass (ARIA/focus/touch targets).
- Empty states, skeleton loading, and keyboard shortcuts.
- Performance profiling and code splitting.
- Deployment profile for VPS (pm2/systemd + reverse proxy path notes).

## Definition of Done
- All PRD core panels implemented and usable.
- Dashboard feels premium and non-generic.
- No required cloud dependency; runs local on port 5000.
- Build passes and app boots cleanly.
