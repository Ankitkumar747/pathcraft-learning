@echo off
cd /d "%~dp0"

echo Starting PathCraft Learning...
echo.

if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo.
        echo Dependencies install nahi ho paayeen.
        pause
        exit /b 1
    )
)

echo Starting development server...
echo Browser me http://localhost:3000 kholen.
echo.

call npm run dev

if errorlevel 1 (
    echo.
    echo Server start nahi hua. Upar wala error check karein.
    pause
)
