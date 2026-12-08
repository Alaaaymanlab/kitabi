@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "assets\covers" mkdir "assets\covers"

rem 1) If the covers were already downloaded in Pictures\book_library_35, just copy them.
set "SRC="
if exist "%USERPROFILE%\Pictures\book_library_35\covers\30.jpg" set "SRC=%USERPROFILE%\Pictures\book_library_35\covers"
if exist "%USERPROFILE%\Pictures\book_library_35\book_library_35\covers\30.jpg" set "SRC=%USERPROFILE%\Pictures\book_library_35\book_library_35\covers"
if not "%SRC%"=="" (
  echo Copying the covers you already downloaded from: %SRC%
  copy /Y "%SRC%\*.jpg" "assets\covers\" >nul
  goto done
)

rem 2) Otherwise download the official covers now (needs internet and Python).
echo Downloading the official covers (takes a few minutes, keep the laptop on)...
set "PY=python"
where python >nul 2>nul || set "PY=py"
%PY% "tools\covers\fetch_covers.py"
if errorlevel 1 (
  echo.
  echo Python was not found. Install Python from python.org, then run this file again.
  pause
  exit /b 1
)
copy /Y "tools\covers\covers\*.jpg" "assets\covers\" >nul

:done
set /a N=0
for %%F in (assets\covers\*.jpg) do set /a N+=1
echo.
echo Covers in assets\covers: %N% of 30
start "" "covers-check.html"
pause
