import { readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const conversationId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' });
function tokenCount(value) {
  if (typeof value === 'string') value = Number(value);
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}
const unavailable = error => ['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM', 'EBUSY', 'EIO'].includes(error.code);
const emptyCounts = () => ({ input: 0, cache: 0, output: 0, total: 0, calls: 0 });

function entries(path) {
  try { return readdirSync(path, { withFileTypes: true }).filter(entry => entry.isDirectory()).sort((a, b) => a.name.localeCompare(b.name)); }
  catch (error) { if (unavailable(error)) return []; throw error; }
}

function dataRoots(homeDir, dataDir) {
  // A host-launched panel must use its own profile, including when it has no logs.
  if (dataDir) {
    for (let path = resolve(dataDir); ; path = dirname(path)) {
      if (basename(path) === 'sidecar_data') return [join(dirname(path), 'brain')];
      if (dirname(path) === path) break;
    }
  }
  const profiles = join(homeDir, '.gemini');
  return entries(profiles).map(entry => join(profiles, entry.name, 'brain'));
}

function displayModel(model) {
  if (!model) return 'Unknown';
  const words = model.split(/[-_]+/).filter(Boolean).map(word => word.toLowerCase() === 'gpt' ? 'GPT' : word.charAt(0).toUpperCase() + word.slice(1));
  if (['High', 'Medium', 'Low'].includes(words.at(-1))) words[words.length - 1] = `(${words.at(-1)})`;
  return words.join(' ');
}

function parseCalls(path, session, modifiedAt) {
  const byStep = new Map();
  const lines = readFileSync(path, 'utf8').replace(/^\uFEFF/, '').split('\n');
  for (let index = 0; index < lines.length; index++) {
    let entry;
    try { entry = JSON.parse(lines[index]); } catch { continue; }
    if (entry?.type !== 'PLANNER_RESPONSE') continue;
    const recordedAt = Date.parse(entry.created_at);
    const ts = Number.isFinite(recordedAt) ? recordedAt : modifiedAt;
    const hasStep = Number.isSafeInteger(entry.step_index) && entry.step_index >= 0;
    const step = hasStep ? entry.step_index : index;
    const key = hasStep ? `step:${step}` : `line:${index}`;
    const model = typeof entry.model === 'string' ? entry.model.trim() : '';
    const input = tokenCount(entry.input_tokens), cache = tokenCount(entry.cache_read_tokens), output = tokenCount(entry.output_tokens);
    if (input + cache + output === 0) continue;
    // A log may append a revised record for the same step. Keep its latest values.
    byStep.set(key, {
      session, step, ts, model, input, cache, output, total: input + cache + output,
      date: dayFormat.format(ts),
      id: createHash('sha256').update(`${session}:${key}`).digest('hex').slice(0, 24),
    });
  }
  return [...byStep.values()];
}

export function createUsageProvider({ homeDir = homedir(), dataDir = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR, now = Date.now } = {}) {
  const files = new Map();
  let cached;

  function readCalls() {
    const sessions = new Map();
    for (const brain of dataRoots(homeDir, dataDir)) {
      for (const entry of entries(brain)) {
        if (!conversationId.test(entry.name)) continue;
        const path = join(brain, entry.name, '.system_generated', 'logs', 'transcript.jsonl');
        try {
          const stat = statSync(path);
          if (!stat.isFile() || stat.size === 0) continue;
          const session = entry.name.toLowerCase();
          const previous = sessions.get(session);
          // The same conversation can remain in an old profile after migration.
          if (!previous || stat.mtimeMs > previous.stat.mtimeMs || (stat.mtimeMs === previous.stat.mtimeMs && stat.size > previous.stat.size)) sessions.set(session, { path, stat });
        } catch (error) { if (!unavailable(error)) throw error; }
      }
    }
    const active = new Set();
    const calls = [];
    for (const [session, { path, stat }] of sessions) {
      active.add(path);
      const stamp = `${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}:${stat.ino}`;
      let saved = files.get(path);
      if (saved?.stamp !== stamp) {
        try { saved = { stamp, calls: parseCalls(path, session, stat.mtimeMs) }; }
        catch (error) { if (unavailable(error)) { files.delete(path); continue; } throw error; }
        files.set(path, saved);
      }
      for (const call of saved.calls) calls.push(call);
    }
    for (const path of files.keys()) if (!active.has(path)) files.delete(path);
    return calls;
  }

  return function snapshot(range = '30d', scope = 'all') {
    if (!['today', '7d', '30d', 'all'].includes(range) || scope !== 'all') throw new Error('Invalid usage scope');
    const timestamp = now(), today = dayFormat.format(timestamp);
    if (cached?.range === range && cached.today === today && timestamp >= cached.time && timestamp - cached.time < 2000) return cached.data;
    const period = { today: 1, '7d': 7, '30d': 30 }[range];
    const start = period ? Date.parse(`${today}T00:00:00+08:00`) - (period - 1) * 86400000 : -Infinity;
    const end = period ? start + period * 86400000 : Infinity;
    const totals = { totalTokens: 0, input: 0, cache: 0, output: 0, callCount: 0, sessionCount: 0, avgCacheHitRate: 0 };
    const days = {}, models = new Map(), sessions = new Set(), selected = [];
    function add(target, call) {
      target.input += call.input; target.cache += call.cache; target.output += call.output;
      target.total += call.total; target.calls++;
    }
    for (const call of readCalls()) {
      add(days[call.date] ||= emptyCounts(), call);
      if (call.ts < start || call.ts >= end) continue;
      sessions.add(call.session);
      selected.push(call);
      totals.input += call.input; totals.cache += call.cache; totals.output += call.output;
      totals.totalTokens += call.total; totals.callCount++;
      if (!models.has(call.model)) models.set(call.model, { display: displayModel(call.model), ...emptyCounts() });
      add(models.get(call.model), call);
    }
    totals.sessionCount = sessions.size;
    totals.avgCacheHitRate = totals.input + totals.cache ? 100 * totals.cache / (totals.input + totals.cache) : 0;
    const recentCalls = selected.sort((a, b) => b.ts - a.ts || b.step - a.step).slice(0, 100).map(call => ({
      id: call.id, ts: call.ts, display: displayModel(call.model),
      input: call.input, cache: call.cache, output: call.output, total: call.total,
    }));
    const data = {
      source: 'Antigravity', sourceKind: 'local', timezone: 'Asia/Shanghai',
      updatedAt: new Date(timestamp).toISOString(), today, range, scope,
      totals, days, models: [...models.values()].sort((a, b) => b.total - a.total), recentCalls,
      collectedDates: Object.keys(days).filter(date => days[date].total > 0).sort(),
    };
    cached = { range, today, time: timestamp, data };
    return data;
  };
}
