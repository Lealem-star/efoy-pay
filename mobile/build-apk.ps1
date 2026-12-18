param(
  [string]$ApiBaseUrl = "",
  [string]$AppEnv = "production",
  [switch]$SplitPerAbi
)

$ErrorActionPreference = "Stop"

if (-not $ApiBaseUrl) {
  $ApiBaseUrl = Read-Host "Enter your live Render API URL (e.g. https://efoy-pay-api.onrender.com/api/v1)"
}

$cleanUrl = $ApiBaseUrl.Trim().TrimEnd("/")
if ($cleanUrl -notmatch "^https?://") {
  Write-Error "Invalid API URL '$cleanUrl'. It must start with https:// or http://"
  exit 1
}

if ($cleanUrl -notmatch "/api/v1$") {
  $cleanUrl = "$cleanUrl/api/v1"
  Write-Host "Normalized API URL to: $cleanUrl" -ForegroundColor Cyan
}

Push-Location $PSScriptRoot
try {
  Write-Host "Building Efoy Pay release APK for $cleanUrl ..." -ForegroundColor Cyan
  $args = @(
    "build",
    "apk",
    "--release",
    "--dart-define=APP_ENV=$AppEnv",
    "--dart-define=API_BASE_URL=$cleanUrl"
  )
  if ($SplitPerAbi) {
    $args += "--split-per-abi"
  }

  & flutter @args
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }

  $apkPath = Join-Path $PSScriptRoot "build\app\outputs\flutter-apk\app-release.apk"
  if (Test-Path $apkPath) {
    $sizeMb = [Math]::Round((Get-Item $apkPath).Length / 1MB, 2)
    Write-Host "Release APK ready: $apkPath ($sizeMb MB)" -ForegroundColor Green
  }
} finally {
  Pop-Location
}
