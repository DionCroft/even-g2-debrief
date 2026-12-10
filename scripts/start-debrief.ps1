param(
  [switch]$Install,
  [string]$HostIp = ""
)

$ErrorActionPreference = "Stop"
$ProjectDir = Split-Path -Parent $PSScriptRoot
$AppDir = Join-Path $ProjectDir "app"
$AppEnv = Join-Path $AppDir ".env"
$AppEnvExample = Join-Path $AppDir ".env.example"

if (-not (Test-Path -LiteralPath $AppEnv)) {
  Copy-Item -LiteralPath $AppEnvExample -Destination $AppEnv
  Write-Host "Created app/.env from app/.env.example." -ForegroundColor Yellow
}

if ($Install -or -not (Test-Path -LiteralPath (Join-Path $AppDir "node_modules"))) {
  Write-Host "Preparing Debrief dependencies..." -ForegroundColor Cyan
  Push-Location $AppDir
  try {
    npm.cmd install
  } finally {
    Pop-Location
  }
}

if (-not $HostIp.Trim()) {
  $candidate = Get-NetIPConfiguration |
    Where-Object { $_.IPv4DefaultGateway -and $_.IPv4Address } |
    Select-Object -First 1
  $HostIp = if ($candidate -and $candidate.IPv4Address) {
    $candidate.IPv4Address[0].IPAddress
  } else {
    "YOUR-PC-IP"
  }
}

Write-Host ""
Write-Host "Starting standalone Debrief..." -ForegroundColor Green
Write-Host "Frontend URL: http://${HostIp}:5173"
Write-Host "Even Hub QR:  npx evenhub qr --url `"http://${HostIp}:5173`""
Write-Host "Live data comes directly from public providers." -ForegroundColor Cyan
Write-Host "Press Ctrl+C to stop Debrief." -ForegroundColor Yellow
Write-Host ""

Push-Location $AppDir
try {
  npm.cmd run dev
} finally {
  Pop-Location
}
