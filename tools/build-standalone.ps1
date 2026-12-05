<#
  Builds one self-contained HTML file from the panel (extension/client): CSS and JS inlined.
  Used for the live demo on the website (docs/demo.html) and the prototype in the Obsidian vault.
  Run:  powershell -ExecutionPolicy Bypass -File tools\build-standalone.ps1 [-Out "path1;path2"]
#>
param([string]$Out = "")
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$client = Join-Path $root "extension\client"
$utf8 = New-Object System.Text.UTF8Encoding $false

function Read-Utf8([string]$path) { [IO.File]::ReadAllText($path, $utf8) }

$html = Read-Utf8 (Join-Path $client "index.html")
$css = Read-Utf8 (Join-Path $client "css\antik.css")
$html = $html.Replace('<link rel="stylesheet" href="css/antik.css">', "<style>`n$css</style>")
foreach ($js in "curve", "bridge", "theme", "app") {
  $code = Read-Utf8 (Join-Path $client "js\$js.js")
  $html = $html.Replace("<script src=""js/$js.js""></script>", "<script>`n$code</script>")
}
$html = $html.Replace("<title>Antik</title>", "<title>Antik - live demo</title>")

$targets = @($Out.Split(";") | Where-Object { $_.Trim() } | ForEach-Object { $_.Trim() })
if (-not $targets.Count) { $targets = @(Join-Path $root "docs\demo.html") }
foreach ($o in $targets) {
  if (-not [IO.Path]::IsPathRooted($o)) { $o = Join-Path $root $o }
  $dir = Split-Path -Parent $o
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
  [IO.File]::WriteAllText($o, $html, $utf8)
  Write-Host "  + $o"
}
