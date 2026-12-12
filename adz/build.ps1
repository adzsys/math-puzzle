# Builds bin\adz\MathPuzzle.exe from the Adz sources in this folder. Needs Adz (github.com/adzsys/adz-language) in
# ADZ_HOME (default %USERPROFILE%\AdzLanguage) and, where there is a .cpp file, g++.
$ErrorActionPreference = 'Stop'
$adz = Join-Path $(if ($env:ADZ_HOME) { $env:ADZ_HOME } else { Join-Path $env:USERPROFILE 'AdzLanguage' }) 'native\adz.exe'
$root = Split-Path $PSScriptRoot
$out = Join-Path $root 'bin\adz'
New-Item -ItemType Directory -Force $out | Out-Null
& $adz build (Join-Path $PSScriptRoot 'math.adz') -o (Join-Path $out 'MathPuzzle.exe') --window --icon (Join-Path $PSScriptRoot 'math.ico')
if ($LASTEXITCODE -ne 0) { throw 'could not build MathPuzzle' }
