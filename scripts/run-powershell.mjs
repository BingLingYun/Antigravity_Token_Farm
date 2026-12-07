import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'win32') {
  console.error('Packaging requires Windows PowerShell. Run npm run build to build the plugin directory on other platforms.');
  process.exit(1);
}

// npm can inherit PowerShell 7 module paths. Windows PowerShell must discover
// its own compatible modules, otherwise commands such as Get-FileHash disappear.
const env = { ...process.env };
for (const key of Object.keys(env)) if (key.toLowerCase() === 'psmodulepath') delete env[key];
const result = spawnSync('powershell.exe', ['-NoProfile', '-File', join(dirname(fileURLToPath(import.meta.url)), 'package.ps1')], { env, stdio: 'inherit' });
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
