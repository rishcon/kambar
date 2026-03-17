@echo off
docker ps >nul 2>&1
echo docker_errorlevel=%errorlevel%
if %errorlevel% neq 0 (
  echo FAIL
) else (
  echo OK
)
