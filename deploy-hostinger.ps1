# Chandan DJ & Sounds — Hostinger Build & Package Script
# Builds the React + Vite frontend and copies production assets into backend/public/

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$FrontendDir = Join-Path $RootDir "frontend"
$BackendPublicDir = Join-Path $RootDir "backend\public"
$DistDir = Join-Path $FrontendDir "dist"

Write-Host "1. Building React + Vite frontend..." -ForegroundColor Cyan
Push-Location $FrontendDir
if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    npm ci --no-audit --no-fund
}
npm run build
Pop-Location

if (-not (Test-Path $DistDir)) {
    throw "Frontend build failed: $DistDir not found."
}

Write-Host "2. Cleaning previous Vite assets in backend/public..." -ForegroundColor Cyan
$AssetsDir = Join-Path $BackendPublicDir "assets"
if (Test-Path $AssetsDir) {
    Remove-Item -Path $AssetsDir -Recurse -Force
}

$OldFiles = @("index.html", "chandan-logo.jpg", "favicon.ico", "vite.svg")
foreach ($file in $OldFiles) {
    $target = Join-Path $BackendPublicDir $file
    if (Test-Path $target) {
        Remove-Item -Path $target -Force
    }
}

Write-Host "3. Copying frontend/dist into backend/public (preserving index.php, .htaccess, robots.txt, storage)..." -ForegroundColor Cyan
Copy-Item -Path (Join-Path $DistDir "*") -Destination $BackendPublicDir -Recurse -Force

Write-Host "Done! backend/public now serves the fresh React + Vite build via Laravel." -ForegroundColor Green
