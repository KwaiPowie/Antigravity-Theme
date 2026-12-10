# ============================================================================
# 1-Click Desktop Re-patch & Relaunch for Antigravity Theme
# ============================================================================
$ErrorActionPreference = 'Continue'
$RepoRootFile = Join-Path $PSScriptRoot 'repo-root.txt'
$RootDir = if (Test-Path $RepoRootFile) { ([System.IO.File]::ReadAllText($RepoRootFile, [System.Text.Encoding]::UTF8)).Trim() } else { Split-Path -Parent $PSScriptRoot }
$InstallPs1 = Join-Path $RootDir 'install.ps1'

if (-not (Test-Path $InstallPs1)) {
    Write-Host "[kanagawa] ERROR: install.ps1 not found at $InstallPs1" -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}

$ideRunning = @(Get-Process -Name 'Antigravity IDE' -ErrorAction SilentlyContinue).Count -gt 0
$params = @{ KillRunning = $true; Relaunch = $true }
if ($ideRunning) {
    Write-Host "[kanagawa] Antigravity IDE is open -> keeping IDE open (-SkipIde)." -ForegroundColor Yellow
    $params['SkipIde'] = $true
}

& $InstallPs1 @params
$rc = $LASTEXITCODE
if ($rc -ne 0) {
    Write-Host ""
    Write-Host "[kanagawa] Re-patch failed (exit code $rc)." -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit $rc
}

Start-Sleep -Seconds 1
exit 0
