@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Install Node 22 LTS from https://nodejs.org
  pause
  exit /b 1
)
node setup.mjs
pause
