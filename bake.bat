@echo off
rem Bake static assets for SODENMIR_novo
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Error: Node.js was not found in PATH.
  echo Please install Node.js and try again.
  pause
  exit /b 1
)

node "_scripts\bake.js"
set EXIT_CODE=%errorlevel%

echo.
if %EXIT_CODE% neq 0 (
  echo Bake failed with exit code %EXIT_CODE%.
) else (
  echo Bake completed.
)
pause
exit /b %EXIT_CODE%
