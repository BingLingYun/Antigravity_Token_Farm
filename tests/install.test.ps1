$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$testRoot = Join-Path $projectRoot ('.test-runtime\install-' + [Guid]::NewGuid().ToString('N'))
$configFile = Join-Path $testRoot 'config.json'
New-Item -ItemType Directory -Path $testRoot -Force | Out-Null
$fixture = '{"sidecars":{"existing/worker":{"enabled":true,"projectId":"keep-me"}},"userSettings":{"theme":"light"}}'
[IO.File]::WriteAllText($configFile, $fixture)
$installer = Join-Path $projectRoot 'scripts\install.ps1'
$node = (Get-Command node).Source
& $installer -ConfigRoot $testRoot -NodePath $node
$config = Get-Content -LiteralPath $configFile -Raw -Encoding UTF8 | ConvertFrom-Json
if ($config.sidecars.'existing/worker'.projectId -ne 'keep-me' -or $config.userSettings.theme -ne 'light') { throw 'Unrelated settings changed.' }
if ($config.sidecars.'antigravity-token-farm/token_farm'.enabled -ne $true) { throw 'Plugin was not enabled.' }
$target = Join-Path $testRoot 'plugins\antigravity-token-farm'
$sidecar = Get-Content -LiteralPath (Join-Path $target 'sidecars\token_farm\sidecar.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if ($sidecar.command -ne $node) { throw 'Node executable was not resolved.' }
foreach ($preview in @('preview-farm.png', 'preview-collection.png')) {
  $installedPreview = Join-Path $target ('assets\' + $preview)
  $builtPreview = Join-Path $projectRoot ('dist\antigravity-token-farm\assets\' + $preview)
  if ((Get-FileHash -LiteralPath $installedPreview).Hash -ne (Get-FileHash -LiteralPath $builtPreview).Hash) { throw "Installed preview does not match package: $preview" }
}
& $installer -ConfigRoot $testRoot -NodePath $node
$backups = @(Get-ChildItem -LiteralPath (Join-Path $testRoot 'token-farm-backups') -Directory)
if ($backups.Count -ne 2) { throw 'Upgrade backup was not created.' }
if (@($backups | Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'previous-plugin\plugin.json') }).Count -ne 1) { throw 'Previous plugin was not retained.' }
[IO.File]::WriteAllText((Join-Path $target 'plugin.json'), '{"name":"unrelated-plugin"}')
$rejected = $false
try { & $installer -ConfigRoot $testRoot -NodePath $node } catch { $rejected = $_.Exception.Message -like '*another package*' }
if (-not $rejected) { throw 'An unrelated plugin destination was not rejected.' }
Write-Output 'PASS: fresh install, bundled previews, settings preservation, resolved Node, upgrade backup, unrelated-package rejection.'
