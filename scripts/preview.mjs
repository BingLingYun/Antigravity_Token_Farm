// Local development preview; the installed plugin is managed by Antigravity.
import http from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createUsageProvider, CONVERSATION_ID } from '../src/usage.mjs';

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const root = join(projectRoot, 'src', 'webview');
const runtime = join(projectRoot, '.runtime', 'preview');
mkdirSync(runtime, { recursive: true });
process.env.TZ = 'Asia/Shanghai';
process.env.TOKEN_MONITOR_NO_START = '1';
// Keep optional timing-cache writes in the ignored local runtime directory.
process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR = runtime;
const monitor = await import('../vendor/token-monitor/token-monitor.mjs');
const secret = randomBytes(24).toString('hex');
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/farm.css', ['farm.css', 'text/css; charset=utf-8']],
  ['/farm.js', ['farm.js', 'text/javascript; charset=utf-8']],
  ['/plants.js', ['plants.js', 'text/javascript; charset=utf-8']],
]);
const snapshot = createUsageProvider(monitor);
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const cookies = (req.headers.cookie || '').split(';').map(s => s.trim());
  if (url.searchParams.get('key') === secret) {
    const conversationId = url.searchParams.get('conversationId') || '';
    const location = CONVERSATION_ID.test(conversationId) ? '/?conversationId=' + encodeURIComponent(conversationId) : '/';
    res.writeHead(303, { Location: location, 'Set-Cookie': `farm_preview=${secret}; HttpOnly; SameSite=Strict; Path=/` });
    res.end(); return;
  }
  if (!cookies.includes(`farm_preview=${secret}`)) {
    res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('请从聊天中的完整预览链接打开。'); return;
  }
  if (req.method !== 'GET') { res.writeHead(405); res.end(); return; }
  try {
    if (url.pathname === '/api/farm') {
      const range = url.searchParams.get('range') || '30d';
      const scope = url.searchParams.get('scope') || 'all';
      const conversationId = url.searchParams.get('conversationId') || '';
      if (!['today', '7d', '30d', 'all'].includes(range) || !['all', 'current'].includes(scope) || (conversationId && !CONVERSATION_ID.test(conversationId))) { res.writeHead(400); res.end(); return; }
      const data = snapshot(range, scope, conversationId);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data)); return;
    }
    const asset = assets.get(url.pathname);
    if (!asset) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': asset[1] });
    res.end(readFileSync(join(root, asset[0])));
  } catch {
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '读取本地用量失败，请稍后重试。' }));
  }
});
server.listen(0, '127.0.0.1', () => {
  const info = { url: `http://127.0.0.1:${server.address().port}/?key=${secret}`, pid: process.pid };
  writeFileSync(join(runtime, 'server-info.json'), JSON.stringify(info), { mode: 0o600 });
  console.log(JSON.stringify(info));
});
