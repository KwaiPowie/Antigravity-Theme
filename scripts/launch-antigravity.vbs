Option Explicit

Dim fso, shell, localAppData, appExe, themeCss, scriptDir, restorePs1, logFile
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

localAppData = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
appExe = localAppData & "\Programs\antigravity\Antigravity.exe"
themeCss = localAppData & "\Programs\antigravity\resources\kanagawa-theme\kanagawa.css"
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
restorePs1 = scriptDir & "\auto-restore.ps1"
logFile = shell.ExpandEnvironmentStrings("%TEMP%") & "\kanagawa-auto-restore.log"

Function QuoteArg(s)
    QuoteArg = """" & Replace(s, """", """""") & """"
End Function

Dim passArgs, i
passArgs = ""
For i = 0 To WScript.Arguments.Count - 1
    passArgs = passArgs & " " & QuoteArg(WScript.Arguments(i))
Next

If fso.FileExists(themeCss) Then
    If fso.FileExists(appExe) Then
        shell.Run QuoteArg(appExe) & passArgs, 1, False
    End If
ElseIf fso.FileExists(restorePs1) Then
    Dim psCmd, rc
    psCmd = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File " & QuoteArg(restorePs1)
    rc = shell.Run(psCmd, 0, True)
    If rc <> 0 Then
        MsgBox "Antigravity da update va tu dong cai lai theme that bai (ma loi " & rc & ")." & vbCrLf & _
               "Xem chi tiet tai: " & logFile, 48, "Kanagawa Theme Auto-Restore"
    End If
    If fso.FileExists(appExe) Then
        shell.Run QuoteArg(appExe) & passArgs, 1, False
    End If
ElseIf fso.FileExists(appExe) Then
    shell.Run QuoteArg(appExe) & passArgs, 1, False
End If
