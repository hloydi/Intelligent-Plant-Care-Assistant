@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\ngrok.ps1" -Stop
if errorlevel 1 pause
