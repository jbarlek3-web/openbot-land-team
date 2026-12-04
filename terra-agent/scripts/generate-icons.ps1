# Generates the Shadow OS PWA icons (any + maskable) into public/icons.
# Usage: pwsh -File scripts/generate-icons.ps1
Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot "..\public\icons"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$forest = [System.Drawing.Color]::FromArgb(20, 46, 37)   # forest-950
$paper  = [System.Drawing.Color]::FromArgb(244, 241, 232)
$ochre  = [System.Drawing.Color]::FromArgb(196, 148, 62)

function New-Icon {
    param([int]$Size, [string]$File, [double]$Scale)

    $bmp = New-Object System.Drawing.Bitmap $Size, $Size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias

    $g.Clear($forest)

    # Ochre baseline rule, lower third.
    $ruleHeight = [Math]::Max(2, [int]($Size * 0.012))
    $brush = New-Object System.Drawing.SolidBrush $ochre
    $g.FillRectangle($brush, [int]($Size * 0.30), [int]($Size * 0.70), [int]($Size * 0.40), $ruleHeight)

    # Serif monogram.
    $fontSize = [single]($Size * 0.52 * $Scale)
    $font = New-Object System.Drawing.Font "Georgia", $fontSize, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
    $textBrush = New-Object System.Drawing.SolidBrush $paper
    $format = New-Object System.Drawing.StringFormat
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $rect = New-Object System.Drawing.RectangleF 0, 0, $Size, ([single]($Size * 0.92))
    $g.DrawString("S", $font, $textBrush, $rect, $format)

    $path = Join-Path $outDir $File
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)

    $format.Dispose(); $font.Dispose(); $textBrush.Dispose(); $brush.Dispose(); $g.Dispose(); $bmp.Dispose()
    Write-Host "wrote $path"
}

New-Icon -Size 192 -File "icon-192.png" -Scale 1.0
New-Icon -Size 512 -File "icon-512.png" -Scale 1.0
# Maskable: glyph kept inside the 80% safe zone.
New-Icon -Size 512 -File "maskable-512.png" -Scale 0.72
