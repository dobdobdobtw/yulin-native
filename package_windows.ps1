[CmdletBinding()]
param(
    [ValidateSet("MinGW", "MSVC")][string]$Toolchain = "MSVC",
    [string]$SDL2Root = $env:SDL2_ROOT,
    [string]$Version = (Get-Date -Format "yyyy.MM.dd.HHmm"),
    [string]$OutputDir = "dist\yulin-windows"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$out = Join-Path $root $OutputDir

if ($Toolchain -eq "MinGW") {
    & (Join-Path $root "build_mingw.ps1") -SDL2Root $SDL2Root
    $exe = Join-Path $root "build-mingw\bin\yulin_native.exe"
} else {
    & (Join-Path $root "build_msvc.ps1") -SDL2Root $SDL2Root
    $exe = Join-Path $root "build-msvc\bin\Release\yulin_native.exe"
    if (-not (Test-Path $exe)) { $exe = Join-Path $root "build-msvc\bin\yulin_native.exe" }
}
if (-not (Test-Path $exe)) { throw "找不到編譯結果：$exe" }
if ([string]::IsNullOrWhiteSpace($SDL2Root)) { throw "SDL2Root 不可為空。" }

New-Item $out -ItemType Directory -Force | Out-Null
Get-ChildItem $out -Force | Remove-Item -Recurse -Force
Copy-Item $exe (Join-Path $out "yulin_native.exe")
$possibleDlls = @(
    (Join-Path $SDL2Root "lib\x64\SDL2.dll"),
    (Join-Path $SDL2Root "bin\SDL2.dll"),
    (Join-Path $SDL2Root "SDL2.dll")
)
$dll = $possibleDlls | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $dll) { throw "找不到 SDL2.dll，請確認 SDL2_ROOT 指向 SDL2 開發套件根目錄。" }
Copy-Item $dll (Join-Path $out "SDL2.dll")
Copy-Item (Join-Path $root "README_WINDOWS.md") (Join-Path $out "README.txt")
Copy-Item (Join-Path $root "launcher.ps1") (Join-Path $out "launcher.ps1")
Copy-Item (Join-Path $root "launcher.cmd") (Join-Path $out "啟動遊戲.cmd")

@{
    game = "御臨天下"
    version = $Version
    executable = "yulin_native.exe"
    built_at_utc = [DateTime]::UtcNow.ToString("o")
    toolchain = $Toolchain
} | ConvertTo-Json | Set-Content (Join-Path $out "version.json") -Encoding UTF8
$zip = Join-Path (Split-Path $out -Parent) ("yulin-windows-" + $Version + ".zip")
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $out "*") -DestinationPath $zip -CompressionLevel Optimal
Write-Host "Windows package ready: $out" -ForegroundColor Green
Write-Host "Release ZIP ready: $zip" -ForegroundColor Green
