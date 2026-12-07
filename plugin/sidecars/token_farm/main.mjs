import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createUsageProvider } from './usage.mjs';
import { registerRoutes } from './routes.mjs';

async function start() {
  if (!process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || !process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR) {
    throw new Error('请从 Antigravity 中打开 Token Farm。');
  }
  const { SidecarApp, Response } = await import('sidecar_sdk');
  const app = new SidecarApp();
  registerRoutes(app, Response, dirname(fileURLToPath(import.meta.url)), createUsageProvider());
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
