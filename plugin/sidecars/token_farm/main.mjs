import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createUsageProvider } from './usage.mjs';
import { registerRoutes } from './routes.mjs';

// Keep the same daily boundaries as the reviewed prototype and token monitor.
process.env.TZ = 'Asia/Shanghai';
process.env.TOKEN_MONITOR_NO_START = '1';

async function start() {
  if (!process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || !process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR) {
    throw new Error('请从 Antigravity 中打开 Token Farm。源码开发预览请在项目根目录运行 npm run preview。');
  }
  const { SidecarApp, Response } = await import('sidecar_sdk');
  const monitor = await import('./vendor/token-monitor.mjs');
  const app = new SidecarApp();
  registerRoutes(app, Response, dirname(fileURLToPath(import.meta.url)), createUsageProvider(monitor));
  await app.run();
  console.log('[token-farm] ready');
  const stop = async () => { await app.close(); process.exit(0); };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

start().catch(error => {
  console.error('[token-farm] ' + error.message);
  process.exitCode = 1;
});
