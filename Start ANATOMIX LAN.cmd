@echo off
cd /d "%~dp0"
node tools/lan.ts
if errorlevel 1 pause
