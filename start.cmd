@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $node=(Get-Command node.exe -ErrorAction SilentlyContinue).Source; if(-not $node){$app=Get-AppxPackage -Name OpenAI.CodexPrimaryRuntime | Select-Object -First 1; if($app){$node=Join-Path $app.InstallLocation 'dependencies/node/bin/node.exe'}}; if(-not $node){throw 'Node.js 24+ is required'}; & $node 'server.mjs'; exit $LASTEXITCODE"
if errorlevel 1 pause
