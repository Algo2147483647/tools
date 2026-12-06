param([int]$Port = 5173, [switch]$NoOpen)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$nodeCandidates = @()
$systemNode = Get-Command node -ErrorAction SilentlyContinue
if ($systemNode) { $nodeCandidates += $systemNode.Source }
$nodeCandidates += Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe'
$atlasNode = $null
foreach ($candidate in $nodeCandidates) {
    if (Test-Path -LiteralPath $candidate) {
        $versionString = & $candidate -p 'process.versions.node'
        if ([version]$versionString -ge [version]'22.12.0') { $atlasNode = $candidate; break }
    }
}
if (-not $atlasNode) { throw 'Install Node.js 22.12 or newer, then run npm ci.' }
$env:PATH = (Split-Path -Parent $atlasNode) + [IO.Path]::PathSeparator + $env:PATH
$launchArgs = @('scripts/start.mjs', "$Port")
if ($NoOpen) { $launchArgs += '--no-open' }
& $atlasNode @launchArgs
exit $LASTEXITCODE
