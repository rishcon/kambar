@echo off
chcp 65001 >nul
setlocal enableextensions disabledelayedexpansion

cd /d "%~dp0"

echo.
echo  ============================================================
echo    KAMBAR -- Первоначальная установка
echo  ============================================================
echo.
echo  Этот скрипт сделает всё сам. Просто жди.
echo  Займёт около 3-5 минут при первом запуске.
echo.

REM ================================================================
REM  ШАГ 1 -- Проверка Docker Desktop
REM ================================================================
echo  [1/6] Проверяю Docker Desktop...

docker info >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo  ОШИБКА: Docker Desktop не запущен или не установлен!
    echo.
    echo  Что нужно сделать:
    echo    1. Если не установлен -- скачай и установи:
    echo       https://www.docker.com/products/docker-desktop/
    echo.
    echo    2. Запусти Docker Desktop (значок кита на рабочем столе)
    echo.
    echo    3. Подожди 1-2 минуты пока иконка в трее внизу справа
    echo       перестанет крутиться и станет зелёной
    echo.
    echo    4. Запусти setup.bat снова
    echo.
    pause
    exit /b 1
)
echo       OK (Docker работает)


REM ================================================================
REM  ШАГ 2 -- Проверка Python
REM ================================================================
echo  [2/6] Проверяю Python...

python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo  ОШИБКА: Python не установлен или не добавлен в PATH!
    echo.
    echo  Что нужно сделать:
    echo    1. Скачай Python 3.10 или новее:
    echo       https://www.python.org/downloads/
    echo.
    echo    2. Запусти установщик и ОБЯЗАТЕЛЬНО поставь галочку:
    echo       "Add Python to PATH"  ^<-- без этой галочки не заработает
    echo.
    echo    3. После установки ПЕРЕЗАПУСТИ этот скрипт
    echo.
    pause
    exit /b 1
)
for /f "tokens=2" %%v in ('python --version 2^>^&1') do set PYVER=%%v
echo       OK (Python %PYVER%)


REM ================================================================
REM  ШАГ 3 -- Проверка Node.js
REM ================================================================
echo  [3/6] Проверяю Node.js...

node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo  ОШИБКА: Node.js не установлен!
    echo.
    echo  Что нужно сделать:
    echo    1. Зайди на сайт: https://nodejs.org/
    echo    2. Нажми на зелёную кнопку LTS (рекомендуется)
    echo    3. Установи и ПЕРЕЗАПУСТИ этот скрипт
    echo.
    pause
    exit /b 1
)
for /f %%v in ('node --version') do set NODEVER=%%v
echo       OK (Node.js %NODEVER%)


REM ================================================================
REM  ШАГ 4 -- Создание .env (конфигурация)
REM ================================================================
echo  [4/6] Настраиваю конфигурацию (.env)...

if not exist ".env" (
    echo       Создаю .env файл с настройками для локальной разработки...

    echo APP_ENV=development>.env
    echo SECRET_KEY=dev-secret-key-kambar-platform-2026-local-only>>.env
    echo ALGORITHM=HS256>>.env
    echo ACCESS_TOKEN_EXPIRE_MINUTES=15>>.env
    echo REFRESH_TOKEN_EXPIRE_DAYS=30>>.env
    echo.>>.env
    echo POSTGRES_USER=kambar>>.env
    echo POSTGRES_PASSWORD=KambarLocal2026>>.env
    echo POSTGRES_DB=kambar>>.env
    echo POSTGRES_HOST=localhost>>.env
    echo POSTGRES_PORT=5433>>.env
    echo DATABASE_URL=postgresql+asyncpg://kambar:KambarLocal2026@localhost:5433/kambar>>.env
    echo.>>.env
    echo REDIS_HOST=localhost>>.env
    echo REDIS_PORT=6379>>.env
    echo REDIS_PASSWORD=KambarLocal2026>>.env
    echo REDIS_URL=redis://:KambarLocal2026@localhost:6379/0>>.env
    echo.>>.env
    echo MINIO_ROOT_USER=kambar_minio>>.env
    echo MINIO_ROOT_PASSWORD=KambarLocal2026>>.env
    echo MINIO_ENDPOINT=localhost:9000>>.env
    echo MINIO_ACCESS_KEY=kambar_minio>>.env
    echo MINIO_SECRET_KEY=KambarLocal2026>>.env
    echo MINIO_BUCKET_AVATARS=avatars>>.env
    echo MINIO_BUCKET_FILES=files>>.env
    echo MINIO_USE_SSL=false>>.env
    echo.>>.env
    echo EMAIL_FROM=noreply@kambar.app>>.env
    echo RESEND_API_KEY=>>.env
    echo.>>.env
    echo MEDIA_SERVER_URL=http://localhost:3000>>.env
    echo MEDIA_SERVER_SECRET=media-server-secret-local>>.env
    echo.>>.env
    echo CORS_ORIGINS=http://localhost:5173>>.env
    echo.>>.env
    echo RATE_LIMIT_LOGIN_MAX=5>>.env
    echo RATE_LIMIT_LOGIN_WINDOW=900>>.env

    echo       OK (.env создан)
) else (
    echo       OK (.env уже существует, не трогаю)
)


