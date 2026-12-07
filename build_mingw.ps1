[CmdletBinding()]
param(
    [string]$SDL2Root = $env:SDL2_ROOT,
    [string]$BuildDir = "build-mingw",
    [switch]$Clean
)
$ErrorActionPreference = "Stop"

if (-not (Get-Command cmake -ErrorAction SilentlyContinue)) { throw "找不到 cmake，請先安裝 CMake。" }
if (-not (Get-Command mingw32-make -ErrorAction SilentlyContinue)) { throw "找不到 mingw32-make，請安裝 MinGW-w64 並加入 PATH。" }
if ([string]::IsNullOrWhiteSpace($SDL2Root)) { throw "請設定 SDL2_ROOT，例如 `$env:SDL2_ROOT='C:\libs\SDL2-2.30.0'。" }

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$build = Join-Path $root $BuildDir
if ($Clean -and (Test-Path $build)) { Remove-Item $build -Recurse -Force }

cmake -S $root -B $build -G "MinGW Makefiles" -DCMAKE_BUILD_TYPE=Release -DSDL2_ROOT="$SDL2Root"
cmake --build $build --config Release --parallel
Write-Host "MinGW build completed: $build\bin\yulin_native.exe" -ForegroundColor Green
