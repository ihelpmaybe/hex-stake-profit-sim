# One-liner launcher — picks a free port if 8787 is busy.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$port = if ($env:PORT) { [int]$env:PORT } else { 8787 }
function Test-Port([int]$p) {
  try {
    $c = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
    return [bool]$c
  } catch { return $false }
}
if (Test-Port $port) {
  for ($i = 0; $i -lt 20; $i++) {
    $try = 8787 + $i
    if (-not (Test-Port $try)) { $port = $try; break }
  }
}
$env:PORT = "$port"
Write-Host "HEX stake P&L UI → http://127.0.0.1:$port/"
node src/server.js
