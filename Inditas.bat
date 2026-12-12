@echo off
chcp 65001 >nul
title KOVA Ruhafoto studio
cd /d "%~dp0app"
if not exist ".venv\Scripts\python.exe" (
  echo Elso inditas: kepseged telepitese...
  python -m venv .venv
  .venv\Scripts\python.exe -m pip install -q pillow pillow-heif
)
node server.ts
pause
