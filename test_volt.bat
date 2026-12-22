@echo off
cd /d "%~dp0"
echo == Unit tests (Node) ==
call npm test || goto :fail
echo == Smoke test (real Electron window, temporary save folder) ==
call node_modules\.bin\electron . --smoke "--user-data=%TEMP%\volt-smoke-%RANDOM%" || goto :fail
echo All tests passed.
pause & exit /b 0
:fail
echo Tests FAILED.
pause & exit /b 1
