@echo off
echo Stopping Kambar...

cd /d %~dp0

REM Stop frontend (port 5173)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5173"') do (
    taskkill /PID %%a /F > nul 2>&1
)

REM Stop backend (port 8000) — both local process and Docker container
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000"') do (
    taskkill /PID %%a /F > nul 2>&1
)
docker compose stop backend >nul 2>&1

REM Stop Docker containers (keep data volumes)
docker compose stop postgres redis minio
echo.
echo Kambar stopped. Data is preserved.
pause
