@echo off
title MedBill Pro - Build Windows .EXE Installer
echo ====================================================
echo   MedBill Pro v1.0.0 - Building Windows Installer
echo ====================================================
echo.
call npm install
if errorlevel 1 (
  echo [ERROR] Please install Node.js from https://nodejs.org first!
  pause
  exit /b 1
)
call node scripts/make-icon.js
call npm run dist:win
echo.
echo ====================================================
echo   DONE! Check the "dist" folder for:
echo   1. MedBill-Pro-1.0.0-nsis.exe (Full Installer)
echo   2. MedBill-Pro-1.0.0-portable.exe (Portable EXE)
echo ====================================================
explorer dist
pause
