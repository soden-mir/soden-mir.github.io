@echo off
rem Open SODENMIR_novo locally at http://localhost:8792/
rem Closing this window stops the server.
cd /d "%~dp0"

set PORT=8792
set URL=http://localhost:%PORT%/

rem Already running: just open the browser
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if not errorlevel 1 (
  echo Already running on port %PORT%.
  start "" "%URL%"
  exit /b 0
)

echo SODENMIR_novo: %URL%
echo Close this window to stop the server.

where node >nul 2>nul
if not errorlevel 1 (
  start "" "%URL%"
  node "_scripts\serve.js" --no-open
  pause
  exit /b 0
)

set PY=python
where py >nul 2>nul
if not errorlevel 1 set PY=py

start "" "%URL%"
%PY% -m http.server %PORT% --bind 127.0.0.1
pause
