import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'dist', 'antigravity-token-farm');
const sidecar = join(target, 'sidecars', 'token_farm');
const webview = join(root, 'src', 'webview');
const vendor = join(root, 'vendor', 'token-monitor');
mkdirSync(sidecar, { recursive: true });
const pluginFiles = [
  'plugin.json', 'assets/logo.svg', 'assets/preview-farm.png', 'assets/preview-collection.png',
  'skills/token-farm/SKILL.md', 'sidecars/token_farm/sidecar.json', 'sidecars/token_farm/package.json',
  'sidecars/token_farm/main.mjs', 'sidecars/token_farm/routes.mjs',
];
for (const file of pluginFiles) {
  mkdirSync(dirname(join(target, file)), { recursive: true });
  cpSync(join(root, 'plugin', file), join(target, file));
}
for (const name of ['farm.js', 'farm.css', 'plants.js']) cpSync(join(webview, name), join(sidecar, name));
cpSync(join(root, 'src', 'usage.mjs'), join(sidecar, 'usage.mjs'));
mkdirSync(join(sidecar, 'vendor'), { recursive: true });
for (const name of ['token-monitor.mjs', 'LICENSE', 'NOTICE.md']) cpSync(join(vendor, name), join(sidecar, 'vendor', name));
let html = readFileSync(join(webview, 'index.html'), 'utf8');
html = html.replace('</head>', '<script src="/preload.js"></script></head>');
writeFileSync(join(sidecar, 'index.html'), html);
// Host preload applies inline body styles; preserve the user's chosen farm palette.
writeFileSync(join(sidecar, 'farm.css'), readFileSync(join(sidecar, 'farm.css'), 'utf8') + '\nbody{background:var(--tf-bg)!important;color:var(--tf-ink)!important;font-family:"Segoe UI","Microsoft YaHei",sans-serif!important}\n');
// Source README paths are relative to the repository; installed assets live at the plugin root.
const readme = readFileSync(join(root, 'README.md'), 'utf8')
  .replaceAll('](plugin/assets/', '](assets/')
  .replaceAll('src="plugin/assets/', 'src="assets/')
  .replace(/\n<!-- repository-only:start -->[\s\S]*?<!-- repository-only:end -->\n/g, '\n');
writeFileSync(join(target, 'README.md'), readme);
cpSync(join(root, 'LICENSE'), join(target, 'LICENSE'));
cpSync(join(root, 'NOTICE.md'), join(target, 'NOTICE.md'));
cpSync(join(root, 'scripts', 'install.ps1'), join(target, 'install.ps1'));
console.log(target);
