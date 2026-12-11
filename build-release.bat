@echo off
title Build Armor Hero Online Release Package
echo ======================================================
echo   Packaging Armor Hero Game for Static Web Hosting
echo ======================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-release.ps1"
echo.
pause
