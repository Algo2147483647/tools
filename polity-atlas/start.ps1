param([int]$Port = 5190)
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
if (-not (Test-Path -LiteralPath 'node_modules/vite/bin/vite.js')) { throw 'Dependencies are missing. Run npm ci with Node.js 22.12 or newer first.' }
$env:PATH = (Split-Path -Parent $atlasNode) + [IO.Path]::PathSeparator + $env:PATH
& $atlasNode node_modules/vite/bin/vite.js --host 127.0.0.1 --port $Port --strictPort
