<#
  Antik installer for Windows.

  Two ways to run it:
    1. Download the ZIP from GitHub, unzip it, double-click "install.cmd".
    2. Or paste this into PowerShell:
       irm https://raw.githubusercontent.com/Bxldia/antik/main/install.ps1 | iex

  What it does (nothing else):
    - copies the Antik panel to %APPDATA%\Adobe\CEP\extensions\antik
    - allows unsigned panels for your user (HKCU\Software\Adobe\CSXS.9 to .16, PlayerDebugMode = 1)
  No admin rights needed. Undo everything with uninstall.cmd.
#>
$ErrorActionPreference = "Stop"
$Owner = "Bxldia"
$Repo = "antik"
$Branch = "main"

function Write-Lav([string]$text) { Write-Host $text -ForegroundColor Magenta }
function Write-Step([string]$text) { Write-Host "  > " -ForegroundColor Magenta -NoNewline; Write-Host $text }
function Write-Done([string]$text) { Write-Host "  + " -ForegroundColor Green -NoNewline; Write-Host $text }

Write-Host ""
Write-Lav "      _          _   _ _"
Write-Lav "     / \   _ __ | |_(_) | __"
Write-Lav "    / _ \ | '_ \| __| | |/ /"
Write-Lav "   / ___ \| | | | |_| |   <"
Write-Lav "  /_/   \_\_| |_|\__|_|_|\_\"
Write-Host ""
Write-Host "  The free graph editor for After Effects" -ForegroundColor Gray
Write-Host ""

# 1. Find the panel files: next to this script, or download them from GitHub
$source = $null
$temp = $null
if ($PSScriptRoot -and (Test-Path (Join-Path $PSScriptRoot "extension\CSXS\manifest.xml"))) {
  $source = Join-Path $PSScriptRoot "extension"
  Write-Step "Using the files in $PSScriptRoot"
} else {
  Write-Step "Downloading Antik from github.com/$Owner/$Repo ..."
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $temp = Join-Path ([IO.Path]::GetTempPath()) ("antik-" + [Guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $temp | Out-Null
  $zip = Join-Path $temp "antik.zip"
  Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/$Owner/$Repo/archive/refs/heads/$Branch.zip" -OutFile $zip
  Expand-Archive -Path $zip -DestinationPath $temp -Force
  $source = Join-Path $temp "$Repo-$Branch\extension"
  if (-not (Test-Path (Join-Path $source "CSXS\manifest.xml"))) { throw "The download doesn't contain the Antik panel." }
  Write-Done "Downloaded"
}

# 2. After Effects running? Antik shows up after a restart.
$aeRunning = $null -ne (Get-Process -Name "AfterFX" -ErrorAction SilentlyContinue)

# 3. Copy the panel
$target = Join-Path $env:APPDATA "Adobe\CEP\extensions\antik"
Write-Step "Installing to $target"
if (Test-Path $target) { Remove-Item -Recurse -Force $target }
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Path (Join-Path $source "*") -Destination $target -Recurse -Force
Get-ChildItem -Path $target -Recurse -File | Unblock-File -ErrorAction SilentlyContinue
Write-Done "Panel copied"

# 4. Allow unsigned panels (needed because Antik isn't a signed ZXP yet)
foreach ($v in 9..16) {
  $key = "HKCU:\Software\Adobe\CSXS.$v"
  if (-not (Test-Path $key)) { New-Item -Path $key -Force | Out-Null }
  Set-ItemProperty -Path $key -Name "PlayerDebugMode" -Value "1" -Type String
}
Write-Done "Unsigned panels allowed for your user (CSXS 9 to 16)"

if ($temp) { Remove-Item -Recurse -Force $temp -ErrorAction SilentlyContinue }

Write-Host ""
Write-Lav "  Antik is installed."
Write-Host ""
if ($aeRunning) {
  Write-Host "  After Effects is open: save your work and restart it." -ForegroundColor Yellow
}
Write-Host "  In After Effects: Window > Extensions > Antik"
Write-Host "  Your Collection and settings live in %APPDATA%\Antik and stay when you update." -ForegroundColor Gray
Write-Host ""
