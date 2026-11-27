@echo off
title LifeTrack - put online
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is needed: install it from https://nodejs.org and run this again. & pause & exit /b 1)
node server\deploy.mjs
pause
