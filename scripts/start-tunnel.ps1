# Public quick tunnel for the MCP endpoint (no Cloudflare account needed).
# Only /api/mcp is reachable through the tunnel; src/proxy.ts answers 404 on
# every other path, and the endpoint still requires the MCP_API_TOKEN bearer
# token. The URL changes every time the tunnel restarts.
# Usage: pwsh -File scripts/start-tunnel.ps1 [-Port 3010]
param([int]$Port = 3010)

$ErrorActionPreference = "Stop"
$dir = Join-Path $env:LOCALAPPDATA "cloudflared"
$exe = Join-Path $dir "cloudflared.exe"

if (-not (Test-Path $exe)) {
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  Write-Host "Downloading cloudflared..."
  Invoke-WebRequest -Uri "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -OutFile $exe
}

Write-Host "Starting tunnel to http://localhost:$Port (Ctrl+C to stop)"
& $exe tunnel --url "http://localhost:$Port" --no-autoupdate
