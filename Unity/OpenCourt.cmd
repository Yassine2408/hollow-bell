@echo off
setlocal
cd /d "%~dp0"
if not defined UNITY_EDITOR set "UNITY_EDITOR=%ProgramFiles%\Unity\Hub\Editor\6000.0.62f1\Editor\Unity.exe"
if not exist "%UNITY_EDITOR%" (
  echo Unity 6.0 editor not found at "%UNITY_EDITOR%".
  echo Add this folder to Unity Hub, open it, and choose Hollow Bell / Create practice scene.
  echo Or set UNITY_EDITOR to your Unity.exe path and run this launcher again.
  pause
  exit /b 1
)
start "" "%UNITY_EDITOR%" -projectPath "%CD%" -executeMethod BuildCourt.Create
