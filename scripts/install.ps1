[CmdletBinding()]
param(
  [string]$SourcePath,
  [string]$ConfigRoot = (Join-Path $env:USERPROFILE '.gemini\config'),
  [string]$NodePath
)
$ErrorActionPreference = 'Stop'
$pluginName = 'antigravity-token-farm'
if (-not $SourcePath) {
  if (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'plugin.json')) { $SourcePath = $PSScriptRoot }
  else { $SourcePath = Join-Path $PSScriptRoot '..\dist\antigravity-token-farm' }
}
$source = (Resolve-Path -LiteralPath $SourcePath).Path
$configDir = [IO.Path]::GetFullPath($ConfigRoot)
$pluginsDir = Join-Path $configDir 'plugins'
$target = Join-Path $pluginsDir $pluginName
if ($source.TrimEnd('\') -eq $target.TrimEnd('\')) { throw 'Source and installation destination must differ.' }
$manifest = Get-Content -LiteralPath (Join-Path $source 'plugin.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if ($manifest.name -ne $pluginName) { throw 'Source is not a Token Farm plugin package.' }
if (-not $NodePath) { $NodePath = (Get-Command node -ErrorAction Stop).Source }
$node = (Resolve-Path -LiteralPath $NodePath).Path
$nodeVersion = & $node --version
if ($LASTEXITCODE -ne 0 -or $nodeVersion -notmatch '^v(\d+)\.' -or [int]$Matches[1] -lt 18) { throw 'Node.js 18 or later is required.' }
$files = @(
  'plugin.json', 'README.md', 'LICENSE', 'NOTICE.md', 'install.ps1', 'assets\logo.svg', 'skills\token-farm\SKILL.md',
  'assets\preview-farm.png', 'assets\preview-collection.png',
  'sidecars\token_farm\sidecar.json', 'sidecars\token_farm\package.json', 'sidecars\token_farm\main.mjs',
  'sidecars\token_farm\routes.mjs', 'sidecars\token_farm\usage.mjs', 'sidecars\token_farm\index.html',
  'sidecars\token_farm\farm.js', 'sidecars\token_farm\farm.css', 'sidecars\token_farm\plants.js',
  'sidecars\token_farm\vendor\token-monitor.mjs', 'sidecars\token_farm\vendor\LICENSE', 'sidecars\token_farm\vendor\NOTICE.md'
)
foreach ($file in $files) { if (-not (Test-Path -LiteralPath (Join-Path $source $file) -PathType Leaf)) { throw "Package is incomplete: $file" } }
if (Test-Path -LiteralPath $target) {
  $existing = Join-Path $target 'plugin.json'
  if (-not (Test-Path -LiteralPath $existing) -or (Get-Content -LiteralPath $existing -Raw -Encoding UTF8 | ConvertFrom-Json).name -ne $pluginName) { throw 'Destination belongs to another package; nothing was overwritten.' }
  if ((Get-Item -LiteralPath $target).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Destination is a link; use a normal plugin directory for installation.' }
}
$configFile = Join-Path $configDir 'config.json'
$originalConfig = if (Test-Path -LiteralPath $configFile) { [IO.File]::ReadAllText($configFile) } else { $null }
$config = if ($null -ne $originalConfig) { $originalConfig | ConvertFrom-Json } else { [pscustomobject]@{} }
if (-not $config.PSObject.Properties['sidecars']) { $config | Add-Member -NotePropertyName sidecars -NotePropertyValue ([pscustomobject]@{}) }
$sidecarId = "$pluginName/token_farm"
if (-not $config.sidecars.PSObject.Properties[$sidecarId]) { $config.sidecars | Add-Member -NotePropertyName $sidecarId -NotePropertyValue ([pscustomobject]@{schemaVersion=1;resolvedPermissions=[pscustomobject]@{}}) }
$config.sidecars.$sidecarId | Add-Member -NotePropertyName enabled -NotePropertyValue $true -Force

$stamp = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [Guid]::NewGuid().ToString('N').Substring(0,8)
$backupRoot = Join-Path $configDir ('token-farm-backups\' + $stamp)
$stage = Join-Path $backupRoot 'staged-plugin'
$backupPlugin = Join-Path $backupRoot 'previous-plugin'
function Assert-WithinConfig([string]$Path) {
  $absolute = [IO.Path]::GetFullPath($Path)
  if (-not $absolute.StartsWith($configDir.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Installation path is outside the intended config directory.' }
}
foreach ($path in @($stage, $target, $backupPlugin)) { Assert-WithinConfig $path }
New-Item -ItemType Directory -Path $stage -Force | Out-Null
foreach ($file in $files) {
  $destination = Join-Path $stage $file
  New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
  Copy-Item -LiteralPath (Join-Path $source $file) -Destination $destination
}
# Pin the discovered Node executable so the editor does not depend on a stale PATH.
$sidecarFile = Join-Path $stage 'sidecars\token_farm\sidecar.json'
$sidecar = Get-Content -LiteralPath $sidecarFile -Raw -Encoding UTF8 | ConvertFrom-Json
$sidecar.command = $node
[IO.File]::WriteAllText($sidecarFile, ($sidecar | ConvertTo-Json -Depth 20), [Text.UTF8Encoding]::new($false))
$currentConfig = if (Test-Path -LiteralPath $configFile) { [IO.File]::ReadAllText($configFile) } else { $null }
if ($currentConfig -cne $originalConfig) { throw 'Antigravity settings changed during preparation; rerun installation to preserve those changes.' }
if ($null -ne $originalConfig) { [IO.File]::WriteAllText((Join-Path $backupRoot 'config.before.json'), $originalConfig, [Text.UTF8Encoding]::new($false)) }
New-Item -ItemType Directory -Path $pluginsDir -Force | Out-Null
if (Test-Path -LiteralPath $target) { Move-Item -LiteralPath $target -Destination $backupPlugin }
Move-Item -LiteralPath $stage -Destination $target
$tempConfig = Join-Path $configDir ('token-farm-config-' + $stamp + '.tmp')
[IO.File]::WriteAllText($tempConfig, ($config | ConvertTo-Json -Depth 100), [Text.UTF8Encoding]::new($false))
Move-Item -LiteralPath $tempConfig -Destination $configFile -Force
Write-Output "Installed: $target"
Write-Output "Backup: $backupRoot"
Write-Output 'Open Antigravity > conversation menu > Extensions > Token Farm.'
