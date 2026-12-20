#Requires -Version 5.1
$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
$outDir = Join-Path $root 'release'
$zipPath = Join-Path $root 'armor-hero-release.zip'

$requiredFiles = @(
    'index.html',
    'vendor\three.js',
    'src\style.css',
    'src\qiankun.css',
    'src\audio.js',
    'src\vfx.js',
    'src\combat-system.js',
    'src\mobile.js',
    'src\base.js',
    'src\world.js',
    'src\armor-roster.js',
    'src\armor-extra.js',
    'src\armor-emperor.js',
    'src\sprites.js',
    'src\upgrades.js',
    'src\events.js',
    'src\game.js'
)

# Verify all runtime files exist before packaging
foreach ($rel in $requiredFiles) {
    $srcPath = Join-Path $root $rel
    if (-not (Test-Path -LiteralPath $srcPath -PathType Leaf)) {
        Write-Host "[ERROR] Missing required file: $rel" -ForegroundColor Red
        exit 1
    }
}

# Clean previous build outputs
if (Test-Path -LiteralPath $outDir) { Remove-Item -LiteralPath $outDir -Recurse -Force }
if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }

New-Item -ItemType Directory -Path (Join-Path $outDir 'src') -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $outDir 'vendor') -Force | Out-Null

# Copy the runtime files
$totalBytes = 0
foreach ($rel in $requiredFiles) {
    $srcPath = Join-Path $root $rel
    $dstPath = Join-Path $outDir $rel
    if ($rel -eq 'index.html') {
        # Strip local dev-only reference link in the published copy so online players never hit a 404
        $html = [System.IO.File]::ReadAllText($srcPath, [System.Text.Encoding]::UTF8)
        $html = [System.Text.RegularExpressions.Regex]::Replace($html, '\s*<a[^>]*href="refs/armor-hero-1/index\.html"[^>]*>.*?</a>', '')
        $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
        [System.IO.File]::WriteAllText($dstPath, $html, $utf8NoBom)
    } else {
        Copy-Item -LiteralPath $srcPath -Destination $dstPath -Force
    }
    $len = (Get-Item -LiteralPath $dstPath).Length
    $totalBytes += $len
    Write-Host ("  [OK] {0,-24} {1,8:N1} KB" -f $rel, ($len / 1KB)) -ForegroundColor Gray
}

# Build clean POSIX-compliant zip (using '/' separators so EdgeOne Pages / Cloudflare Pages accept it cleanly!)
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($rel in $requiredFiles) {
        $fullPath = Join-Path $outDir $rel
        $entryName = $rel -replace '\\', '/'
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip, $fullPath, $entryName, [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
    }
} finally {
    $zip.Dispose()
}

$zipKB = (Get-Item -LiteralPath $zipPath).Length / 1KB
Write-Host ""
Write-Host ("Release ready! {0} files, {1:N1} KB raw / {2:N1} KB zipped." -f $requiredFiles.Count, ($totalBytes / 1KB), $zipKB) -ForegroundColor Green
Write-Host "  Folder (drag to Netlify Drop / EdgeOne Pages / Cloudflare Pages): $outDir" -ForegroundColor Cyan
Write-Host "  Zip    (upload directly to EdgeOne / Cloudflare Pages or share):  $zipPath" -ForegroundColor Cyan
Write-Host ""
Write-Host "Recommended free static hosts:" -ForegroundColor Yellow
Write-Host "  1. Tencent EdgeOne Pages (fast in China): https://pages.edgeone.ai/"
Write-Host "  2. Cloudflare Pages (Direct Upload):      https://dash.cloudflare.com/"
Write-Host "  3. Netlify Drop (10-second drag & drop):  https://app.netlify.com/drop"