REM ================================================================
REM  ШАГ 5 -- Установка зависимостей (Python + Node)
REM ================================================================
echo  [5/6] Устанавливаю зависимости...

REM --- Python venv ---
if not exist "backend\venv" (
    echo       Создаю Python виртуальное окружение...
    cd backend
    python -m venv venv
    if %errorlevel% neq 0 (
        echo.
        echo  ОШИБКА: Не удалось создать Python окружение!
        echo.
        echo  Попробуй выполнить в терминале и запустить скрипт снова:
        echo    python -m pip install --upgrade pip
        echo.
        cd ..
        pause
        exit /b 1
    )
    cd ..
)

echo       Устанавливаю Python библиотеки (2-3 минуты, пожалуйста подожди)...
cd backend
venv\Scripts\pip install -q -r requirements.txt
if %errorlevel% neq 0 (
    echo.
    echo  ОШИБКА: Не удалось установить Python библиотеки!
    echo.
    echo  Попробуй вручную в терминале:
    echo    cd backend
    echo    venv\Scripts\pip install -r requirements.txt
    echo.
    echo  Если видишь ошибку про Visual C++ -- скачай и установи:
    echo  https://visualstudio.microsoft.com/visual-cpp-build-tools/
    echo.
    cd ..
    pause
    exit /b 1
)
cd ..
echo       OK (Python библиотеки установлены)

REM --- Node modules ---
if not exist "frontend\node_modules" (
    echo       Устанавливаю npm пакеты (1-2 минуты)...
    cd frontend
    npm install
    if %errorlevel% neq 0 (
        echo.
        echo  ОШИБКА: Не удалось установить npm пакеты!
        echo.
        echo  Попробуй вручную в терминале:
        echo    cd frontend
        echo    npm install
        echo.
        cd ..
        pause
        exit /b 1
    )
    cd ..
    echo       OK (Frontend пакеты установлены)
) else (
    echo       OK (Frontend -- node_modules уже есть)
)


REM ================================================================
REM  ШАГ 6 -- Docker: запуск баз данных + миграции
REM ================================================================
echo  [6/6] Запускаю базы данных и применяю миграции...

docker compose up -d postgres redis minio
if %errorlevel% neq 0 (
    echo.
    echo  ОШИБКА: Не удалось запустить Docker контейнеры!
    echo.
    echo  Что нужно сделать:
    echo    - Убедись что Docker Desktop открыт и работает
    echo    - Подожди пока иконка Docker стала зелёной
    echo    - Запусти setup.bat снова
    echo.
    pause
    exit /b 1
)

echo       Жду пока PostgreSQL запустится (обычно 5-15 секунд)...
set /a TRIES=0
:wait_pg
set /a TRIES+=1
if %TRIES% gtr 30 (
    echo.
    echo  ОШИБКА: PostgreSQL не запустился за 60 секунд!
    echo.
    echo  Посмотри что происходит командой:
    echo    docker compose logs postgres
    echo.
    pause
    exit /b 1
)
timeout /t 2 /nobreak >nul
docker exec kambar_postgres pg_isready -U kambar >nul 2>&1
if %errorlevel% neq 0 goto wait_pg
echo       OK (PostgreSQL готов)

echo       Создаю таблицы в базе данных (миграции)...
cd backend
venv\Scripts\alembic upgrade head
if %errorlevel% neq 0 (
    echo.
    echo  ОШИБКА: Не удалось создать таблицы в базе данных!
    echo.
    echo  Скорее всего PostgreSQL ещё не до конца запустился.
    echo  Попробуй:
    echo    1. Подожди 10-15 секунд
    echo    2. Запусти setup.bat снова
    echo       (он пропустит уже установленное и только применит миграции)
    echo.
    echo  Если не помогает -- удали файл .env и запусти setup.bat снова.
    echo  Скрипт создаст правильный .env автоматически.
    echo.
    cd ..
    pause
    exit /b 1
)
cd ..
echo       OK (Таблицы созданы)


REM ================================================================
REM  ФИНИШ -- Запуск приложения
REM ================================================================
echo.
echo  Запускаю Backend и Frontend...
echo  Сейчас откроются два окна -- НЕ ЗАКРЫВАЙ ИХ!
echo.

start "Kambar Backend (порт 8000)" cmd /k "cd /d %~dp0backend && venv\Scripts\uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
timeout /t 4 /nobreak >nul
start "Kambar Frontend (порт 5173)" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo  ============================================================
echo.
echo    ВСЁ ГОТОВО! Открой в браузере:
echo.
echo      Приложение   -->  http://localhost:5173
echo      API (Docs)   -->  http://localhost:8000/api/docs
echo      MinIO файлы  -->  http://localhost:9001
echo.
echo  ------------------------------------------------------------
echo.
echo    Что делать дальше:
echo.
echo      Для остановки -- запусти stop.bat
echo      Для следующего запуска -- запусти start.bat
echo        (setup.bat нужен только один раз)
echo.
echo  ------------------------------------------------------------
echo.
echo    Открылись 2 окна (Backend и Frontend).
echo    НЕ ЗАКРЫВАЙ их пока работаешь с приложением!
echo.
echo  ============================================================
echo.
pause
endlocal
