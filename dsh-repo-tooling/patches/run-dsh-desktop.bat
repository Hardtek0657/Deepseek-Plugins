@echo off
cd /d "D:\DSH-Repair\" || exit /b 1

call nvm use 22.19.0 || exit /b 1
call corepack yarn dev
