import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { exec as execCb } from 'child_process';
import { promisify } from 'util';

const exec = promisify(execCb);

const OPENCLAW_HOME = process.env.OPENCLAW_HOME || path.join(process.env.HOME || process.env.USERPROFILE || '', '.openclaw');
const AGENTS_DIR = path.join(OPENCLAW_HOME, 'agents');
const CRON_PATH = path.join(OPENCLAW_HOME, 'cron', 'jobs.json');
const OPENCLAW_CONFIG_PATH = path.join(OPENCLAW_HOME, 'openclaw.json');

function safeNum(n, fallback = 0) {
  const v = Number(n);
  return Number.isFinite(v) ? v : fallback;
}

async function readJson(filePath, fallback = null) {
  try {
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  } catch {
    return fallback;
  }
}

function fmtShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toISOString().slice(0, 16).replace('T', ' ');
}

function fmtDuration(ms) {
  const n = safeNum(ms, 0);
  if (!n) return '—';
  if (n < 1000) return `${n}ms`;
  if (n < 60_000) return `${(n / 1000).toFixed(1)}s`;
  return `${Math.round(n / 60_000)}m`;
}

function fmtAgo(tsMs) {
  if (!tsMs) return '—';
  const delta = Date.now() - tsMs;
  if (delta < 60_000) return 'just now';
  const m = Math.floor(delta / 60_000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function mapSessionType(sessionKey = '') {
  if (sessionKey.includes(':main')) return 'main';
  if (sessionKey.includes('cron:')) return 'cron';
  if (sessionKey.includes('subagent:')) return 'subagent';
  if (sessionKey.includes('group:')) return 'group';
  if (sessionKey.includes('telegram')) return 'dm';
  return 'other';
}

function providerModel(msg) {
  const provider = msg?.message?.provider || msg?.provider || 'unknown';
  const model = msg?.message?.model || msg?.model || 'unknown';
  return `${provider}/${model}`;
}

async function listSessionStores() {
  const out = [];
  let agents = [];
  try {
    agents = await fs.readdir(AGENTS_DIR, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of agents) {
    if (!ent.isDirectory()) continue;
    const agentId = ent.name;
    const sessionsPath = path.join(AGENTS_DIR, agentId, 'sessions', 'sessions.json');
    const store = await readJson(sessionsPath, {});
    out.push({ agentId, store, sessionsPath });
  }
  return out;
}

async function collectSessions() {
  const stores = await listSessionStores();
  const all = [];
  for (const { agentId, store } of stores) {
    for (const [sessionKey, meta] of Object.entries(store || {})) {
      const sessionId = meta?.sessionId;
      if (!sessionId) continue;
      const updatedAt = safeNum(meta?.updatedAt, 0);
      const contextTokens = safeNum(meta?.contextTokens, 0);
      const totalTokens = safeNum(meta?.totalTokens, 0);
      const contextPercent = contextTokens > 0 ? Math.min(100, Math.round((totalTokens / contextTokens) * 100)) : 0;
      all.push({
        sessionKey,
        sessionId,
        agentId,
        name: meta?.origin?.label || sessionKey,
        model: meta?.model || 'unknown',
        type: mapSessionType(sessionKey),
        updatedAt,
        lastActivity: fmtAgo(updatedAt),
        contextPercent,
        tokens: totalTokens,
      });
    }
  }
  all.sort((a, b) => b.updatedAt - a.updatedAt);
  return all;
}

async function collectTokenAndCostUsage() {
  const byModel = new Map();
  let todayCost = 0;
  let allTimeCost = 0;
  const now = new Date();
  const todayUtc = now.toISOString().slice(0, 10);

  let agents = [];
  try {
    agents = await fs.readdir(AGENTS_DIR, { withFileTypes: true });
  } catch {
    return { tokenUsage: [], costs: { today: 0, allTime: 0, projectedMonthly: 0, breakdown: [] } };
  }

  for (const ent of agents) {
    if (!ent.isDirectory()) continue;
    const sessionDir = path.join(AGENTS_DIR, ent.name, 'sessions');
    let files = [];
    try {
      files = await fs.readdir(sessionDir);
    } catch {
      continue;
    }

    for (const f of files) {
      if (!f.endsWith('.jsonl')) continue;
      const p = path.join(sessionDir, f);
      let text = '';
      try {
        text = await fs.readFile(p, 'utf-8');
      } catch {
        continue;
      }
      for (const line of text.split('\n')) {
        if (!line.trim()) continue;
        let obj;
        try {
          obj = JSON.parse(line);
        } catch {
          continue;
        }
        if (obj?.type !== 'message') continue;
        const usage = obj?.message?.usage;
        if (!usage) continue;

        const model = providerModel(obj);
        const input = safeNum(usage?.input, 0);
        const output = safeNum(usage?.output, 0);
        const cache = safeNum(usage?.cacheRead, 0) + safeNum(usage?.cacheWrite, 0);
        const total = safeNum(usage?.totalTokens, input + output + cache);
        const cost = safeNum(usage?.cost?.total, 0);

        const bucket = byModel.get(model) || {
          model,
          calls: 0,
          inputTokens: 0,
          outputTokens: 0,
          cacheTokens: 0,
          total: 0,
          cost: 0,
        };

        bucket.calls += 1;
        bucket.inputTokens += input;
        bucket.outputTokens += output;
        bucket.cacheTokens += cache;
        bucket.total += total;
        bucket.cost += cost;

        byModel.set(model, bucket);
        allTimeCost += cost;

        const ts = obj?.timestamp || obj?.message?.timestamp;
        const day = ts ? new Date(ts).toISOString().slice(0, 10) : null;
        if (day === todayUtc) todayCost += cost;
      }
    }
  }

  const tokenUsage = Array.from(byModel.values()).sort((a, b) => b.cost - a.cost);
  const total = tokenUsage.reduce((s, m) => s + m.cost, 0) || 1;
  const breakdown = tokenUsage.map((m) => ({
    model: m.model,
    cost: Number(m.cost.toFixed(6)),
    percentage: Number(((m.cost / total) * 100).toFixed(1)),
  }));

  return {
    tokenUsage,
    costs: {
      today: Number(todayCost.toFixed(6)),
      allTime: Number(allTimeCost.toFixed(6)),
      projectedMonthly: Number((todayCost * 30).toFixed(6)),
      breakdown,
    },
  };
}

async function getGatewayStatus(activeSessionsCount) {
  let pid = null;
  let uptime = '—';
  let memoryGb = 0;
  let online = false;

  try {
    const { stdout } = await exec("ps -eo pid,comm,args | grep -E 'openclaw(-gateway)?' | grep -v grep | head -n 1");
    const parts = stdout.trim().split(/\s+/);
    if (parts[0]) {
      pid = Number(parts[0]);
      online = true;
      const { stdout: psStats } = await exec(`ps -p ${pid} -o etime=,rss=`);
      const stat = psStats.trim().split(/\s+/);
      if (stat.length >= 2) {
        uptime = stat[0];
        const rssKb = safeNum(stat[1], 0);
        memoryGb = rssKb / (1024 * 1024);
      }
    }
  } catch {
    // No process match; keep offline defaults.
  }

  if (!online) {
    // Soft-online fallback when data files are active.
    online = activeSessionsCount > 0;
  }

  const memoryTotalGb = Math.max(1, Math.round(os.totalmem() / (1024 ** 3)));

  return {
    online,
    pid: pid || null,
    uptime,
    memory: memoryGb.toFixed(2),
    memoryTotal: String(memoryTotalGb),
    activeSessions: activeSessionsCount,
  };
}

async function collectCronJobs() {
  const raw = await readJson(CRON_PATH, { jobs: [] });
  const jobs = raw?.jobs || [];

  const cronJobs = jobs.map((job) => {
    const schedule = job?.schedule || {};
    let scheduleStr = '—';
    if (schedule.kind === 'cron') scheduleStr = schedule.expr || 'cron';
    else if (schedule.kind === 'every') {
      const everyMs = safeNum(schedule.everyMs, 0);
      if (everyMs >= 3600000) scheduleStr = `Every ${Math.round(everyMs / 3600000)}h`;
      else if (everyMs >= 60000) scheduleStr = `Every ${Math.round(everyMs / 60000)}m`;
      else scheduleStr = `Every ${everyMs}ms`;
    } else if (schedule.kind === 'at') {
      scheduleStr = fmtShortDate(schedule.at);
    }

    const state = job?.state || {};
    const statusRaw = state?.lastStatus || (job?.enabled ? 'idle' : 'disabled');
    const status = statusRaw === 'ok' ? 'ok' : (statusRaw === 'error' ? 'error' : (job?.enabled ? 'idle' : 'idle'));

    return {
      name: job?.name || job?.id || 'Unnamed job',
      status,
      schedule: scheduleStr,
      lastRun: state?.lastRunAtMs ? fmtShortDate(new Date(state.lastRunAtMs).toISOString()) : '—',
      nextRun: state?.nextRunAtMs ? fmtShortDate(new Date(state.nextRunAtMs).toISOString()) : '—',
      duration: fmtDuration(state?.lastDurationMs),
      model: job?.payload?.model || 'default',
    };
  });

  return { raw, cronJobs };
}

function inferAgentStatusFromSessions(sessions) {
  const latest = sessions[0];
  if (!latest) {
    return {
      state: 'sleeping',
      message: 'No recent session activity',
      isOnline: false,
      hasHelpers: false,
    };
  }

  const ageMs = Date.now() - (latest.updatedAt || 0);
  let state = 'idle';
  if (ageMs < 2 * 60 * 1000) state = 'working';
  else if (ageMs > 30 * 60 * 1000) state = 'sleeping';

  const hasHelpers = sessions.some((s) => s.type === 'subagent' && (Date.now() - s.updatedAt) < 30 * 60 * 1000);

  return {
    state,
    message: state === 'working' ? `Active in ${latest.name}` : (state === 'sleeping' ? 'Waiting for next activity' : 'Ready for tasks'),
    isOnline: true,
    hasHelpers,
  };
}

export async function readOverviewData() {
  const [sessions, usage, gateway, cron] = await Promise.all([
    collectSessions(),
    collectTokenAndCostUsage(),
    collectSessions().then((s) => getGatewayStatus(s.length)),
    collectCronJobs(),
  ]);

  return {
    gatewayStatus: gateway,
    costs: usage.costs,
    cronJobs: cron.cronJobs,
    sessions: sessions.slice(0, 20).map((s) => ({
      name: s.name,
      model: s.model,
      type: s.type,
      contextPercent: s.contextPercent,
      lastActivity: s.lastActivity,
      tokens: s.tokens,
    })),
    tokenUsage: usage.tokenUsage.slice(0, 20),
  };
}

export async function readAgentStatus() {
  const sessions = await collectSessions();
  return inferAgentStatusFromSessions(sessions);
}

export async function readHeartbeatStatus() {
  const { raw } = await collectCronJobs();
  const jobs = raw?.jobs || [];
  const hb = jobs.find((j) => (j?.name || '').toLowerCase().includes('heartbeat'));
  if (!hb) {
    return {
      lastRun: null,
      nextRun: null,
      notesSeen: 0,
      tasksUpdated: 0,
      result: 'No heartbeat cron job found',
    };
  }

  return {
    lastRun: hb?.state?.lastRunAtMs ? new Date(hb.state.lastRunAtMs).toISOString() : null,
    nextRun: hb?.state?.nextRunAtMs ? new Date(hb.state.nextRunAtMs).toISOString() : null,
    notesSeen: 0,
    tasksUpdated: 0,
    result: hb?.state?.lastStatus ? `Last heartbeat status: ${hb.state.lastStatus}` : 'Heartbeat job found',
  };
}
