@echo off
title Push Armor Hero Project to GitHub
echo ======================================================
echo   One-Click Sync to GitHub (Armor Hero 3D Roguelite)
echo ======================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0push-to-github.ps1"
echo.
pause
