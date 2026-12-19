@echo off
setlocal
cd /d "%~dp0"
echo Hamgholle - Study group
echo If Node 24 is missing, a verified portable copy will be downloaded into this folder.
node -e "if (Number(process.versions.node.split('.')[0])<24) process.exit(1)" 2>nul
if not errorlevel 1 goto run
set "ARCH=x64"
if /I "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "ARCH=arm64"
set "EXPECTED=97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
if "%ARCH%"=="arm64" set "EXPECTED=e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f"
set "NODEDIR=node-v24.24.0-win-%ARCH%"
if exist "tools\%NODEDIR%\node.exe" goto ready
if not exist tools mkdir tools
curl.exe -fSL --retry 2 "https://nodejs.org/dist/v24.24.0/%NODEDIR%.zip" -o "tools\node.zip"
if errorlevel 1 goto failed
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -Algorithm SHA256 -LiteralPath 'tools\node.zip').Hash -ne $env:EXPECTED) {exit 1}"
if errorlevel 1 goto failed
tar.exe -xf "tools\node.zip" -C tools
if errorlevel 1 goto failed
:ready
set "PATH=%CD%\tools\%NODEDIR%;%PATH%"
:run
node launch.mjs
if errorlevel 1 goto failed
pause
exit /b 0
:failed
echo Could not finish setup. Check internet access or install Node.js 24 from nodejs.org.
pause
exit /b 1
