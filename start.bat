@echo off
setlocal enableextensions
cd /d "%~dp0"

echo ==========================================
echo   Kambar - Start
echo ==========================================
echo.

if not exist "backend\venv" goto setup_required
if not exist ".env" goto setup_required

echo [1/5] Checking Docker...
docker ps >nul 2>&1 || goto docker_missing

echo [2/5] Starting databases...
docker compose stop backend >nul 2>&1
docker compose up -d postgres redis minio || goto docker_failed

echo [3/5] Waiting for PostgreSQL...
:wait_db
timeout /t 3 /nobreak >nul
docker exec kambar_postgres pg_isready -U kambar >nul 2>&1
if errorlevel 1 goto wait_db
echo      OK - databases are ready

echo [4/5] Applying migrations...
pushd backend
call venv\Scripts\alembic upgrade head || goto migration_failed
popd

echo [5/5] Starting app windows...
start "Kambar Backend" cmd /k "cd /d %~dp0backend && venv\Scripts\uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
timeout /t 3 /nobreak >nul
start "Kambar Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo App:   http://localhost:5173
echo API:   http://localhost:8000/api/docs
echo MinIO: http://localhost:9001
echo.
pause
exit /b 0

:setup_required
echo Project is not set up yet.
echo Run setup.bat first.
echo.
pause
exit /b 1

:docker_missing
echo Docker Desktop is not running.
echo Start Docker Desktop and try again.
echo.
pause
exit /b 1

:docker_failed
echo Docker compose failed.
echo Check Docker Desktop and try again.
echo.
pause
exit /b 1

:migration_failed
popd
echo Failed to apply migrations.
echo.
pause
exit /b 1
