@echo off
rem Antik installer: double-click this file. It runs install.ps1 next to it.
title Antik installer
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1"
echo.
pause
