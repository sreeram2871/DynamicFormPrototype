param([string]$Version = '1.0.0', [string]$PNGVersion = $Version, [string]$CustomerBVersion = $Version)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$core = Join-Path $root 'publish/core'
foreach ($path in @('index.html','federation-demo.html',"projects/PNG/$PNGVersion/remoteEntry.js","projects/Customer_B/$CustomerBVersion/remoteEntry.js")) {
    if (-not (Test-Path (Join-Path $core $path))) { throw "Missing $path" }
}
Get-ChildItem $core -File -Recurse | Where-Object {
    $_.FullName.Substring($core.Length).TrimStart([char]92,[char]47) -notmatch '^projects[\\/]'
} | Get-FileHash -Algorithm SHA256 | Select-Object Path,Hash
