param(
  [string]$DeviceId = "",
  [int]$Port = 4000,
  [switch]$OnlyReverse
)

$ErrorActionPreference = "Stop"

function Resolve-AdbPath {
  $defaultAdb = Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
  if (Test-Path $defaultAdb) {
    return $defaultAdb
  }
  $cmd = Get-Command adb -ErrorAction SilentlyContinue
  if ($cmd) {
    return $cmd.Source
  }
  throw "adb.exe not found. Ensure Android SDK platform-tools are installed."
}

$adb = Resolve-AdbPath
& $adb start-server | Out-Null

$deviceLines = & $adb devices
if (-not $DeviceId) {
  foreach ($line in $deviceLines) {
    if ($line -match "^([A-Za-z0-9._:-]+)\s+device$") {
      $DeviceId = $Matches[1]
      break
    }
  }
}

if (-not $DeviceId) {
  Write-Host "No Android phone detected over USB. Enable USB Debugging and connect your phone." -ForegroundColor Red
  exit 1
}

try {
  $health = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/v1/health" -TimeoutSec 2
  if ($health.success) {
    Write-Host "Backend API is online on port $Port." -ForegroundColor Green
  }
} catch {
  Write-Host "Warning: Backend API is not reachable on http://127.0.0.1:$Port yet. Start it with: npm run dev:server" -ForegroundColor Yellow
}

& $adb -s $DeviceId reverse "tcp:$Port" "tcp:$Port" | Out-Null
Write-Host "ADB reverse active on ${DeviceId}: tcp:$Port -> tcp:$Port" -ForegroundColor Cyan

if ($OnlyReverse) {
  Write-Host "Keeping ADB reverse tunnel active. Press Ctrl+C to stop." -ForegroundColor Cyan
  while ($true) {
    Start-Sleep -Seconds 2
    $rev = (& $adb -s $DeviceId reverse --list 2>$null) -join "`n"
    if ($rev -notmatch "tcp:$Port") {
      & $adb -s $DeviceId reverse "tcp:$Port" "tcp:$Port" 2>$null | Out-Null
      Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Re-applied adb reverse tcp:$Port" -ForegroundColor Yellow
    }
  }
}

$watcherJob = Start-Job -ScriptBlock {
  param($adbExe, $devId, $targetPort)
  while ($true) {
    Start-Sleep -Seconds 2
    try {
      $rev = (& $adbExe -s $devId reverse --list 2>$null) -join "`n"
      if ($rev -notmatch "tcp:$targetPort") {
        & $adbExe -s $devId reverse "tcp:$targetPort" "tcp:$targetPort" 2>$null | Out-Null
      }
    } catch {
      # Ignore transient USB reconnect errors while waiting
    }
  }
} -ArgumentList $adb, $DeviceId, $Port

try {
  Push-Location $PSScriptRoot
  flutter run -d $DeviceId "--dart-define=API_BASE_URL=http://127.0.0.1:$Port/api/v1"
} finally {
  Pop-Location
  if ($watcherJob) {
    Stop-Job -Job $watcherJob -ErrorAction SilentlyContinue
    Remove-Job -Job $watcherJob -Force -ErrorAction SilentlyContinue
  }
}
