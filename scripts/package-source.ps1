$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$version = (Get-Content -LiteralPath (Join-Path $projectRoot 'plugin/plugin.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
$stageRoot = Join-Path $projectRoot ('.test-runtime/source-package-' + [Guid]::NewGuid().ToString('N'))
$stage = Join-Path $stageRoot 'antigravity-token-farm'
$dist = Join-Path $projectRoot 'dist'
$zip = Join-Path $dist "antigravity-token-farm-$version-source.zip"
$tempZip = Join-Path $stageRoot 'source.zip'

# An allowlist keeps logs, credentials, historical drafts and local settings out of releases.
$sourceFiles = @(
  '.gitignore', '.gitattributes', '.editorconfig', '.github/workflows/ci.yml',
  'package.json', 'README.md', 'LICENSE', 'NOTICE.md', 'docs/development.md', 'docs/data.md',
  'plugin/plugin.json', 'plugin/assets/logo.svg', 'plugin/assets/preview-farm.png', 'plugin/assets/preview-collection.png',
  'plugin/skills/token-farm/SKILL.md', 'plugin/sidecars/token_farm/sidecar.json', 'plugin/sidecars/token_farm/package.json',
  'plugin/sidecars/token_farm/main.mjs', 'plugin/sidecars/token_farm/routes.mjs',
  'scripts/build.mjs', 'scripts/install.ps1', 'scripts/package.ps1', 'scripts/package-source.ps1',
  'scripts/run-powershell.mjs', 'scripts/preview.mjs',
  'src/usage.mjs', 'src/webview/index.html', 'src/webview/farm.js', 'src/webview/farm.css', 'src/webview/plants.js',
  'tests/plugin.test.mjs', 'tests/sdk.test.mjs', 'tests/usage.test.mjs', 'tests/install.test.ps1', 'tests/source-package.test.ps1',
  'vendor/token-monitor/token-monitor.mjs', 'vendor/token-monitor/LICENSE', 'vendor/token-monitor/NOTICE.md'
)
$files = foreach ($relative in $sourceFiles) {
  $cursor = $projectRoot
  foreach ($segment in ($relative -split '[/\\]')) {
    $cursor = Join-Path $cursor $segment
    $entry = Get-Item -LiteralPath $cursor -Force
    if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Linked source path is not allowed: $relative" }
  }
  if ($entry.PSIsContainer) { throw "Expected a source file: $relative" }
  $entry
}
New-Item -ItemType Directory -Path $stage, $dist -Force | Out-Null
foreach ($file in $files) {
  if ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Linked source file is not allowed: $($file.Name)" }
  $fullPath = [IO.Path]::GetFullPath($file.FullName)
  if (-not $fullPath.StartsWith($projectRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Source path is outside workspace.' }
  $relative = $fullPath.Substring($projectRoot.Length + 1)
  $destination = Join-Path $stage $relative
  New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
  Copy-Item -LiteralPath $fullPath -Destination $destination
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($stage, $tempZip, [IO.Compression.CompressionLevel]::Optimal, $true)
Move-Item -LiteralPath $tempZip -Destination $zip -Force
Write-Output "Source files: $($files.Count)"
Get-FileHash -LiteralPath $zip -Algorithm SHA256 | Format-List
