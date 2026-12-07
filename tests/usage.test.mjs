import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUsageProvider } from '../src/usage.mjs';

const A = '11111111-1111-1111-1111-111111111111';
const now = Date.parse('2026-12-07T12:00:00+08:00');
const call = (date, input, cache, output, model = 'a') => ({ ts: Date.parse(date), input, cache, output, model });
const allDays = { '2025-12-01': { total: 50 }, '2026-12-06': { total: 100 }, '2026-12-07': { total: 2070 }, '2026-12-08': { total: 0 } };

function fixture(recent = [], clock = () => now) {
  const requests = [];
  let pricingReads = 0;
  const monitor = {
    loadPricing: () => { pricingReads++; return {}; },
    buildOverviewSnapshot: (range, pricing, etag, options = {}) => {
      requests.push({ range, year: options.year });
      return {
        totals: { input: 1017, cache: 936, output: 217, totalTokens: 2170, callCount: 108, sessionCount: 3 },
        models: [{ model: 'internal-id', display: 'Model A', total: 2170, input: 1017, cache: 936, output: 217, calls: 108 }],
        recentCalls: recent,
        heatmap: { year: options.year || 2026, years: [{ year: 2024, activeDays: 0 }, { year: 2025, activeDays: 1 }, { year: 2026, activeDays: 2 }], days: Object.fromEntries(Object.entries(allDays).filter(([date]) => date.startsWith(String(options.year || 2026)))) },
      };
    },
  };
  return { snapshot: createUsageProvider(monitor, { now: clock }), requests, pricingReads: () => pricingReads };
}

test('all periods use overview totals while keeping cross-year farm and collection history', () => {
  const { snapshot, requests } = fixture();
  for (const range of ['today', '7d', '30d', 'all']) {
    const result = snapshot(range);
    assert.equal(result.range, range);
    assert.equal(result.scope, 'all');
    assert.equal(result.totals.totalTokens, 2170);
    assert.equal(result.totals.sessionCount, 3);
    assert.equal(result.totals.totalTokens, result.totals.input + result.totals.cache + result.totals.output);
    assert.deepEqual(result.days, allDays);
    assert.deepEqual(result.collectedDates.sort(), ['2025-12-01', '2026-12-06', '2026-12-07']);
    assert.deepEqual(Object.keys(result.models[0]).sort(), ['cache', 'calls', 'display', 'input', 'output', 'total']);
  }
  assert.deepEqual(requests.filter(r => !r.year).map(r => r.range), ['today', '7d', '30d', 'all']);
  assert.ok(requests.filter(r => r.year).every(r => r.range === 'all' && r.year === 2025));
});

test('cache follows period, expiry and Shanghai midnight', () => {
  let time = Date.parse('2026-12-06T23:59:59.500+08:00');
  const { snapshot, pricingReads } = fixture([], () => time);
  const first = snapshot('today');
  assert.equal(first.today, '2026-12-06');
  time += 100;
  assert.equal(snapshot('today'), first);
  assert.equal(pricingReads(), 1);
  assert.notEqual(snapshot('7d'), first);
  assert.equal(pricingReads(), 2);
  const beforeMidnight = snapshot('today');
  time += 500;
  const afterMidnight = snapshot('today');
  assert.notEqual(afterMidnight, beforeMidnight);
  assert.equal(afterMidnight.today, '2026-12-07');
  time += 2000;
  assert.notEqual(snapshot('today'), afterMidnight);
  assert.equal(pricingReads(), 5);
});

test('invalid periods and retired scopes are rejected before reading usage', () => {
  const { snapshot, requests, pricingReads } = fixture();
  for (const scope of ['current', 'bogus']) assert.throws(() => snapshot('all', scope), /Invalid usage scope/);
  assert.throws(() => snapshot('../secrets', 'all'), /Invalid usage scope/);
  assert.equal(pricingReads(), 0);
  assert.deepEqual(requests, []);
});

test('recent requests are newest first, capped at 100, and expose display fields only', () => {
  const raw = Array.from({ length: 110 }, (_, index) => ({
    ...call('2026-12-07T08:00:00+08:00', index, 80, 10),
    ts: now - (109 - index) * 1000, id: `${A}:${index}`, convId: A, convShort: A.slice(0, 6),
    modelDisplay: 'Model A', prompt: 'private content', total: 999999,
  }));
  const result = fixture(raw).snapshot('all').recentCalls;
  assert.equal(result.length, 100);
  assert.equal(result[0].ts, now);
  assert.equal(result.at(-1).ts, now - 99000);
  assert.equal(result[0].display, 'Model A');
  assert.equal(result[0].total, 199);
  assert.equal(new Set(result.map(c => c.id)).size, 100);
  assert.deepEqual(Object.keys(result[0]).sort(), ['cache', 'display', 'id', 'input', 'output', 'total', 'ts']);
  assert.ok(!JSON.stringify(result).includes(A));
  assert.ok(!JSON.stringify(result).includes('private content'));
});

test('recent requests preserve upstream tie order and stable identifiers across refreshes', () => {
  const raw = [3, 2, 1].map(index => ({ ...call('2026-12-07T08:00:00+08:00', index, 0, 0), id: `${A}:${index}`, step: 1 }));
  const { snapshot } = fixture(raw);
  const first = snapshot('7d').recentCalls;
  assert.deepEqual(first.map(c => c.input), [3, 2, 1]);
  assert.deepEqual(snapshot('30d').recentCalls.map(c => c.id), first.map(c => c.id));
  assert.deepEqual(fixture().snapshot('today').recentCalls, []);
});
