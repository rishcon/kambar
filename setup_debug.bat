@echo off
chcp 65001 >nul
setlocal enableextensions disabledelayedexpansion

cd /d "%~dp0"

echo.
echo  ============================================================
echo    KAMBAR -- ?ç‘????ø‘Øø>‘??ø‘? ‘?‘?‘'ø???óø
echo  ============================================================
echo.
echo  -‘'?‘' ‘?ó‘?ñõ‘' ‘??ç>øç‘' ?‘?‘' ‘?ø?. ?‘??‘?‘'? ?ñ.
echo  -øü?‘'‘' ?ó?>? 3-5 ?ñ?‘?‘' õ‘?ñ õç‘???? úøõ‘?‘?óç.
echo.

REM ================================================================
REM  ð?" 1 -- ?‘???ç‘?óø Docker Desktop
REM ================================================================
echo  [1/6] ?‘???ç‘?‘?‘? Docker Desktop...

docker ps >nul 2>&1
echo DEBUG_DOCKER_ERRORLEVEL=%errorlevel%
docker ps
echo DEBUG_AFTER_VISIBLE=%errorlevel%
if %errorlevel% neq 0 (
    echo.
    echo  ?ð?'??: Docker Desktop ?ç úøõ‘?‘%ç? ñ>ñ ?ç ‘?‘?‘'ø???>ç?!
    echo.
    echo  ‘'? ?‘??? ‘??ç>ø‘'‘?:
    echo    1. ‘?>ñ ?ç ‘?‘?‘'ø???>ç? -- ‘?óø‘Øøü ñ ‘?‘?‘'ø???ñ:
    echo       https://www.docker.com/products/docker-desktop/
    echo.
    echo    2. -øõ‘?‘?‘'ñ Docker Desktop (ú?ø‘Ø?ó óñ‘'ø ?ø ‘?ø+?‘Øç? ‘?‘'?>ç)
    echo.
    echo    3. ?????ñ 1-2 ?ñ?‘?‘'‘< õ?óø ñó??óø ? ‘'‘?çç ??ñú‘? ‘?õ‘?ø?ø
    echo       õç‘?ç‘?‘'ø?ç‘' ó‘?‘?‘'ñ‘'‘?‘?‘? ñ ‘?‘'ø?ç‘' úç>‘'??ü
    echo.
    echo    4. -øõ‘?‘?‘'ñ setup.bat ‘????ø
    echo.
    pause
    exit /b 1
)
echo       OK (Docker ‘?ø+?‘'øç‘')


REM ================================================================
REM  ð?" 2 -- ?‘???ç‘?óø Python
REM ================================================================
echo  [2/6] ?‘???ç‘?‘?‘? Python...

python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo  ?ð?'??: Python ?ç ‘?‘?‘'ø???>ç? ñ>ñ ?ç ??+ø?>ç? ? PATH!
    echo.
    echo  ‘'? ?‘??? ‘??ç>ø‘'‘?:
    echo    1. öóø‘Øøü Python 3.10 ñ>ñ ???çç:
    echo       https://www.python.org/downloads/
    echo.
    echo    2. -øõ‘?‘?‘'ñ ‘?‘?‘'ø???‘%ñó ñ ?'ô-?÷>¿?? õ?‘?‘'ø?‘? ?ø>?‘Øó‘?:
    echo       "Add Python to PATH"  ^<-- +çú ‘?‘'?ü ?ø>?‘Øóñ ?ç úø‘?ø+?‘'øç‘'
    echo.
    echo    3. ??‘?>ç ‘?‘?‘'ø???óñ ?ÿ-???ö÷? ‘?‘'?‘' ‘?ó‘?ñõ‘'
    echo.
    pause
    exit /b 1
)
for /f "tokens=2" %%v in ('python --version 2^>^&1') do set PYVER=%%v
echo       OK (Python %PYVER%)


REM ================================================================
REM  ð?" 3 -- ?‘???ç‘?óø Node.js
REM ================================================================
echo  [3/6] ?‘???ç‘?‘?‘? Node.js...

node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo  ?ð?'??: Node.js ?ç ‘?‘?‘'ø???>ç?!
    echo.
    echo  ‘'? ?‘??? ‘??ç>ø‘'‘?:
    echo    1. -øü?ñ ?ø ‘?øü‘': https://nodejs.org/
    echo    2. ?ø?ñ ?ø úç>‘'?‘?‘? ó??õó‘? LTS (‘?çó??ç??‘?ç‘'‘?‘?)
    echo    3. ?‘?‘'ø???ñ ñ ?ÿ-???ö÷? ‘?‘'?‘' ‘?ó‘?ñõ‘'
    echo.
    pause
    exit /b 1
)
for /f %%v in ('node --version') do set NODEVER=%%v
echo       OK (Node.js %NODEVER%)


