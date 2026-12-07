import { existsSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';

export const CONVERSATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' });
const dateKey = ts => Number.isFinite(Number(ts)) ? dateFormatter.format(new Date(Number(ts))) : '';
const emptyTotals = () => ({ totalTokens: 0, input: 0, cache: 0, output: 0, callCount: 0, sessionCount: 0, avgCacheHitRate: 0 });

// Only send display data to the page, never transcript IDs or request content.
function recentCalls(calls = []) {
  return calls.filter(call => Number.isFinite(call.ts))
    .map((call, index) => ({ call, index }))
    .sort((a, b) => b.call.ts - a.call.ts || (b.call.step || 0) - (a.call.step || 0) || a.index - b.index)
    .slice(0, 100)
    .map(({ call }) => {
      const count = key => Number.isFinite(call[key]) && call[key] >= 0 ? call[key] : 0;
      const input = count('input'), cache = count('cache'), output = count('output');
      return {
        id: createHash('sha256').update(String(call.id)).digest('hex').slice(0, 24),
        ts: call.ts, display: String(call.modelDisplay || call.model || 'Unknown'),
        input, cache, output, total: input + cache + output,
      };
    });
}

// Match the upstream discovery order without modifying the vendored parser.
function appDataDirs() {
  const dataDir = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
  if (dataDir) {
    for (let d = dataDir; d !== dirname(d); d = dirname(d)) {
      if (basename(d) === 'sidecar_data') return existsSync(join(dirname(d), 'brain')) ? [dirname(d)] : [];
    }
  }
  const root = join(homedir(), '.gemini');
  try {
    return readdirSync(root).sort().map(name => join(root, name)).filter(dir => existsSync(join(dir, 'brain')));
  } catch { return []; }
}

export function createUsageProvider(monitor, options = {}) {
  const getDirs = options.appDataDirs || appDataDirs;
  const exists = options.exists || existsSync;
  const now = options.now || Date.now;
  let cached = null;

  function overview(range, pricing) {
    const upstream = monitor.buildOverviewSnapshot(range, pricing);
    const days = { ...upstream.heatmap.days };
    for (const year of upstream.heatmap.years) {
      if (year.year !== upstream.heatmap.year && year.activeDays > 0) {
        Object.assign(days, monitor.buildOverviewSnapshot('all', pricing, '', { year: year.year }).heatmap.days);
      }
    }
    return { ...upstream, days };
  }

  function current(range, requestedId, pricing, names, today) {
    // This resolves the host-provided ID, or explicitly falls back to the latest
    // local transcript, exactly as Token Monitor does in standalone previews.
    const resolved = monitor.buildCurrentSnapshot(requestedId, pricing);
    const id = resolved.conversationId || '';
    const totals = emptyTotals(), days = {}, models = new Map();
    const conversation = {
      resolution: requestedId ? 'provided' : 'latest', found: false,
      key: id ? createHash('sha256').update(id.toLowerCase()).digest('hex').slice(0, 16) : '',
    };
    const calls = [];
    const result = { totals, days, models: [], recentCalls: calls, conversation };
    if (!CONVERSATION_ID.test(id)) return result;
    const appData = getDirs().find(dir => exists(join(dir, 'brain', id, '.system_generated', 'logs', 'transcript.jsonl')));
    if (!appData) return result;
    const main = monitor.parseTranscript(appData, id);
    if (!main) return result;
    conversation.found = true;
    const periodDays = range === 'today' ? 1 : range === '7d' ? 7 : 30;
    const minTs = range === 'all' ? 0 : Date.parse(today + 'T00:00:00+08:00') - (periodDays - 1) * 86400000;
    const queue = [main], visited = new Set();
    while (queue.length) {
      const transcript = queue.shift();
      const key = transcript.convId.toLowerCase();
      if (visited.has(key)) continue;
      visited.add(key);
      // Read all parsed calls; recentCalls is capped at 100 by the upstream API.
      for (const [index, call] of transcript.calls.entries()) {
        const total = call.input + call.cache + call.output;
        const date = dateKey(call.ts);
        if (date) {
          const daily = days[date] ||= { total: 0, input: 0, cache: 0, output: 0, calls: 0 };
          daily.input += call.input; daily.cache += call.cache; daily.output += call.output;
          daily.total += total; daily.calls++;
        }
        if (call.ts < minTs) continue;
        calls.push({ ...call, id: `${key}:${call.step || 0}:${index}`, modelDisplay: names.get(call.model) || call.model });
        totals.input += call.input; totals.cache += call.cache; totals.output += call.output;
        totals.totalTokens += total; totals.callCount++;
        let model = models.get(call.model);
        if (!model) {
          model = { display: names.get(call.model) || call.model, total: 0, input: 0, cache: 0, output: 0, calls: 0 };
          models.set(call.model, model);
        }
        model.input += call.input; model.cache += call.cache; model.output += call.output;
        model.total += total; model.calls++;
      }
      for (const childId of transcript.subagents) {
        if (!CONVERSATION_ID.test(childId) || visited.has(childId.toLowerCase())) continue;
        const child = monitor.parseTranscript(appData, childId);
        if (child) queue.push(child);
      }
    }
    totals.sessionCount = totals.callCount ? 1 : 0;
    totals.avgCacheHitRate = totals.input + totals.cache ? 100 * totals.cache / (totals.input + totals.cache) : 0;
    return { ...result, models: [...models.values()].sort((a, b) => b.total - a.total) };
  }

  return function snapshot(range = '30d', scope = 'all', requestedId = '') {
    if (!['today', '7d', '30d', 'all'].includes(range) || !['all', 'current'].includes(scope) || (requestedId && !CONVERSATION_ID.test(requestedId))) throw new Error('Invalid usage scope');
    const timestamp = now(), today = dateKey(timestamp);
    const cacheKey = `${scope}|${range}|${requestedId.toLowerCase()}|${today}`;
    if (cached?.key === cacheKey && timestamp - cached.time < 2000) return cached.data;
    const pricing = monitor.loadPricing();
    const global = overview(scope === 'current' ? 'all' : range, pricing);
    const selected = scope === 'current'
      ? current(range, requestedId, pricing, new Map(global.models.map(model => [model.model, model.display])), today)
      : global;
    const data = {
      source: 'Antigravity Token Monitor', sourceKind: 'local', timezone: 'Asia/Shanghai',
      updatedAt: new Date(timestamp).toISOString(), today, range, scope,
      totals: Object.fromEntries(Object.keys(emptyTotals()).map(key => [key, selected.totals[key] ?? 0])),
      models: selected.models.map(({ display, total, input, cache, output, calls }) => ({ display, total, input, cache, output, calls })),
      recentCalls: recentCalls(selected.recentCalls),
      days: selected.days,
      // Collection is cumulative across all conversations, regardless of scope.
      collectedDates: Object.keys(global.days).filter(date => global.days[date].total > 0),
      conversation: selected.conversation || null,
    };
    cached = { key: cacheKey, time: timestamp, data };
    return data;
  };
}
