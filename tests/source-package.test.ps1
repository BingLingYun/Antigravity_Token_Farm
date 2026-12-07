$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
& node (Join-Path $projectRoot 'scripts/run-powershell.mjs') package-source.ps1
if ($LASTEXITCODE -ne 0) { throw 'Initial source packaging failed.' }
$version = (Get-Content -LiteralPath (Join-Path $projectRoot 'plugin/plugin.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
$testRoot = Join-Path $projectRoot ('.test-runtime/source-check-' + [Guid]::NewGuid().ToString('N'))
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory((Join-Path $projectRoot "dist/antigravity-token-farm-$version-source.zip"), $testRoot)
$fixture = Join-Path $testRoot 'antigravity-token-farm'

# Ordinary editor settings and nested build output must never enter either release.
New-Item -ItemType Directory -Path (Join-Path $fixture 'plugin/.vscode'), (Join-Path $fixture 'src/dist') -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $fixture 'plugin/.vscode/settings.json'), '{"localFixture":true}')
[IO.File]::WriteAllText((Join-Path $fixture 'src/dist/ignored.js'), 'local fixture')
[IO.File]::WriteAllText((Join-Path $fixture '.env.local'), 'TEST_ONLY_LOCAL_VALUE=fixture')
& node (Join-Path $fixture 'scripts/build.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Fixture build failed.' }
$built = Join-Path $fixture 'dist/antigravity-token-farm'
if ((Get-ChildItem -LiteralPath $built -Recurse -Force -File).Count -ne 21) { throw 'Unexpected files in plugin build.' }
if (Test-Path -LiteralPath (Join-Path $built '.vscode/settings.json')) { throw 'Editor settings leaked into plugin.' }
& node (Join-Path $fixture 'scripts/run-powershell.mjs') package-source.ps1
if ($LASTEXITCODE -ne 0) { throw 'Fixture source packaging failed.' }
$archive = [IO.Compression.ZipFile]::OpenRead((Join-Path $fixture "dist/antigravity-token-farm-$version-source.zip"))
try {
  $paths = @($archive.Entries.FullName | ForEach-Object { $_.Replace('\', '/') })
  if ($paths | Where-Object { $_ -match '/(\.vscode|dist|\.runtime|\.test-runtime)/|/\.env' }) { throw 'Local files leaked into source ZIP.' }
  foreach ($required in @('.github/workflows/ci.yml', '.gitignore', 'src/webview/farm.js', 'vendor/token-monitor/LICENSE')) {
    if (('antigravity-token-farm/' + $required) -notin $paths) { throw "Missing source file: $required" }
  }
} finally { $archive.Dispose() }
Write-Output 'PASS: source archive completeness, ignored editor settings and nested build exclusion.'
