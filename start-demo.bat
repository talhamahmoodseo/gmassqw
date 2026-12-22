@echo off
rem Demo mode: the full app with a simulated Gmail. Nothing is really sent.
rem Demo data lives in demo-data\ and never mixes with your real data.
setlocal
cd /d "%~dp0"
set FAKE_GOOGLE=1
set DATA_DIR=demo-data
set PORT=3001
call start.bat
