param([switch]$Preview, [switch]$Dev, [switch]$InstallOnly, [switch]$BuildOnly, [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

. (Join-Path $PSScriptRoot '../scripts/node-runtime.ps1')
$studioNode = Initialize-ToolsProject -ProjectPath $PSScriptRoot
if ($InstallOnly) { exit 0 }
if ($Preview -or $BuildOnly) {
    & $studioNode node_modules/typescript/bin/tsc --noEmit
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    & $studioNode node_modules/vite/bin/vite.js build
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    if ($BuildOnly) { exit 0 }
    $studioArgs = @('node_modules/vite/bin/vite.js', 'preview')
} else {
    $studioArgs = @('node_modules/vite/bin/vite.js')
}
$studioArgs += @('--host', '127.0.0.1', '--port', '4173', '--strictPort')
if (-not $NoBrowser) { $studioArgs += '--open' }
Write-Host 'Vectora: http://127.0.0.1:4173/ (Ctrl+C to stop)'
& $studioNode @studioArgs
exit $LASTEXITCODE
