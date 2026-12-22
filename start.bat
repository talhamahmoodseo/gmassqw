@echo off
rem EditorialHQ Outreach: double-click to start on Windows.
rem First run installs everything (a few minutes). After that it starts in seconds.
setlocal
cd /d "%~dp0"
title EditorialHQ Outreach
call :prepare || goto :failed
set OPEN_BROWSER=1
call npm start
goto :end

:prepare
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed on this computer.
  echo   1. On the page that opens, download the "LTS" version and install it.
  echo   2. Then double-click start.bat again.
  echo.
  start "" https://nodejs.org/en/download
  exit /b 1
)
for /f "delims=." %%v in ('node -p "process.versions.node"') do set NODE_MAJOR=%%v
if %NODE_MAJOR% LSS 22 (
  echo.
  echo   Your Node.js is too old. EditorialHQ needs version 22 or newer.
  echo   Install the "LTS" version from the page that opens, then try again.
  echo.
  start "" https://nodejs.org/en/download
  exit /b 1
)
node -e "const f=require('fs');const t=p=>{try{return f.statSync(p).mtimeMs}catch{return 0}};process.exit(t('package-lock.json')>t('node_modules/.package-lock.json')?1:0)"
if errorlevel 1 (
  echo   Installing the app's parts. First time only, this takes a few minutes...
  call npm install --no-audit --no-fund
  if errorlevel 1 exit /b 1
)
echo   Preparing the app...
call npm run build --silent
if errorlevel 1 exit /b 1
exit /b 0

:failed
echo.
echo   EditorialHQ could not start. Read the message above.
echo   If you're stuck, send a screenshot of this window to your developer.
echo.

:end
pause
