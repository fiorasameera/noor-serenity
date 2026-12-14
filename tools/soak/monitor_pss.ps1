<#
.SYNOPSIS
    Monitor PSS memory usage on an Android TV device over ADB for 24/7 soak verification (AC-01).
.EXAMPLE
    .\tools\soak\monitor_pss.ps1 -PackageName "id.masjid.signage.tv" -Hours 72 -IntervalSeconds 60 -MaxPssMb 120
#>
[CmdletBinding()]
param(
    [string]$DeviceSerial = "",
    [string]$PackageName = "id.masjid.signage.tv",
    [double]$Hours = 72,
    [int]$IntervalSeconds = 60,
    [double]$MaxPssMb = 120,
    [string]$OutputDir = (Join-Path $PSScriptRoot "logs")
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command adb -ErrorAction SilentlyContinue)) {
    throw "adb executable not found in PATH."
}

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$csvPath = Join-Path $OutputDir "soak_$timestamp.csv"

"timestamp,elapsed_min,total_pss_kb,total_pss_mb,native_heap_kb,dalvik_heap_kb,graphics_kb,views,activities" |
    Set-Content -Path $csvPath -Encoding UTF8

$adbPrefix = @()
if ($DeviceSerial -ne "") {
    $adbPrefix = @("-s", $DeviceSerial)
}

$totalSamples = [Math]::Max(1, [int][Math]::Ceiling(($Hours * 3600) / $IntervalSeconds))
$startTime = Get-Date
$samplesMb = New-Object System.Collections.Generic.List[double]
$peakPssMb = 0.0

Write-Host "Starting soak monitor for $PackageName ($Hours h, every $IntervalSeconds s, budget < $MaxPssMb MB)"
Write-Host "CSV log: $csvPath"

function Parse-MemValue {
    param([string[]]$Lines, [string]$Pattern)
    foreach ($line in $Lines) {
        if ($line -match $Pattern) {
            return [int]$Matches[1]
        }
    }
    return 0
}

for ($i = 1; $i -le $totalSamples; $i++) {
    $now = Get-Date
    $elapsedMin = [Math]::Round(($now - $startTime).TotalMinutes, 2)
    $raw = & adb @adbPrefix shell dumpsys meminfo $PackageName 2>&1

    if ($LASTEXITCODE -ne 0 -or ($raw -join "`n") -match "No process found") {
        Write-Warning "[$($now.ToString('s'))] Process $PackageName not running!"
        "$($now.ToString('o')),$elapsedMin,0,0,0,0,0,0,0" | Add-Content -Path $csvPath -Encoding UTF8
    } else {
        $lines = @($raw)
        $totalPssKb = Parse-MemValue $lines "TOTAL PSS:\s+(\d+)"
        if ($totalPssKb -eq 0) {
            $totalPssKb = Parse-MemValue $lines "TOTAL\s+(\d+)"
        }
        $nativeHeapKb = Parse-MemValue $lines "Native Heap\s+(\d+)"
        $dalvikHeapKb = Parse-MemValue $lines "Dalvik Heap\s+(\d+)"
        $graphicsKb = Parse-MemValue $lines "Graphics\s+(\d+)"
        $views = Parse-MemValue $lines "Views:\s+(\d+)"
        $activities = Parse-MemValue $lines "Activities:\s+(\d+)"
        $totalPssMb = [Math]::Round($totalPssKb / 1024.0, 2)

        $samplesMb.Add($totalPssMb)
        if ($totalPssMb -gt $peakPssMb) { $peakPssMb = $totalPssMb }

        "$($now.ToString('o')),$elapsedMin,$totalPssKb,$totalPssMb,$nativeHeapKb,$dalvikHeapKb,$graphicsKb,$views,$activities" |
            Add-Content -Path $csvPath -Encoding UTF8

        $status = if ($totalPssMb -le $MaxPssMb) { "OK" } else { "OVER_BUDGET" }
        Write-Host "[$i/$totalSamples] $($elapsedMin)m | PSS: $totalPssMb MB ($status) | Native: $([Math]::Round($nativeHeapKb/1024,1)) MB | Dalvik: $([Math]::Round($dalvikHeapKb/1024,1)) MB | Views: $views | Activities: $activities"
    }

    if ($i -lt $totalSamples) {
        Start-Sleep -Seconds $IntervalSeconds
    }
}

if ($samplesMb.Count -gt 0) {
    $avgMb = [Math]::Round(($samplesMb | Measure-Object -Average).Average, 2)
    $firstMb = $samplesMb[0]
    $lastMb = $samplesMb[$samplesMb.Count - 1]
    $deltaMb = [Math]::Round($lastMb - $firstMb, 2)

    Write-Host "`n=== Soak Summary ==="
    Write-Host "Samples: $($samplesMb.Count) | First: $firstMb MB | Last: $lastMb MB | Delta: $deltaMb MB | Avg: $avgMb MB | Peak: $peakPssMb MB"
    if ($peakPssMb -gt $MaxPssMb) {
        Write-Error "Peak PSS ($peakPssMb MB) exceeded target budget ($MaxPssMb MB)."
        exit 1
    }
}
