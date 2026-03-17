@echo off
chcp 65001 >nul
echo ==========================================
echo   Kambar -- Запуск
echo ==========================================

cd /d "%~dp0"

REM Если venv или .env нет -- значит setup.bat ещё не запускали
if not exist "backend\venv" (
    echo.
    echo  ВНИМАНИЕ: Проект не установлен!
    echo  Сначала запусти setup.bat ^(только один раз^).
    echo.
    pause
    exit /b 1
)
if not exist ".env" (
    echo.
    echo  ВНИМАНИЕ: Файл .env не найден!
    echo  Сначала запусти setup.bat ^(только один раз^).
    echo.
    pause
    exit /b 1
)

echo.
echo [1/5] Запускаю базы данных (PostgreSQL, Redis, MinIO)...
REM Check Docker is running first
docker ps >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo  ОШИБКА: Docker Desktop не запущен!
    echo  Запусти Docker Desktop и подожди пока он загрузится ^(зелёная иконка в трее^).
    echo.
    pause
    exit /b 1
)
REM Stop Docker backend in case it was left running (would conflict on port 8000)
docker compose stop backend >nul 2>&1
docker compose up -d postgres redis minio
if %errorlevel% neq 0 (
    echo ERROR: Docker failed. Make sure Docker Desktop is running!
    pause
    exit /b 1
)

echo.
echo [2/5] Waiting for databases to be ready...
:wait_db
timeout /t 3 /nobreak > nul
docker exec kambar_postgres pg_isready -U kambar >nul 2>&1
if %errorlevel% neq 0 (
    echo   Waiting for PostgreSQL...
    goto wait_db
)
echo   Databases ready!

echo.
echo [3/5] Applying database migrations (Alembic)...
call backend\venv\Scripts\activate.bat
cd backend
alembic upgrade head
cd ..
call backend\venv\Scripts\deactivate.bat
echo Migrations applied.

echo.
echo [4/5] Starting Backend API (port 8000)...
start "Kambar Backend" cmd /k "cd /d %~dp0backend && venv\Scripts\uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"

echo.
echo [5/5] Starting Frontend (port 5173)...
timeout /t 3 /nobreak > nul
start "Kambar Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo ==========================================
echo   Kambar started successfully!
echo.
echo   Kambar App:  http://localhost:5173
echo   API Docs:    http://localhost:8000/api/docs
echo   MinIO:       http://localhost:9001
echo.
echo   DB Info (for DBeaver / DataGrip):
echo   Host: localhost   Port: 5433
echo   DB:   kambar
echo   User: kambar
echo   Pass: LazerLazer12150305!
echo ==========================================
pause
