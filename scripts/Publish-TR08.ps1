param(
    [ValidateSet('core','PNG','Customer_B')] [string]$Target,
    [ValidatePattern('^\d+\.\d+\.\d+$')] [string]$Version = '1.0.0'
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if ($Target -eq 'core') {
    $source = Join-Path $root 'web'
    $output = Join-Path $source 'dist-core'
    $destination = Join-Path $root 'publish/core'
    $build = 'build:core'
} else {
    $source = Join-Path $root "projects/$Target"
    $output = Join-Path $source 'dist'
    $destination = Join-Path $root "publish/core/projects/$Target/$Version"
    $build = 'build'
    if (Test-Path $destination) { throw 'Version already published. Choose a new version.' }
}
Push-Location $source
try {
    npm run $build
    if ($LASTEXITCODE -ne 0) { throw "Build failed: $Target" }
} finally { Pop-Location }
if (-not (Test-Path (Join-Path $output 'index.html'))) { throw 'Build output missing.' }
if ($Target -ne 'core' -and -not (Test-Path (Join-Path $output 'remoteEntry.js'))) { throw 'Remote entry missing.' }
New-Item -ItemType Directory -Force -Path $destination | Out-Null
# Do not delete the core's projects directory or any previously published remote.
if ($Target -eq 'core') {
    Get-ChildItem $output | ForEach-Object {
        if ($_.Name -eq 'projects') { throw 'Unexpected projects folder in core build.' }
        Copy-Item $_.FullName -Destination $destination -Recurse -Force
    }
} else {
    Copy-Item (Join-Path $output '*') -Destination $destination -Recurse -Force
}
Write-Host "Published $Target to $destination"
