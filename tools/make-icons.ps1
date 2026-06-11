# Generates PNG favicons + the default Open Graph image from the brand marks.
# Run from repo root:  pwsh tools/make-icons.ps1
# (Windows-only convenience — outputs are committed, so this rarely needs re-running.)
Add-Type -AssemblyName System.Drawing

$img = Join-Path $PSScriptRoot "..\src\assets\img"
$spruce = [System.Drawing.Color]::FromArgb(0x16, 0x30, 0x2B)
$brass  = [System.Drawing.Color]::FromArgb(0xA8, 0x84, 0x2C)
$steam  = [System.Drawing.Color]::FromArgb(0xF6, 0xF4, 0xEF)
$sage   = [System.Drawing.Color]::FromArgb(0xC9, 0xD4, 0xC5)

function New-RoundedRect([System.Drawing.RectangleF]$r, [float]$radius) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $radius * 2
  $p.AddArc($r.X, $r.Y, $d, $d, 180, 90)
  $p.AddArc($r.Right - $d, $r.Y, $d, $d, 270, 90)
  $p.AddArc($r.Right - $d, $r.Bottom - $d, $d, $d, 0, 90)
  $p.AddArc($r.X, $r.Bottom - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function Draw-Steam([System.Drawing.Graphics]$g, [float]$s, [float]$penW) {
  # Bezier curls matching favicon.svg (64-unit viewBox), scaled by $s
  $pen = New-Object System.Drawing.Pen($brass, $penW)
  $pen.StartCap = "Round"; $pen.EndCap = "Round"
  $g.DrawBezier($pen, 20*$s,47*$s, 25*$s,41*$s, 15*$s,36*$s, 20*$s,28*$s)
  $g.DrawBezier($pen, 32*$s,50*$s, 38*$s,42*$s, 26*$s,35*$s, 32*$s,26*$s)
  $g.DrawBezier($pen, 44*$s,47*$s, 49*$s,41*$s, 39*$s,36*$s, 44*$s,28*$s)
  $pen.Dispose()
}

function New-Icon([int]$size, [string]$name) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = "AntiAlias"
  $s = $size / 64.0
  $rect = New-Object System.Drawing.RectangleF(0, 0, $size, $size)
  $path = New-RoundedRect $rect (14 * $s)
  $brush = New-Object System.Drawing.SolidBrush($spruce)
  $g.FillPath($brush, $path)
  Draw-Steam $g $s (3.5 * $s)
  $bmp.Save((Join-Path $img $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $brush.Dispose(); $path.Dispose()
  Write-Host "wrote $name ($size px)"
}

New-Icon 32  "favicon-32.png"
New-Icon 180 "apple-touch-icon.png"
New-Icon 192 "icon-192.png"
New-Icon 512 "icon-512.png"

# ---- Open Graph default card (1200x630) ----
$w = 1200; $h = 630
$bmp = New-Object System.Drawing.Bitmap($w, $h)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = "AntiAlias"
$g.TextRenderingHint = "AntiAliasGridFit"
$g.Clear($spruce)

# faint oversized steam curls, right side
$ghost = [System.Drawing.Color]::FromArgb(38, $brass.R, $brass.G, $brass.B)
$pen = New-Object System.Drawing.Pen($ghost, 26)
$pen.StartCap = "Round"; $pen.EndCap = "Round"
$s = 11.0; $ox = 540; $oy = -40
$g.DrawBezier($pen, $ox+20*$s,$oy+47*$s, $ox+25*$s,$oy+41*$s, $ox+15*$s,$oy+36*$s, $ox+20*$s,$oy+28*$s)
$g.DrawBezier($pen, $ox+32*$s,$oy+50*$s, $ox+38*$s,$oy+42*$s, $ox+26*$s,$oy+35*$s, $ox+32*$s,$oy+26*$s)
$g.DrawBezier($pen, $ox+44*$s,$oy+47*$s, $ox+49*$s,$oy+41*$s, $ox+39*$s,$oy+36*$s, $ox+44*$s,$oy+28*$s)
$pen.Dispose()

$brassBrush = New-Object System.Drawing.SolidBrush($brass)
$steamBrush = New-Object System.Drawing.SolidBrush($steam)
$sageBrush  = New-Object System.Drawing.SolidBrush($sage)

$eyebrow = New-Object System.Drawing.Font("Segoe UI", 24, [System.Drawing.FontStyle]::Bold)
$display = New-Object System.Drawing.Font("Georgia", 96)
$tag     = New-Object System.Drawing.Font("Georgia", 30, [System.Drawing.FontStyle]::Italic)
$small   = New-Object System.Drawing.Font("Segoe UI", 22)

$g.DrawString("R E G I N A ' S   O R I G I N A L   D A Y   S P A", $eyebrow, $brassBrush, 80, 140)
$g.DrawString("Jane's Spa", $display, $steamBrush, 64, 200)
$g.DrawString("Beauty is our passion. Service is our obsession.", $tag, $sageBrush, 82, 390)
$g.DrawString("2323 Smith St., Regina, SK   |   1 (306) 757-8889", $small, $sageBrush, 84, 520)

$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
$ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]88)
$bmp.Save((Join-Path $img "og-default.jpg"), $enc, $ep)
$g.Dispose(); $bmp.Dispose()
Write-Host "wrote og-default.jpg (1200x630)"
