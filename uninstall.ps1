<#
  Removes the Antik panel. Your Collection and settings (%APPDATA%\Antik) are kept,
  unless you run:  .\uninstall.ps1 -RemoveData
  The PlayerDebugMode setting is left as it is, because other panels may need it.
#>
param([switch]$RemoveData)
$ErrorActionPreference = "Stop"

$target = Join-Path $env:APPDATA "Adobe\CEP\extensions\antik"
if (Test-Path $target) {
  Remove-Item -Recurse -Force $target
  Write-Host "  + Antik panel removed" -ForegroundColor Green
} else {
  Write-Host "  Antik isn't installed." -ForegroundColor Gray
}

$data = Join-Path $env:APPDATA "Antik"
if ($RemoveData -and (Test-Path $data)) {
  Remove-Item -Recurse -Force $data
  Write-Host "  + Collection and settings removed" -ForegroundColor Green
} elseif (Test-Path $data) {
  Write-Host "  Your Collection is still in $data" -ForegroundColor Gray
}
Write-Host "  Restart After Effects to finish."
