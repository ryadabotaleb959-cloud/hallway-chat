@echo off
cd /d "%~dp0"
if not exist C:\xampp\cloudflared.exe (echo Put cloudflared.exe in C:\xampp first & pause & exit /b)
start "Hallway server" C:\xampp\php\php.exe -S 127.0.0.1:8000 router.php
C:\xampp\cloudflared.exe tunnel --url http://127.0.0.1:8000
pause
