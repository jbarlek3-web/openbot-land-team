# Cleans the magenta fringe off the AI-land logo cutout and renders the PWA icon set.
# Usage: . .\scripts\make-brand-icons.ps1 -Source <path-to-logo.png>
param(
    [Parameter(Mandatory = $true)][string]$Source
)
Add-Type -AssemblyName System.Drawing

$root = Join-Path $PSScriptRoot ".."
$brandDir = Join-Path $root "public\brand"
$iconDir = Join-Path $root "public\icons"
New-Item -ItemType Directory -Force -Path $brandDir, $iconDir | Out-Null

$src = [System.Drawing.Bitmap]::FromFile((Resolve-Path $Source))
Write-Host "source $($src.Width)x$($src.Height) format $($src.PixelFormat)"

# --- 1. Read into a managed BGRA buffer and despill magenta -------------------
$rect = New-Object System.Drawing.Rectangle 0, 0, $src.Width, $src.Height
$data = $src.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$bytes = New-Object byte[] ($data.Stride * $src.Height)
[System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)

$alphaHits = 0
for ($y = 0; $y -lt $src.Height; $y++) {
    $row = $y * $data.Stride
    for ($x = 0; $x -lt $src.Width; $x++) {
        $i = $row + ($x * 4)
        $b = $bytes[$i]; $g = $bytes[$i + 1]; $r = $bytes[$i + 2]; $a = $bytes[$i + 3]
        if ($a -eq 0) { continue }
        $alphaHits++
        # Chroma-key magenta: strong red + blue, weak green.
        if ($r -gt 130 -and $b -gt 130 -and $g -lt 110 -and [Math]::Abs($r - $b) -lt 70) {
            $bytes[$i + 3] = 0
        } elseif ($r -gt 90 -and $b -gt 90 -and $g -lt 70) {
            # Despill edge pixels toward neutral so no pink halo survives.
            $bytes[$i] = [byte][Math]::Min($b, [Math]::Round($g * 1.4))
            $bytes[$i + 2] = [byte][Math]::Min($r, [Math]::Round($g * 1.4))
        }
    }
}
Write-Host "opaque source pixels: $alphaHits"

[System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $data.Scan0, $bytes.Length)
$src.UnlockBits($data)

$clean = New-Object System.Drawing.Bitmap $src.Width, $src.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$gClean = [System.Drawing.Graphics]::FromImage($clean)
$gClean.DrawImage($src, 0, 0, $src.Width, $src.Height)
$gClean.Dispose()

# --- 2. Content bounding box ---------------------------------------------------
$minX = $src.Width; $minY = $src.Height; $maxX = 0; $maxY = 0
$data = $clean.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$bytes = New-Object byte[] ($data.Stride * $clean.Height)
[System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
for ($y = 0; $y -lt $clean.Height; $y += 2) {
    $row = $y * $data.Stride
    for ($x = 0; $x -lt $clean.Width; $x += 2) {
        if ($bytes[$row + ($x * 4) + 3] -gt 24) {
            if ($x -lt $minX) { $minX = $x }
            if ($x -gt $maxX) { $maxX = $x }
            if ($y -lt $minY) { $minY = $y }
            if ($y -gt $maxY) { $maxY = $y }
        }
    }
}
$clean.UnlockBits($data)
Write-Host "content bbox ($minX,$minY)-($maxX,$maxY)"
$content = New-Object System.Drawing.Rectangle $minX, $minY, ($maxX - $minX + 1), ($maxY - $minY + 1)
$clean.Save((Join-Path $brandDir "logo.png"), [System.Drawing.Imaging.ImageFormat]::Png)

# --- 3. Icon rendering ----------------------------------------------------------
$forest = [System.Drawing.Color]::FromArgb(20, 46, 37)
function New-AppIcon {
    param([int]$Size, [string]$File, [double]$Fill)
    $bmp = New-Object System.Drawing.Bitmap $Size, $Size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear($forest)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $target = [int]($Size * $Fill)
    $scale = [Math]::Min($target / $content.Width, $target / $content.Height)
    $w = [int]($content.Width * $scale); $h = [int]($content.Height * $scale)
    $g.DrawImage($clean, (New-Object System.Drawing.Rectangle ([int](($Size - $w) / 2)), ([int](($Size - $h) / 2)), $w, $h), $content, [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    $bmp.Save((Join-Path $iconDir $File), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "wrote $File"
}

New-AppIcon -Size 192 -File "icon-192.png" -Fill 0.92
New-AppIcon -Size 512 -File "icon-512.png" -Fill 0.92
# Maskable keeps the mark inside the 80% safe circle.
New-AppIcon -Size 512 -File "maskable-512.png" -Fill 0.64
New-AppIcon -Size 256 -File "favicon-256.png" -Fill 0.92

$src.Dispose(); $clean.Dispose()
