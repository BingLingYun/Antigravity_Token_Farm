import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { registerRoutes } from '../plugin/sidecars/token_farm/routes.mjs';

const root = new URL('../dist/antigravity-token-farm/sidecars/token_farm/', import.meta.url);
class Response { constructor(body, options = {}) { this.body = body; Object.assign(this, { status: 200 }, options); } }
function fixture(snapshot = range => ({ range, scope: 'all', recentCalls: [] })) {
  const pages = new Map(), apis = new Map();
  registerRoutes({ page: (path, handler) => pages.set(path, handler), api: (path, handler, method) => apis.set(`${method} ${path}`, handler) }, Response, fileURLToPath(root), snapshot);
  return { pages, apis };
}
test('plugin serves complete assets and loads host preload before frontend scripts', () => {
  const { pages, apis } = fixture();
  const html = pages.get('/')();
  assert.match(html.body, /src="\/preload\.js"/);
  assert.ok(html.body.indexOf('/preload.js') < html.body.indexOf('/farm.js'));
  assert.equal(html.headers['Cache-Control'], 'no-store');
  for (const route of ['/farm.css', '/farm.js', '/plants.js']) assert.ok(apis.get(`GET ${route}`)().body.length > 100);
  assert.equal(apis.has('GET /usage.mjs'), false);
  assert.equal(apis.has('GET /../vendor/token-monitor.mjs'), false);
});
test('usage endpoint is POST for host authentication, validates scope, and hides internal failures', () => {
  const { apis } = fixture();
  assert.equal(apis.has('GET /api/farm'), false);
  const handler = apis.get('POST /api/farm');
  for (const range of ['today', '7d', '30d', 'all']) assert.equal(JSON.parse(handler({ range }).body).range, range);
  assert.equal(handler({ range: '../secret' }).status, 400);
  assert.equal(handler({ scope: 'current' }).status, 400);
  const failure = fixture(() => { throw new Error('private/path/transcript.jsonl'); }).apis.get('POST /api/farm')({});
  assert.equal(failure.status, 500);
  assert.ok(!failure.body.includes('transcript'));
});
test('distribution is self-contained and excludes preview logs, data and SDK', () => {
  const dist = new URL('../dist/antigravity-token-farm/', import.meta.url);
  const files = [];
  function walk(dir, prefix = '') { for (const entry of readdirSync(dir, {withFileTypes:true})) { const rel = prefix + entry.name; if (entry.isDirectory()) walk(join(dir, entry.name), rel + '/'); else files.push(rel); } }
  walk(fileURLToPath(dist));
  assert.equal(files.length, 21);
  assert.ok(files.every(path => !/\.runtime|node_modules|\.test\.|transcript|server-info/.test(path)));
  const plugin = JSON.parse(readFileSync(new URL('plugin.json', dist)));
  assert.equal(plugin.name, 'antigravity-token-farm');
  assert.match(readFileSync(new URL('skills/token-farm/SKILL.md', dist), 'utf8'), /sidecar:\/\/antigravity-token-farm\/token_farm\//);
  assert.deepEqual(readFileSync(new URL('vendor/token-monitor.mjs', root)), readFileSync(new URL('../vendor/token-monitor/token-monitor.mjs', import.meta.url)));
  assert.equal(createHash('sha256').update(readFileSync(new URL('vendor/token-monitor.mjs', root))).digest('hex'), '103e03277b320cbf93f1aa810c6fdb458d43575d257669295a20ce2bc438f126', 'Preserve upstream parser bytes, including line endings');
  const previewPaths = [...readFileSync(new URL('README.md', dist), 'utf8').matchAll(/!\[[^\]]*\]\(([^)]+)\)|<img\b[^>]*\bsrc="([^"]+)"/g)].map(match => match[1] || match[2]);
  assert.equal(previewPaths.length, 2);
  for (const path of previewPaths) {
    assert.ok(files.includes(path), `README image is missing from distribution: ${path}`);
    assert.equal(readFileSync(new URL(path, dist)).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  }
});
