import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { registerRoutes } from '../plugin/sidecars/token_farm/routes.mjs';

let sdkPath;
try { sdkPath = createRequire(join(homedir(), '.gemini', 'config', 'package.json')).resolve('sidecar_sdk'); } catch {}
test('installed host SDK serves assets and authenticates token usage requests', { skip: !sdkPath }, async () => {
  const token = randomBytes(16).toString('hex');
  const env = { ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:1', ANTIGRAVITY_CSRF_TOKEN: 'test-only', ANTIGRAVITY_SIDECAR_WEB_PORT: '0', ANTIGRAVITY_SIDECAR_UI_TOKEN: token };
  const before = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]));
  Object.assign(process.env, env);
  const { SidecarApp, Response } = await import(pathToFileURL(sdkPath));
  const app = new SidecarApp();
  registerRoutes(app, Response, fileURLToPath(new URL('../dist/antigravity-token-farm/sidecars/token_farm/', import.meta.url)), range => ({ range, scope:'all', totals:{totalTokens:10}, recentCalls:[] }));
  try {
    const server = await app.run();
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const path of ['/', '/farm.css', '/farm.js', '/plants.js', '/preload.js']) {
      const response = await fetch(base + path);
      assert.equal(response.status, 200, path);
      assert.ok((await response.text()).length > 100);
    }
    assert.equal((await fetch(base + '/api/farm', { method:'POST', body:'{}' })).status, 401);
    assert.equal((await fetch(base + '/api/farm')).status, 405);
    const response = await fetch(base + '/api/farm', { method:'POST', headers:{'X-Sidecar-Token':token,'Content-Type':'application/json'}, body:JSON.stringify({range:'7d',scope:'all'}) });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).range, '7d');
    assert.equal((await fetch(base + '/vendor/token-monitor.mjs')).status, 404);
  } finally {
    await app.close();
    for (const [key, value] of Object.entries(before)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
});
