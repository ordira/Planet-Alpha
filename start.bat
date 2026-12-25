@echo off
setlocal
title Planet Alpha
cd /d "%~dp0" || goto failed

set "URL=http://127.0.0.1:5174/"
curl.exe -fs --noproxy "*" --max-time 2 "%URL%" | findstr /L /C:"Planet Alpha forest explorer" >nul
if not errorlevel 1 (
    echo Planet Alpha is already running at %URL%
    start "" "%URL%"
    exit /b 0
)

where node.exe >nul 2>&1
if errorlevel 1 goto missingNode
if not exist "node_modules\vite\bin\vite.js" (
    echo Installing Planet Alpha dependencies...
    call npm.cmd ci
    if errorlevel 1 goto failed
)

echo Starting Planet Alpha at %URL%
echo Keep this window open. Press Ctrl+C to stop the server.
node "node_modules\vite\bin\vite.js" --host 127.0.0.1 --port 5174 --strictPort --open
if errorlevel 1 goto failed
exit /b 0

:missingNode
echo Install Node.js 22.12 or newer with npm from https://nodejs.org/
:failed
echo Planet Alpha could not start. Check the message above.
pause
exit /b 1
