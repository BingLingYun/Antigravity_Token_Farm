$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
& node (Join-Path $PSScriptRoot 'build.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
$source = Join-Path $projectRoot 'dist\antigravity-token-farm'
$version = (Get-Content -LiteralPath (Join-Path $source 'plugin.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
$zip = Join-Path $projectRoot "dist\antigravity-token-farm-$version.zip"
$files = Get-ChildItem -LiteralPath $source -Recurse -File
if ($files.Count -ne 21 -or ($files | Where-Object { $_.FullName -match '\\.runtime\\|transcript\.jsonl|timings\.json|pricing\.json|server-info\.json' })) { throw 'Unexpected distribution contents; inspect before packaging.' }
Compress-Archive -LiteralPath $source -DestinationPath $zip -Force
Get-FileHash -LiteralPath $zip -Algorithm SHA256 | Format-List
