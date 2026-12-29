@echo off
title MedBill Pro v1.3.0 — Windows Installer Builder
echo ========================================================
echo   MedBill Pro v1.3.0 — Building Windows .EXE Installer
echo ========================================================
echo.
echo [1/3] Installing dependencies...
call npm install
if errorlevel 1 (
  echo.
  echo ERROR: npm install failed! Make sure Node.js is installed.
  pause
  exit /b 1
)
echo.
echo [2/3] Generating app icon...
call npm run make-icon
if errorlevel 1 (
  echo.
  echo ERROR: Icon generation failed!
  pause
  exit /b 1
)
echo.
echo [3/3] Packaging Windows Installer (.exe) and Portable (.exe)...
call npm run build
if errorlevel 1 (
  echo.
  echo ERROR: Build failed! Check the error message above.
  pause
  exit /b 1
)
echo.
echo ========================================================
echo   SUCCESS! Check the "dist" folder for your .exe files!
echo ========================================================
explorer dist
pause
