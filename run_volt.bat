@echo off
rem Starts Volt. The first run installs Electron into node_modules (needs Node.js 20+ from nodejs.org).
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
  echo Setting up Volt for the first time...
  call npm install
  if errorlevel 1 ( echo npm install failed. Is Node.js installed? & pause & exit /b 1 )
)
start "" "node_modules\electron\dist\electron.exe" .
