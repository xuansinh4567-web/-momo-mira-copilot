@echo off
setlocal
cd /d "%~dp0"

echo [MoMo MIRA] Dang kiem tra Docker...
docker info >nul 2>&1
if errorlevel 1 (
  echo [LOI] Docker Desktop chua chay. Vui long mo Docker Desktop roi chay lai file nay.
  pause
  exit /b 1
)

echo [MoMo MIRA] Dang build va khoi chay container tai http://localhost:3001 ...
docker compose up -d --build --wait
if errorlevel 1 (
  echo [LOI] Khoi chay Docker that bai. Kiem tra log bang: docker compose logs -f
  pause
  exit /b 1
)

echo [MoMo MIRA] Da san sang! Dang mo trinh duyet tai http://localhost:3001 ...
start "" "http://localhost:3001"
endlocal
