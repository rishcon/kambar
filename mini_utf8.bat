@echo off
chcp 65001>nul
echo Проверка
docker ps >nul 2>&1
echo EL=%errorlevel%
if %errorlevel% neq 0 (
  echo FAIL
) else (
  echo OK
)
