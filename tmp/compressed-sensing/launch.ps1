param([switch]$NoBrowser, [switch]$Dev, [switch]$Preview, [switch]$InstallOnly, [switch]$BuildOnly)
$ErrorActionPreference = 'Stop'
if ($InstallOnly -or $BuildOnly) { Write-Host 'CS Lab is buildless and has no dependencies.'; exit 0 }
$runtime = Get-Command node -ErrorAction SilentlyContinue
if ($runtime) {
    $nodeArgs = @((Join-Path $PSScriptRoot 'server.cjs'))
    if (-not $NoBrowser) { $nodeArgs += '--open' }
    & $runtime.Source @nodeArgs
    exit $LASTEXITCODE
}
if ($NoBrowser) { Write-Host (Join-Path $PSScriptRoot 'index.html'); exit 0 }
Start-Process -FilePath (Join-Path $PSScriptRoot 'index.html')
