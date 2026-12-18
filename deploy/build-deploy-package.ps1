$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

Write-Host "1. Building static Vite production bundle into WordPress plugin..."
npm --prefix frontend run build:wp
if ($LASTEXITCODE -ne 0) {
  throw "Vite build for WordPress failed."
}

$pluginDir = Resolve-Path "wordpress\wp-content\plugins\ayuntra-commerce"
$manifestPath = Join-Path $pluginDir "public\.vite\manifest.json"
if (-not (Test-Path $manifestPath)) {
  throw "Expected Vite manifest not found at $manifestPath"
}

$distDir = Join-Path (Get-Location) "deploy\dist"
New-Item -ItemType Directory -Force -Path $distDir | Out-Null
$zipPath = Join-Path $distDir "ayuntra-commerce.zip"
if (Test-Path $zipPath) {
  Remove-Item $zipPath -Force
}

Write-Host "2. Packaging WordPress plugin into $zipPath ..."
Add-Type -AssemblyName System.IO.Compression.FileSystem
$stagingDir = Join-Path $distDir "_pkg_tmp"
if (Test-Path $stagingDir) { Remove-Item $stagingDir -Recurse -Force }
$targetSubDir = Join-Path $stagingDir "ayuntra-commerce"
New-Item -ItemType Directory -Force -Path $targetSubDir | Out-Null
Copy-Item -Path (Join-Path $pluginDir "*") -Destination $targetSubDir -Recurse -Force
[System.IO.Compression.ZipFile]::CreateFromDirectory($stagingDir, $zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)
Remove-Item $stagingDir -Recurse -Force

Write-Host "3. Package created successfully:"
Get-Item $zipPath | Select-Object Name, Length, LastWriteTime
