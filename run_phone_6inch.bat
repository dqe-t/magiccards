@echo off
cd /d "%~dp0"
start "" "http://localhost:5173/?width=800&height=400&inches=6.0"
npm run dev
