[CmdletBinding()]
param(
    [string]$SDL2Root = $env:SDL2_ROOT,
    [string]$BuildDir = "build-msvc",
    [switch]$Clean
)
$ErrorActionPreference = "Stop"

if (-not (Get-Command cmake -ErrorAction SilentlyContinue)) { throw "找不到 cmake，請先安裝 CMake。" }
if ([string]::IsNullOrWhiteSpace($SDL2Root)) { throw "請設定 SDL2_ROOT，例如 `$env:SDL2_ROOT='C:\libs\SDL2-2.30.0'。" }

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$build = Join-Path $root $BuildDir
if ($Clean -and (Test-Path $build)) { Remove-Item $build -Recurse -Force }

$generator = ""
if (Get-Command ninja -ErrorAction SilentlyContinue) {
    $generator = "Ninja"
    cmake -S $root -B $build -G $generator -DCMAKE_BUILD_TYPE=Release -DSDL2_ROOT="$SDL2Root"
    cmake --build $build --config Release --parallel
} else {
    $generator = "Visual Studio 17 2022"
    cmake -S $root -B $build -G $generator -A x64 -DSDL2_ROOT="$SDL2Root"
    cmake --build $build --config Release --parallel
}
Write-Host "MSVC build completed: $build\bin\Release\yulin_native.exe (or $build\bin\yulin_native.exe)" -ForegroundColor Green
