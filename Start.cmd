@echo off
cd /d "%~dp0"
if not exist .env (
 copy .env.example .env >nul
 echo Set MONGODB_URI in .env, save and close Notepad.
 start /wait notepad.exe .env
)
if not exist node_modules\.bin\esbuild.cmd (
 call npm ci
 if errorlevel 1 goto done
)
call npm start
:done
pause
