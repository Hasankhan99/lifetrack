@echo off
title LifeTrack
cd /d "%~dp0public"
set PORT=8765
where python >nul 2>nul
if %errorlevel%==0 (
  echo Starting LifeTrack at http://localhost:%PORT%
  echo Keep this window open while using the app. Close it to stop.
  start "" "http://localhost:%PORT%/index.html"
  python -m http.server %PORT% --bind 127.0.0.1
) else (
  echo Python not found - opening the app directly from the file.
  start "" "%~dp0public\index.html"
)
