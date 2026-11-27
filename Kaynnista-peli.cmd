@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js puuttuu. Asenna Node.js ja avaa tama tiedosto uudelleen.
  pause
  exit /b 1
)
title Etanaralli - lahiverkkopeli
echo.
echo Etanaralli kaynnistyy lahiverkkoon.
echo Avaa alla oleva lahiverkko-osoite iPadin Safarissa.
echo Tietokoneen ja iPadin tulee olla samassa lahiverkossa.
echo Pida tama ikkuna auki pelin ajan. Lopeta painamalla Ctrl+C.
echo.
node tools\serve.mjs
if errorlevel 1 (
  echo.
  echo Kaynnistys epaonnistui. Jos portti on jo kaytossa, peli voi olla jo kaynnissa.
  pause
)
