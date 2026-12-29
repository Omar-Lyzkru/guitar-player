@echo off
rem Starts Guitar Player on Windows and opens it in your browser.
title Guitar Player
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
node server.mjs
pause
exit /b
:nonode
echo Guitar Player needs Node.js, which is free and takes a minute to install.
echo.
choice /m "Install it now"
if errorlevel 2 goto manual
winget install -e --id OpenJS.NodeJS.LTS
echo.
echo When that has finished, close this window and double-click start.bat again.
pause
exit /b
:manual
echo Get it from https://nodejs.org, then double-click start.bat again.
pause