REM ================================================================
REM  ð?" 4 -- ö?ú?ø?ñç .env (ó??‘"ñ?‘?‘?ø‘Åñ‘?)
REM ================================================================
echo  [4/6] ?ø‘?‘'‘?øñ?ø‘? ó??‘"ñ?‘?‘?ø‘Åñ‘? (.env)...

if not exist ".env" (
    echo       ö?ú?ø‘? .env ‘"øü> ‘? ?ø‘?‘'‘??üóø?ñ ?>‘? >?óø>‘???ü ‘?øú‘?ø+?‘'óñ...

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

    echo       OK (.env ‘??ú?ø?)
) else (
    echo       OK (.env ‘?ç ‘?‘?‘%ç‘?‘'?‘?ç‘', ?ç ‘'‘???ø‘?)
)


REM ================================================================
REM  ð?" 5 -- ?‘?‘'ø???óø úø?ñ‘?ñ??‘?‘'çü (Python + Node)
REM ================================================================
echo  [5/6] ?‘?‘'ø?ø?>ñ?ø‘? úø?ñ‘?ñ??‘?‘'ñ...

REM --- Python venv ---
if not exist "backend\venv" (
    echo       ö?ú?ø‘? Python ?ñ‘?‘'‘?ø>‘???ç ?ó‘?‘?ç?ñç...
    cd backend
    python -m venv venv
    if %errorlevel% neq 0 (
        echo.
        echo  ?ð?'??: ?ç ‘??ø>?‘?‘? ‘??ú?ø‘'‘? Python ?ó‘?‘?ç?ñç!
        echo.
        echo  ??õ‘??+‘?ü ?‘<õ?>?ñ‘'‘? ? ‘'ç‘??ñ?ø>ç ñ úøõ‘?‘?‘'ñ‘'‘? ‘?ó‘?ñõ‘' ‘????ø:
        echo    python -m pip install --upgrade pip
        echo.
        cd ..
        pause
        exit /b 1
    )
    cd ..
)

echo       ?‘?‘'ø?ø?>ñ?ø‘? Python +ñ+>ñ?‘'çóñ (2-3 ?ñ?‘?‘'‘<, õ?ø>‘?ü‘?‘'ø õ????ñ)...
cd backend
venv\Scripts\pip install -q -r requirements.txt
if %errorlevel% neq 0 (
    echo.
    echo  ?ð?'??: ?ç ‘??ø>?‘?‘? ‘?‘?‘'ø???ñ‘'‘? Python +ñ+>ñ?‘'çóñ!
    echo.
    echo  ??õ‘??+‘?ü ?‘?‘?‘Ø?‘?‘? ? ‘'ç‘??ñ?ø>ç:
    echo    cd backend
    echo    venv\Scripts\pip install -r requirements.txt
    echo.
    echo  ‘?>ñ ?ñ?ñ‘?‘? ?‘?ñ+ó‘? õ‘?? Visual C++ -- ‘?óø‘Øøü ñ ‘?‘?‘'ø???ñ:
    echo  https://visualstudio.microsoft.com/visual-cpp-build-tools/
    echo.
    cd ..
    pause
    exit /b 1
)
cd ..
echo       OK (Python +ñ+>ñ?‘'çóñ ‘?‘?‘'ø???>ç?‘<)

REM --- Node modules ---
if not exist "frontend\node_modules" (
    echo       ?‘?‘'ø?ø?>ñ?ø‘? npm õøóç‘'‘< ^(1-2 ?ñ?‘?‘'‘<^)...
    cd frontend
    npm install
    if %errorlevel% neq 0 (
        echo.
        echo  ?ð?'??: ?ç ‘??ø>?‘?‘? ‘?‘?‘'ø???ñ‘'‘? npm õøóç‘'‘<!
        echo.
        echo  ??õ‘??+‘?ü ?‘?‘?‘Ø?‘?‘? ? ‘'ç‘??ñ?ø>ç:
        echo    cd frontend
        echo    npm install
        echo.
        cd ..
        pause
        exit /b 1
    )
    cd ..
    echo       OK (Frontend õøóç‘'‘< ‘?‘?‘'ø???>ç?‘<)
) else (
    echo       OK (Frontend -- node_modules ‘?ç ç‘?‘'‘?)
)


REM ================================================================
REM  ð?" 6 -- Docker: úøõ‘?‘?ó +øú ?ø??‘<‘: + ?ñ?‘?ø‘Åññ
REM ================================================================
echo  [6/6] -øõ‘?‘?óø‘? +øú‘< ?ø??‘<‘: ñ õ‘?ñ?ç?‘?‘? ?ñ?‘?ø‘Åññ...

docker compose up -d postgres redis minio
if %errorlevel% neq 0 (
    echo.
    echo  ?ð?'??: ?ç ‘??ø>?‘?‘? úøõ‘?‘?‘'ñ‘'‘? Docker ó??‘'çü?ç‘?‘<!
    echo.
    echo  ‘'? ?‘??? ‘??ç>ø‘'‘?:
    echo    - ?+ç?ñ‘?‘? ‘Ø‘'? Docker Desktop ?‘'ó‘?‘<‘' ñ ‘?ø+?‘'øç‘'
    echo    - ?????ñ õ?óø ñó??óø Docker ‘?‘'ø>ø úç>‘'??ü
    echo    - -øõ‘?‘?‘'ñ setup.bat ‘????ø
    echo.
    pause
    exit /b 1
)

echo       -?‘? õ?óø PostgreSQL úøõ‘?‘?‘'ñ‘'‘?‘? (?+‘<‘Ø?? 5-15 ‘?çó‘???)...
set /a TRIES=0
:wait_pg
set /a TRIES+=1
if %TRIES% gtr 30 (
    echo.
    echo  ?ð?'??: PostgreSQL ?ç úøõ‘?‘?‘'ñ>‘?‘? úø 60 ‘?çó‘???!
    echo.
    echo  ??‘???‘'‘?ñ ‘Ø‘'? õ‘??ñ‘?‘:??ñ‘' ó??ø???ü:
    echo    docker compose logs postgres
    echo.
    pause
    exit /b 1
)
timeout /t 2 /nobreak >nul
docker exec kambar_postgres pg_isready -U kambar >nul 2>&1
if %errorlevel% neq 0 goto wait_pg
echo       OK (PostgreSQL ??‘'??)

echo       ö?ú?ø‘? ‘'ø+>ñ‘Å‘< ? +øúç ?ø??‘<‘: (?ñ?‘?ø‘Åññ)...
cd backend
venv\Scripts\alembic upgrade head
if %errorlevel% neq 0 (
    echo.
    echo  ?ð?'??: ?ç ‘??ø>?‘?‘? ‘??ú?ø‘'‘? ‘'ø+>ñ‘Å‘< ? +øúç ?ø??‘<‘:!
    echo.
    echo  öó?‘?çç ?‘?ç?? PostgreSQL ç‘%‘' ?ç ?? ó??‘Åø úøõ‘?‘?‘'ñ>‘?‘?.
    echo  ??õ‘??+‘?ü:
    echo    1. ?????ñ 10-15 ‘?çó‘???
    echo    2. -øõ‘?‘?‘'ñ setup.bat ‘????ø
    echo       ?? õ‘??õ‘?‘?‘'ñ‘' ‘?ç ‘?‘?‘'ø???>ç???ç ñ ‘'?>‘?ó? õ‘?ñ?ç?ñ‘' ?ñ?‘?ø‘Åññ
    echo.
    echo  ‘?>ñ ?ç õ????øç‘' -- ‘??ø>ñ ‘"øü> .env ñ úøõ‘?‘?‘'ñ setup.bat ‘????ø.
    echo  öó‘?ñõ‘' ‘??ú?ø‘?‘' õ‘?ø?ñ>‘??‘<ü .env ø?‘'??ø‘'ñ‘Øç‘?óñ.
    echo.
    cd ..
    pause
    exit /b 1
)
cd ..
echo       OK (÷ø+>ñ‘Å‘< ‘??ú?ø?‘<)


REM ================================================================
REM  ý???ð -- -øõ‘?‘?ó õ‘?ñ>?ç?ñ‘?
REM ================================================================
echo.
echo  -øõ‘?‘?óø‘? Backend ñ Frontend...
echo  öçü‘Øø‘? ?‘'ó‘??‘?‘'‘?‘? ??ø ?ó?ø -- ? -??ÿ<'?T ??!
echo.

start "Kambar Backend (õ?‘?‘' 8000)" cmd /k "cd /d %~dp0backend && venv\Scripts\uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
timeout /t 4 /nobreak >nul
start "Kambar Frontend (õ?‘?‘' 5173)" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo  ============================================================
echo.
echo    'ö? "?÷?'?! ?‘'ó‘??ü ? +‘?ø‘?úç‘?ç:
echo.
echo      ?‘?ñ>?ç?ñç   -->  http://localhost:5173
echo      API (Docs)   -->  http://localhost:8000/api/docs
echo      MinIO ‘"øü>‘<  -->  http://localhost:9001
echo.
echo  ------------------------------------------------------------
echo.
echo    ‘'? ?ç>ø‘'‘? ?ø>‘?‘?ç:
echo.
echo      ">‘? ?‘?‘'ø???óñ -- úøõ‘?‘?‘'ñ stop.bat
echo      ">‘? ‘?>ç?‘?‘?‘%ç?? úøõ‘?‘?óø -- úøõ‘?‘?‘'ñ start.bat
echo        (setup.bat ?‘?ç? ‘'?>‘?ó? ??ñ? ‘?øú)
echo.
echo  ------------------------------------------------------------
echo.
echo    ?‘'ó‘?‘<>ñ‘?‘? 2 ?ó?ø (Backend ñ Frontend).
echo    ? -??ÿ<'?T ñ‘: õ?óø ‘?ø+?‘'øç‘?‘? ‘? õ‘?ñ>?ç?ñç?!
echo.
echo  ============================================================
echo.
pause
endlocal
