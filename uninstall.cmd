@echo off
rem Removes the Antik panel. Your Collection stays in %APPDATA%\Antik.
title Antik uninstaller
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0uninstall.ps1"
echo.
pause
