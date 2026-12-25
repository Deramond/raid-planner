param([int]$Port = 4780, [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$url = "http://localhost:$Port"

# Laeuft er schon? Dann nur den Browser oeffnen.
$busy = $false
try { $busy = (Invoke-WebRequest -UseBasicParsing "$url/api/state" -TimeoutSec 2).StatusCode -eq 200 } catch { }
if ($busy) {
    if (-not $NoBrowser) { Start-Process $url }
    Write-Host "Raid Planner is already running: $url"
    exit 0
}

Add-Type -TypeDefinition ([IO.File]::ReadAllText("$PSScriptRoot\Server.cs")) -ReferencedAssemblies System, System.Core, System.IO.Compression, Microsoft.VisualBasic
if (-not $NoBrowser) { Start-Process $url }
[RaidPlaner.App]::Run($root, $Port)
