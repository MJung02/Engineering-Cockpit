' Engineering Cockpit 3 – startet den Server unsichtbar (für den Autostart).
' Protokoll: daten\server.log
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
here = fso.GetParentFolderName(WScript.ScriptFullName)
py = sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\Python\Python313\pythonw.exe"
If Not fso.FileExists(py) Then py = "pythonw.exe"
sh.CurrentDirectory = here
sh.Run """" & py & """ """ & here & "\server\main.py""", 0, False
