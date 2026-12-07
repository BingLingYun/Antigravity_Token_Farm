import { createHash } from 'node:crypto';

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

export function createUsageProvider(monitor, options = {}) {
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

  return function snapshot(range = '30d', scope = 'all') {
    if (!['today', '7d', '30d', 'all'].includes(range) || scope !== 'all') throw new Error('Invalid usage scope');
    const timestamp = now(), today = dateKey(timestamp);
    const cacheKey = `${range}|${today}`;
    if (cached?.key === cacheKey && timestamp - cached.time < 2000) return cached.data;
    const selected = overview(range, monitor.loadPricing());
    const data = {
      source: 'Antigravity Token Monitor', sourceKind: 'local', timezone: 'Asia/Shanghai',
      updatedAt: new Date(timestamp).toISOString(), today, range, scope,
      totals: Object.fromEntries(Object.keys(emptyTotals()).map(key => [key, selected.totals[key] ?? 0])),
      models: selected.models.map(({ display, total, input, cache, output, calls }) => ({ display, total, input, cache, output, calls })),
      recentCalls: recentCalls(selected.recentCalls),
      days: selected.days,
      collectedDates: Object.keys(selected.days).filter(date => selected.days[date].total > 0),
    };
    cached = { key: cacheKey, time: timestamp, data };
    return data;
  };
}
