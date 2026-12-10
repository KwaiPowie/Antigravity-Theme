# ============================================================================
# Auto-restore helper invoked by launch-antigravity.vbs
# ============================================================================
$ErrorActionPreference = 'Continue'
$LogFile = Join-Path $env:TEMP 'kanagawa-auto-restore.log'
$RepoRootFile = Join-Path $PSScriptRoot 'repo-root.txt'
$RootDir = if (Test-Path $RepoRootFile) { ([System.IO.File]::ReadAllText($RepoRootFile, [System.Text.Encoding]::UTF8)).Trim() } else { Split-Path -Parent $PSScriptRoot }
$InstallPs1 = Join-Path $RootDir 'install.ps1'

if (-not (Test-Path $InstallPs1)) {
    "Missing install.ps1 at: $InstallPs1" | Out-File -FilePath $LogFile -Encoding utf8
    exit 1
}

$ideRunning = @(Get-Process -Name 'Antigravity IDE' -ErrorAction SilentlyContinue).Count -gt 0
$params = @{ KillRunning = $true }
if ($ideRunning) {
    $params['SkipIde'] = $true
}

& $InstallPs1 @params *> $LogFile
exit $LASTEXITCODE
