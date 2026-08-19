@echo off
REM 启动 Semantica Explorer 后端（白泽玄图 baize-xuantu 数据管线）
REM 用法: scripts\start-backend.bat

set "PY=C:\Users\KAISER\.workbuddy\binaries\python\versions\3.13.12\python.exe"
set "SEMANTICA=D:\workspace\semantica"
set "DEPS=%SEMANTICA%\.deps"

set "PYTHONPATH=%SEMANTICA%;%DEPS%"
set "SEMANTICA_ALLOW_ANONYMOUS=true"

echo Starting Semantica Explorer @ http://localhost:8000
cd /d "%SEMANTICA%"
"%PY%" -m uvicorn semantica.explorer.app:app --host 0.0.0.0 --port 8000
