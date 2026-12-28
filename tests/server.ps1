# Prueft LogStore aus server/Server.cs mit erfundenen Logs in einem Temp-Ordner. Aufruf: powershell -File tests\server.ps1
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition ([IO.File]::ReadAllText("$PSScriptRoot\..\server\Server.cs")) -ReferencedAssemblies System, System.Core, System.IO.Compression, Microsoft.VisualBasic
$script:failed = 0
function Test-That([string]$Name, [bool]$Condition, [string]$Detail = '') {
    if ($Condition) { "OK     $Name" } else { $script:failed++; "FEHLER $Name $Detail" }
}

$logs = Join-Path ([IO.Path]::GetTempPath()) ('raidplaner-test-' + [guid]::NewGuid().ToString('N'))
try {
    # Wie nach einem Umzug: Die neueste Sitzung (10 Uhr) hat das aelteste Erstelldatum. 9 Uhr steht im Namen ohne fuehrende Null.
    $created = [datetime]'2026-12-28'
    foreach ($session in @(@('10-05-03', 'Pve'), @('9-05-03', 'Regular'), @('8-05-03', 'Regular'), @('7-05-03', 'Regular'))) {
        $dir = Join-Path $logs "log_2026.12.25_$($session[0])_1.0.0.1"
        [void][IO.Directory]::CreateDirectory($dir)
        $time = '2026-12-25 ' + ([datetime]::ParseExact($session[0], 'H-mm-ss', $null)).ToString('HH:mm:ss')
        [IO.File]::WriteAllText("$dir\x application_000.log", "$time.000|1.0|Info|application|Session mode: $($session[1])`n")
        [IO.File]::WriteAllText("$dir\x output_000.log", "`n$time.000|Info|OnReadyToDeparture`n$time.000|Ende`n")
        [IO.Directory]::SetCreationTimeUtc($dir, $created)
        $created = $created.AddHours(1)
    }
    $store = New-Object RaidPlaner.LogStore
    $store.Dir = $logs
    $json = $store.ToJson() | ConvertFrom-Json
    Test-That 'Alle Sitzungen gelesen' ($json.sessions -eq 4) $json.sessions
    Test-That 'Spielmodus aus der neuesten Sitzung' ($json.mode -eq 'pve') $json.mode

    $expected = [RaidPlaner.LogParser]::ToUnix('2026-12-25 10:05:03')
    $btr = $store.BtrJson() | ConvertFrom-Json
    Test-That 'BTR aus der neuesten Sitzung' (@($btr.t).Count -eq 1 -and $btr.t[0] -eq $expected) ($btr.t -join ',')

    # Nur die drei neuesten Ordner werden erneut gelesen; die laufende Sitzung muss dabei sein.
    [IO.File]::AppendAllText("$logs\log_2026.12.25_10-05-03_1.0.0.1\x application_000.log", "2026-12-25 10:06:00.000|1.0|Info|application|Session mode: Regular`n")
    $json = $store.ToJson() | ConvertFrom-Json
    Test-That 'Laufende Sitzung wird weitergelesen' ($json.mode -eq 'regular') $json.mode
}
finally { if (Test-Path $logs) { Remove-Item $logs -Recurse -Force } }
"`n$script:failed Fehler"
exit $script:failed
