@echo off
rem Engineering Cockpit 3 – Server starten (Fenster bleibt offen, Strg+C beendet)
chcp 65001 >nul
cd /d "%~dp0"
set PY=python
where python >nul 2>nul || set PY="%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
%PY% -c "import fastapi, uvicorn, psycopg" 2>nul || (
  echo Pakete werden installiert ...
  %PY% -m pip install --user -q -r server\requirements.txt
)
echo Engineering Cockpit startet ... (Browser: http://localhost:8080)
%PY% server\main.py
pause
