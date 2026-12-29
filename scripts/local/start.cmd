@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 18+ or open TagLens-Text-3.0.html for text only. & pause & exit /b 1)
node server.mjs
pause
