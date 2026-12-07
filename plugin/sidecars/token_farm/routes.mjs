import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const assets = {
  '/farm.css': ['farm.css', 'text/css; charset=utf-8'],
  '/farm.js': ['farm.js', 'application/javascript; charset=utf-8'],
  '/plants.js': ['plants.js', 'application/javascript; charset=utf-8'],
};
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

export function registerRoutes(app, Response, root, snapshot) {
  app.page('/', () => new Response(readFileSync(join(root, 'index.html'), 'utf8'), { contentType: 'text/html; charset=utf-8', headers }));
  for (const [route, [file, contentType]] of Object.entries(assets)) {
    app.api(route, () => new Response(readFileSync(join(root, file), 'utf8'), { contentType, headers }), 'GET');
  }
  app.api('/api/farm', (data = {}) => {
    const range = data.range || '30d';
    if (!['today', '7d', '30d', 'all'].includes(range) || (data.scope && data.scope !== 'all')) {
      return new Response(JSON.stringify({ error: '无效的统计范围' }), { contentType: 'application/json; charset=utf-8', status: 400, headers });
    }
    try {
      return new Response(JSON.stringify(snapshot(range, 'all')), { contentType: 'application/json; charset=utf-8', headers });
    } catch {
      return new Response(JSON.stringify({ error: '暂时无法读取本地用量，请稍后重试。' }), { contentType: 'application/json; charset=utf-8', status: 500, headers });
    }
  }, 'POST');
}
