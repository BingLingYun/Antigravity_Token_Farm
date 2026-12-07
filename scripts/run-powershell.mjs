import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = process.argv[2];
if (!['package.ps1', 'package-source.ps1'].includes(script)) {
  console.error('Choose package.ps1 or package-source.ps1.');
  process.exit(1);
}
if (process.platform !== 'win32') {
  console.error('Packaging requires Windows PowerShell. Build and test are available on all supported platforms.');
  process.exit(1);
}

// npm can inherit PowerShell 7 module paths. Windows PowerShell must discover
// its own compatible modules, otherwise commands such as Get-FileHash disappear.
const env = { ...process.env };
for (const key of Object.keys(env)) if (key.toLowerCase() === 'psmodulepath') delete env[key];
const result = spawnSync('powershell.exe', ['-NoProfile', '-File', join(dirname(fileURLToPath(import.meta.url)), script)], { env, stdio: 'inherit' });
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
