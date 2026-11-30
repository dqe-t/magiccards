@echo off
if exist "%~dp0dist\les_cartes_magiques.exe" (
  start "" "%~dp0dist\les_cartes_magiques.exe" --windowed --width 800 --height 400 --screen-inches 6.0
) else (
  cd /d "%~dp0"
  start "" "http://localhost:5173/?width=800&height=400&inches=6.0"
  npm run dev
)
