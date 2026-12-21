@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto legacy
node serve.js --open
pause
exit /b
:legacy
title Locky local
echo Locky se abrira en tu navegador.
echo Mantener esta ventana abierta mientras conversas.
echo.
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $listener=[System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,4173); try { $listener.Start() } catch { Write-Host 'El puerto ya esta en uso. Abriendo Locky.'; Start-Process 'http://127.0.0.1:4173/'; exit }; Start-Process 'http://127.0.0.1:4173/'; try { while ($true) { $client=$listener.AcceptTcpClient(); try { $client.ReceiveTimeout=3000; $stream=$client.GetStream(); $reader=[System.IO.StreamReader]::new($stream); $null=$reader.ReadLine(); $body=[System.IO.File]::ReadAllBytes((Join-Path (Get-Location) 'index.html')); $nl=([string][char]13)+([string][char]10); $header=[System.Text.Encoding]::ASCII.GetBytes(('HTTP/1.1 200 OK' + $nl + 'Content-Type: text/html; charset=utf-8' + $nl + 'Content-Length: ' + $body.Length + $nl + 'Connection: close' + $nl + $nl)); $stream.Write($header,0,$header.Length); $stream.Write($body,0,$body.Length) } catch { } finally { $client.Close() } } } finally { $listener.Stop() }"
echo.
echo Si Locky se cerro, revisa el mensaje anterior.
pause
