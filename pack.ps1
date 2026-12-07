# pack.ps1 — CleanCart packaging script
# Run this script from INSIDE the cleancart/ folder:
#   cd path\to\cleancart
#   .\pack.ps1
#
# Output: cleancart.zip in the same directory, ready for Chrome Web Store upload.

$ErrorActionPreference = "Stop"

$root      = $PSScriptRoot                          # cleancart/ folder
$zipPath   = Join-Path $root "cleancart.zip"

# Files and folders to INCLUDE in the ZIP
$include = @(
  "manifest.json",
  "sites.js",
  "content.js",
  "background.js",
  "popup.html",
  "popup.css",
  "popup.js",
  "icons"
)

# Remove old ZIP if it exists
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

# Create a temp staging directory
$stage = Join-Path $env:TEMP "cleancart_stage"
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Path $stage | Out-Null

# Copy included items to staging
foreach ($item in $include) {
  $src = Join-Path $root $item
  $dst = Join-Path $stage $item
  if (Test-Path $src -PathType Container) {
    Copy-Item $src $dst -Recurse
  } elseif (Test-Path $src) {
    Copy-Item $src $dst
  } else {
    Write-Warning "Item not found, skipping: $item"
  }
}

# Create ZIP from staging directory
Compress-Archive -Path "$stage\*" -DestinationPath $zipPath -Force

# Cleanup staging
Remove-Item $stage -Recurse -Force

$size = [math]::Round((Get-Item $zipPath).Length / 1KB, 1)
Write-Host ""
Write-Host "✅  cleancart.zip created ($size KB)" -ForegroundColor Green
Write-Host "    → $zipPath"
Write-Host ""
Write-Host "Upload at: https://chrome.google.com/webstore/devconsole/"
