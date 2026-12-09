@echo off
rem RULINGMIND Skills - start the local development server (Windows).
rem Double-click this file, or run it from any terminal. It always uses the
rem project folder it lives in, refuses to start a second copy, and offers a
rem restart if the server stops. It never stops other processes.

title RULINGMIND Skills - dev server (localhost:3000)
cd /d "%~dp0"

where node >nul 2>nul || (echo Node.js was not found. Install Node.js 20.9 or newer. & pause & exit /b 1)
if not exist "node_modules\next\package.json" (echo Dependencies are missing. Run: npm install & pause & exit /b 1)
if not exist ".env.local" (echo .env.local is missing. See .env.example. & pause & exit /b 1)

:start
set "PORTPID="
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":3000 .*LISTENING"') do set "PORTPID=%%p"
if defined PORTPID (
  echo.
  echo Port 3000 is already in use by process %PORTPID%:
  tasklist /fi "PID eq %PORTPID%"
  echo.
  echo If that is this website, it is already running: open http://localhost:3000
  echo Otherwise close that program first. Nothing was stopped.
  pause
  exit /b 1
)

echo Starting http://localhost:3000 from %CD%
echo Keep this window open while you work. Press Ctrl+C to stop the server.
echo.
call npm run dev
echo.
echo The development server stopped (exit code %ERRORLEVEL%). Any error is shown above.
choice /c RQ /n /m "Press R to restart it, or Q to quit: "
if errorlevel 2 exit /b 0
goto start
