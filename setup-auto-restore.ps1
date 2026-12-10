# ============================================================================
# Wrap Antigravity Desktop / Start Menu / Taskbar shortcuts with auto-restore
# ============================================================================
$ErrorActionPreference = 'Stop'

$LauncherDir = Join-Path $env:LOCALAPPDATA 'kanagawa-theme-launcher'
New-Item -ItemType Directory -Path $LauncherDir -Force | Out-Null

$SrcVbs = Join-Path $PSScriptRoot 'scripts\launch-antigravity.vbs'
$SrcPs1 = Join-Path $PSScriptRoot 'scripts\auto-restore.ps1'
$SrcRepatch = Join-Path $PSScriptRoot 'scripts\repatch-theme.ps1'
if (-not (Test-Path $SrcVbs)) { Write-Error "Missing $SrcVbs"; exit 1 }
if (-not (Test-Path $SrcPs1)) { Write-Error "Missing $SrcPs1"; exit 1 }
if (-not (Test-Path $SrcRepatch)) { Write-Error "Missing $SrcRepatch"; exit 1 }

$VbsPath = Join-Path $LauncherDir 'launch-antigravity.vbs'
$Ps1Path = Join-Path $LauncherDir 'auto-restore.ps1'
$RepatchPath = Join-Path $LauncherDir 'repatch-theme.ps1'
Copy-Item $SrcVbs $VbsPath -Force
Copy-Item $SrcPs1 $Ps1Path -Force
Copy-Item $SrcRepatch $RepatchPath -Force
[System.IO.File]::WriteAllText((Join-Path $LauncherDir 'repo-root.txt'), $PSScriptRoot, (New-Object System.Text.UTF8Encoding($false)))

$AppExe  = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'
$Wscript = Join-Path $env:SystemRoot 'System32\wscript.exe'
if (-not (Test-Path $AppExe)) { Write-Error "Missing $AppExe"; exit 1 }

$ShortcutDirs = @(
    [Environment]::GetFolderPath('Desktop'),
    [Environment]::GetFolderPath('CommonDesktopDirectory'),
    (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'),
    (Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar')
)

$Shell = New-Object -ComObject WScript.Shell
$Updated = @()

foreach ($dir in $ShortcutDirs) {
    if (-not (Test-Path $dir)) { continue }
    $lnks = Get-ChildItem -Path $dir -Recurse -Filter '*Antigravity*.lnk' -ErrorAction SilentlyContinue
    foreach ($lnk in $lnks) {
        if ($lnk.Name -like '*IDE*') { continue }
        try {
            $sc = $Shell.CreateShortcut($lnk.FullName)
            $sc.TargetPath = $Wscript
            $sc.Arguments = "//Nologo `"$VbsPath`""
            $sc.WorkingDirectory = Split-Path $AppExe -Parent
            $sc.IconLocation = "$AppExe,0"
            $sc.Save()
            $Updated += $lnk.FullName
        }
        catch {
            Write-Host "[kanagawa] Skipped $($lnk.FullName): $($_.Exception.Message)" -ForegroundColor Yellow
        }
    }
}

$DesktopDir = [Environment]::GetFolderPath('Desktop')
if ($DesktopDir -and (Test-Path $DesktopDir)) {
    $RestoreLnk = Join-Path $DesktopDir 'Restore Antigravity Theme.lnk'
    $PsExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $Shell32 = Join-Path $env:SystemRoot 'System32\shell32.dll'
    $sc = $Shell.CreateShortcut($RestoreLnk)
    $sc.TargetPath = $PsExe
    $sc.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$RepatchPath`""
    $sc.WorkingDirectory = $LauncherDir
    $sc.IconLocation = "$Shell32,238"
    $sc.Description = "Re-patch Kanagawa Theme & relaunch Antigravity after updates"
    $sc.Save()
    $Updated += $RestoreLnk
}

Write-Host "[kanagawa] Updated shortcuts for auto-restore ($LauncherDir):" -ForegroundColor Green
$Updated | ForEach-Object { Write-Host "  - $_" -ForegroundColor Cyan }
