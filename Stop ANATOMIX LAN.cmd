@echo off
cd /d "%~dp0"
node tools/lan.ts stop
if errorlevel 1 pause
