@echo off
setlocal enableextensions
cd /d "%~dp0"

echo.
echo ============================================================
echo   KAMBAR - Initial Setup
echo ============================================================
echo.
echo This script prepares the local development environment.
echo First run may take a few minutes.
echo.

echo [1/6] Checking Docker Desktop...
docker ps >nul 2>&1 || goto docker_not_running
echo      OK - Docker is running
echo.

echo [2/6] Checking Python...
python --version >nul 2>&1 || goto python_missing
for /f "tokens=2" %%v in ('python --version 2^>^&1') do set "PYVER=%%v"
echo      OK - Python %PYVER%
echo.

echo [3/6] Checking Node.js...
node --version >nul 2>&1 || goto node_missing
for /f %%v in ('node --version') do set "NODEVER=%%v"
echo      OK - Node.js %NODEVER%
echo.

echo [4/6] Creating .env if needed...
if exist ".env" goto env_exists
(
echo APP_ENV=development
echo SECRET_KEY=dev-secret-key-kambar-platform-2026-local-only
echo ALGORITHM=HS256
echo ACCESS_TOKEN_EXPIRE_MINUTES=15
echo REFRESH_TOKEN_EXPIRE_DAYS=30
echo.
echo POSTGRES_USER=kambar
echo POSTGRES_PASSWORD=KambarLocal2026
echo POSTGRES_DB=kambar
echo POSTGRES_HOST=localhost
echo POSTGRES_PORT=5433
echo DATABASE_URL=postgresql+asyncpg://kambar:KambarLocal2026@localhost:5433/kambar
echo.
echo REDIS_HOST=localhost
echo REDIS_PORT=6379
echo REDIS_PASSWORD=KambarLocal2026
echo REDIS_URL=redis://:KambarLocal2026@localhost:6379/0
echo.
echo MINIO_ROOT_USER=kambar_minio
echo MINIO_ROOT_PASSWORD=KambarLocal2026
echo MINIO_ENDPOINT=localhost:9000
echo MINIO_ACCESS_KEY=kambar_minio
echo MINIO_SECRET_KEY=KambarLocal2026
echo MINIO_BUCKET_AVATARS=avatars
echo MINIO_BUCKET_FILES=files
echo MINIO_USE_SSL=false
echo.
echo EMAIL_FROM=noreply@kambar.app
echo RESEND_API_KEY=
echo.
echo MEDIA_SERVER_URL=http://localhost:3000
echo MEDIA_SERVER_SECRET=media-server-secret-local
echo.
echo CORS_ORIGINS=http://localhost:5173
echo.
echo RATE_LIMIT_LOGIN_MAX=5
echo RATE_LIMIT_LOGIN_WINDOW=900
)> ".env"
echo      OK - .env created
goto env_done

:env_exists
echo      OK - .env already exists

:env_done
echo.
echo [5/6] Installing dependencies...
if exist "backend\venv" goto venv_exists
echo      Creating Python virtual environment...
pushd backend
python -m venv venv || goto venv_failed
popd

:venv_exists
echo      Installing Python packages...
pushd backend
call venv\Scripts\pip install -q -r requirements.txt || goto pip_failed
popd
echo      OK - Python packages installed

if exist "frontend\node_modules" goto node_modules_exists
echo      Installing npm packages...
pushd frontend
call npm install || goto npm_failed
popd
echo      OK - Frontend packages installed
goto deps_done

:node_modules_exists
echo      OK - frontend node_modules already exists

:deps_done
echo.
echo [6/6] Starting Docker services and applying migrations...
docker compose up -d postgres redis minio || goto docker_compose_failed

echo      Waiting for PostgreSQL...
set /a TRIES=0
:wait_pg
set /a TRIES+=1
if %TRIES% gtr 30 goto postgres_timeout
timeout /t 2 /nobreak >nul
docker exec kambar_postgres pg_isready -U kambar >nul 2>&1
if errorlevel 1 goto wait_pg
echo      OK - PostgreSQL is ready

echo      Applying Alembic migrations...
pushd backend
call venv\Scripts\alembic upgrade head || goto alembic_failed
popd
echo      OK - Database schema is ready
echo.

echo Starting backend and frontend...
start "Kambar Backend (8000)" cmd /k "cd /d %~dp0backend && venv\Scripts\uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
timeout /t 4 /nobreak >nul
start "Kambar Frontend (5173)" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo ============================================================
echo   Setup complete
echo.
echo   App:      http://localhost:5173
echo   API:      http://localhost:8000/api/docs
echo   MinIO:    http://localhost:9001
echo.
echo   Next time use start.bat
echo ============================================================
echo.
pause
exit /b 0

:docker_not_running
echo.
echo ERROR: Docker Desktop is not available.
echo Start Docker Desktop, wait until it is fully loaded, then run setup.bat again.
echo.
pause
exit /b 1

:python_missing
echo.
echo ERROR: Python is not installed or not in PATH.
echo Install Python 3.10+ and run setup.bat again.
echo.
pause
exit /b 1

:node_missing
echo.
echo ERROR: Node.js is not installed or not in PATH.
echo Install Node.js LTS and run setup.bat again.
echo.
pause
exit /b 1

:venv_failed
popd
echo.
echo ERROR: Failed to create backend virtual environment.
echo Try: python -m pip install --upgrade pip
echo.
pause
exit /b 1

:pip_failed
popd
echo.
echo ERROR: Failed to install Python packages.
echo Try manually:
echo   cd backend
echo   venv\Scripts\pip install -r requirements.txt
echo.
pause
exit /b 1

:npm_failed
popd
echo.
echo ERROR: Failed to install npm packages.
echo Try manually:
echo   cd frontend
echo   npm install
echo.
pause
exit /b 1

:docker_compose_failed
echo.
echo ERROR: Failed to start Docker containers.
echo Make sure Docker Desktop is running and try again.
echo.
pause
exit /b 1

:postgres_timeout
echo.
echo ERROR: PostgreSQL did not become ready in time.
echo Check:
echo   docker compose logs postgres
echo.
pause
exit /b 1

:alembic_failed
popd
echo.
echo ERROR: Failed to apply database migrations.
echo Wait a few seconds and run setup.bat again.
echo.
pause
exit /b 1
