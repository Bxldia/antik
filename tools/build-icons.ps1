# Renders the Antik logo (same geometry as assets/logo.svg, 64 x 64 units) to PNG files.
# Usage: powershell -ExecutionPolicy Bypass -File tools\build-icons.ps1
# Output: extension/icons/*.png (CEP panel icons), docs/apple-touch-icon.png, docs/og.png, assets/social-preview.png
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot

$lav  = [System.Drawing.Color]::FromArgb(255, 182, 166, 240)
$lavH = [System.Drawing.Color]::FromArgb(128, 182, 166, 240)
$text = [System.Drawing.Color]::FromArgb(255, 236, 232, 225)
$tile = [System.Drawing.Color]::FromArgb(255, 24, 24, 27)

function New-RoundRect([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

# Draws the mark in a 64-unit box at (ox, oy) scaled by s. $withTile draws the dark rounded tile.
function Draw-Logo($g, [single]$ox, [single]$oy, [single]$s, [bool]$withTile, $curveColor) {
  if ($withTile) {
    $rr = New-RoundRect $ox $oy (64 * $s) (64 * $s) (16 * $s)
    $g.FillPath((New-Object System.Drawing.SolidBrush $tile), $rr)
  }
  function P([single]$x, [single]$y) { New-Object System.Drawing.PointF ($ox + $x * $s), ($oy + $y * $s) }
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddBezier((P 12 50), (P 28 50), (P 24 14), (P 32 14))
  $path.AddBezier((P 32 14), (P 40 14), (P 36 50), (P 52 50))
  $pen = New-Object System.Drawing.Pen $curveColor, (5 * $s)
  $pen.StartCap = 'Round'; $pen.EndCap = 'Round'; $pen.LineJoin = 'Round'
  $g.DrawPath($pen, $path)
  $hp = New-Object System.Drawing.Pen $lavH, (2 * $s)
  $hp.StartCap = 'Round'; $hp.EndCap = 'Round'
  $g.DrawLine($hp, (P 21 38), (P 43 38))
  $b = New-Object System.Drawing.SolidBrush $text
  $r = 3.4 * $s
  $g.FillEllipse($b, ($ox + 21 * $s - $r), ($oy + 38 * $s - $r), 2 * $r, 2 * $r)
  $g.FillEllipse($b, ($ox + 43 * $s - $r), ($oy + 38 * $s - $r), 2 * $r, 2 * $r)
}

function New-Canvas([int]$w, [int]$h) {
  $bmp = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'; $g.TextRenderingHint = 'AntiAliasGridFit'
  $g.Clear([System.Drawing.Color]::Transparent)
  return @($bmp, $g)
}

function Save-Png($bmp, [string]$rel) {
  $path = Join-Path $root $rel
  New-Item -ItemType Directory -Force (Split-Path -Parent $path) | Out-Null
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  Write-Host "wrote $rel"
}

# CEP panel icons (23 x 23): mark only, no tile. Normal = muted, RollOver = lavender.
$muted = [System.Drawing.Color]::FromArgb(255, 160, 156, 150)
foreach ($v in @(@{n = "icon-normal.png"; c = $muted }, @{n = "icon-rollover.png"; c = $lav }, @{n = "icon-dark-normal.png"; c = $muted }, @{n = "icon-dark-rollover.png"; c = $lav })) {
  $bmp, $g = New-Canvas 23 23
  Draw-Logo $g -5.0 -4.5 0.5 $false $v.c
  Save-Png $bmp ("extension\icons\" + $v.n); $g.Dispose(); $bmp.Dispose()
}

# Apple touch icon 180 x 180
$bmp, $g = New-Canvas 180 180
$g.Clear($tile); Draw-Logo $g 0 0 (180 / 64) $false $lav
Save-Png $bmp "docs\apple-touch-icon.png"; $g.Dispose(); $bmp.Dispose()

# Social preview 1280 x 640 (GitHub social preview and og:image)
foreach ($rel in @("assets\social-preview.png", "docs\og.png")) {
  $bmp, $g = New-Canvas 1280 640
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point 1280, 640), ([System.Drawing.Color]::FromArgb(255, 28, 27, 33)), ([System.Drawing.Color]::FromArgb(255, 20, 20, 22))
  $g.FillRectangle($bg, 0, 0, 1280, 640)
  $glow = New-Object System.Drawing.Drawing2D.GraphicsPath
  $glow.AddEllipse(700, 40, 560, 560)
  $pg = New-Object System.Drawing.Drawing2D.PathGradientBrush $glow
  $pg.CenterColor = [System.Drawing.Color]::FromArgb(60, 182, 166, 240)
  $pg.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 182, 166, 240))
  $g.FillPath($pg, $glow)
  Draw-Logo $g 820 160 5 $true $lav
  $f1 = New-Object System.Drawing.Font "Segoe UI Semibold", 96, ([System.Drawing.GraphicsUnit]::Pixel)
  $f2 = New-Object System.Drawing.Font "Segoe UI", 34, ([System.Drawing.GraphicsUnit]::Pixel)
  $f3 = New-Object System.Drawing.Font "Segoe UI", 24, ([System.Drawing.GraphicsUnit]::Pixel)
  $x = 96
  foreach ($ch in "Antik".ToCharArray()) {
    $g.DrawString([string]$ch, $f1, (New-Object System.Drawing.SolidBrush $lav), $x, 200)
    $x += $g.MeasureString([string]$ch, $f1, 1000, [System.Drawing.StringFormat]::GenericTypographic).Width + 12
  }
  $g.DrawString("The free graph editor for After Effects.", $f2, (New-Object System.Drawing.SolidBrush $text), 100, 330)
  $g.DrawString("Shape a curve, save it, apply it with one click.", $f3, (New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 142, 138, 131))), 102, 384)
  Save-Png $bmp $rel; $g.Dispose(); $bmp.Dispose()
}
