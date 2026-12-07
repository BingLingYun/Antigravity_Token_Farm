import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUsageProvider } from '../src/usage.mjs';

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const C = '33333333-3333-3333-3333-333333333333';
const UNKNOWN = '44444444-4444-4444-4444-444444444444';
const now = Date.parse('2026-12-07T12:00:00+08:00');
const call = (date, input, cache, output, model = 'a') => ({ ts: Date.parse(date), input, cache, output, model });
const transcripts = {
  [A]: { convId: A, calls: [call('2026-12-06T23:59:00+08:00', 10, 80, 10), ...Array.from({ length: 105 }, () => call('2026-12-07T00:00:00+08:00', 1, 8, 1))], subagents: [C, C.toUpperCase()] },
  [B]: { convId: B, calls: [call('2026-12-07T09:00:00+08:00', 900, 0, 100, 'b')], subagents: [] },
  [C]: { convId: C, calls: [call('2026-12-07T08:00:00+08:00', 2, 16, 2)], subagents: [A] },
};
const allDays = { '2025-12-01': { total: 50 }, '2026-12-06': { total: 100 }, '2026-12-07': { total: 2070 } };

function fixture(recent = []) {
  let receivedId;
  const monitor = {
    loadPricing: () => ({}),
    buildOverviewSnapshot: (range, pricing, etag, options = {}) => ({
      totals: { input: 1017, cache: 936, output: 217, totalTokens: 2170, callCount: 108, sessionCount: 3 },
      models: [{ model: 'a', display: 'Model A' }, { model: 'b', display: 'Model B' }],
      recentCalls: recent,
      heatmap: { year: options.year || 2026, years: [{ year: 2025, activeDays: 1 }, { year: 2026, activeDays: 2 }], days: Object.fromEntries(Object.entries(allDays).filter(([date]) => date.startsWith(String(options.year || 2026)))) },
    }),
    buildCurrentSnapshot: id => { receivedId = id; return { conversationId: id || A }; },
    parseTranscript: (dir, id) => transcripts[id.toLowerCase()] || null,
  };
  const snapshot = createUsageProvider(monitor, { appDataDirs: () => ['fixture'], exists: path => [A, B, C].some(id => path.includes(id)), now: () => now });
  return { snapshot, receivedId: () => receivedId };
}

test('current scope uses every call, excludes other chats, and deduplicates cyclic subagents', () => {
  const { snapshot } = fixture();
  const current = snapshot('all', 'current', A);
  assert.equal(current.totals.totalTokens, 1170);
  assert.equal(current.totals.callCount, 107);
  assert.equal(current.totals.sessionCount, 1);
  assert.equal(current.models.length, 1);
  assert.equal(current.models[0].display, 'Model A');
  assert.equal(current.models[0].total, 1170);
  assert.equal(current.conversation.resolution, 'provided');
  assert.equal(current.days['2026-12-06'].total, 100);
  assert.equal(current.days['2026-12-07'].total, 1070);
  assert.equal(current.totals.totalTokens, current.totals.input + current.totals.cache + current.totals.output);
  assert.deepEqual(current.collectedDates.sort(), Object.keys(allDays).sort());
});

test('today uses Shanghai midnight while retaining full history for farm navigation', () => {
  const { snapshot } = fixture();
  const result = snapshot('today', 'current', A);
  assert.equal(result.today, '2026-12-07');
  assert.equal(result.totals.totalTokens, 1070);
  assert.equal(result.totals.callCount, 106);
  assert.equal(result.days['2026-12-06'].total, 100);
});

test('scope and conversation switches cannot reuse another selection cache', () => {
  const { snapshot } = fixture();
  assert.equal(snapshot('all', 'all').totals.totalTokens, 2170);
  assert.equal(snapshot('all', 'current', A).totals.totalTokens, 1170);
  assert.equal(snapshot('all', 'current', B).totals.totalTokens, 1000);
  assert.equal(snapshot('all', 'current', A).totals.totalTokens, 1170);
});

test('standalone fallback is explicit; missing requested chat never falls back', () => {
  const { snapshot, receivedId } = fixture();
  assert.equal(snapshot('all', 'current').conversation.resolution, 'latest');
  const missing = snapshot('all', 'current', UNKNOWN);
  assert.equal(receivedId(), UNKNOWN);
  assert.equal(missing.conversation.found, false);
  assert.equal(missing.totals.totalTokens, 0);
  assert.deepEqual(missing.models, []);
  assert.deepEqual(missing.days, {});
  assert.equal(missing.collectedDates.length, 3);
});

test('invalid selections are rejected before filesystem lookup', () => {
  const { snapshot } = fixture();
  assert.throws(() => snapshot('all', 'current', '../secrets'));
  assert.throws(() => snapshot('all', 'bogus'));
  assert.throws(() => snapshot('bogus', 'all'));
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

test('current requests include child calls and respect period boundaries before truncation', () => {
  const { snapshot } = fixture();
  const result = snapshot('today', 'current', A).recentCalls;
  assert.equal(result.length, 100);
  assert.equal(result[0].ts, Date.parse('2026-12-07T08:00:00+08:00'));
  assert.equal(result[0].total, 20);
  assert.ok(result.every(c => c.ts >= Date.parse('2026-12-07T00:00:00+08:00')));
  assert.ok(result.every(c => c.display === 'Model A'));
  assert.equal(new Set(result.map(c => c.id)).size, 100);
  assert.deepEqual(snapshot('today', 'current', UNKNOWN).recentCalls, []);
});

test('recent requests preserve upstream tie order and stable identifiers across refreshes', () => {
  const raw = [3, 2, 1].map(index => ({ ...call('2026-12-07T08:00:00+08:00', index, 0, 0), id: `${A}:${index}`, step: 1 }));
  const { snapshot } = fixture(raw);
  const first = snapshot('7d').recentCalls;
  assert.deepEqual(first.map(c => c.input), [3, 2, 1]);
  assert.deepEqual(snapshot('30d').recentCalls.map(c => c.id), first.map(c => c.id));
  assert.deepEqual(fixture().snapshot('today').recentCalls, []);
});
