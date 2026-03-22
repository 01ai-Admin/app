param(
  [int]$Port = 5173,
  [switch]$SkipInstall
)

$ErrorActionPreference = "Stop"

Write-Host "01ai-app start script" -ForegroundColor Cyan
Write-Host "Project: 01ai-app" -ForegroundColor DarkGray

if ($Port -lt 1 -or $Port -gt 65535) {
  throw "Port must be between 1 and 65535."
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js is required but was not found in PATH."
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw "npm is required but was not found in PATH."
}

Set-Location $PSScriptRoot

if (-not $SkipInstall) {
  if (-not (Test-Path (Join-Path $PSScriptRoot "node_modules"))) {
    Write-Host "Installing dependencies..." -ForegroundColor Yellow
    npm install
  }
}

Write-Host "Starting 01ai-app dev server at http://127.0.0.1:$Port" -ForegroundColor Green
npm run dev -- --host 127.0.0.1 --port $Port
