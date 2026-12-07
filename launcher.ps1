[CmdletBinding()]
param(
    [string]$ManifestUrl = $env:YULIN_UPDATE_MANIFEST,
    [string]$GameExe = "yulin_game.exe"
)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$exe = Join-Path $root $GameExe
$localVersionFile = Join-Path $root "version.json"
$urlFile = Join-Path $root "update-url.txt"
$logFile = Join-Path $root "update.log"
$defaultManifest = "https://github.com/dobdobdobtw/yulin-native/releases/latest/download/latest.json"

function Log([string]$message) {
    $line = "[{0}] {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $message
    try { Add-Content -Path $logFile -Value $line -Encoding UTF8 } catch {}
}

function Get-BuildNumber($manifest) {
    if ($null -ne $manifest.build) { return [int64]$manifest.build }
    $digits = [regex]::Match([string]$manifest.version, '^\d{4}\.\d{1,2}\.\d{1,2}').Value -replace '\D', ''
    if ([string]::IsNullOrWhiteSpace($digits)) { return [int64]0 }
    return [int64]$digits.PadRight(8, '0')
}

function Get-CacheBustedUrl([string]$url) {
    $separator = if ($url.Contains('?')) { '&' } else { '?' }
    return $url + $separator + "_yulin=" + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
}

function Start-LocalGame {
    if (-not (Test-Path $exe)) { throw "找不到 $GameExe。" }
    Log "啟動遊戲：$exe"
    Start-Process -FilePath $exe -WorkingDirectory $root
}

try {
    Log "更新器啟動；入口資料夾=$root；遊戲=$GameExe"
    if ([string]::IsNullOrWhiteSpace($ManifestUrl) -and (Test-Path $urlFile)) {
        $ManifestUrl = (Get-Content $urlFile -Raw).Trim()
    }
    if ([string]::IsNullOrWhiteSpace($ManifestUrl)) { $ManifestUrl = $defaultManifest }
    Log "Manifest=$ManifestUrl"

    $local = [pscustomobject]@{ version = "0.0.0"; build = [int64]0 }
    if (Test-Path $localVersionFile) {
        $local = Get-Content $localVersionFile -Raw | ConvertFrom-Json
    }
    $localBuild = Get-BuildNumber $local
    Log "本機版本=$($local.version), build=$localBuild"

    $remote = Invoke-RestMethod -Uri (Get-CacheBustedUrl $ManifestUrl) -TimeoutSec 12
    $remoteBuild = Get-BuildNumber $remote
    Log "遠端版本=$($remote.version), build=$remoteBuild"
    if ($remoteBuild -le $localBuild) {
        Log "本機已是最新版本，不下載。"
        Start-LocalGame
        exit 0
    }
    if ([string]::IsNullOrWhiteSpace($remote.package_url)) { throw "latest.json 缺少 package_url。" }

    $temp = Join-Path $env:TEMP ("yulin-update-" + [guid]::NewGuid())
    New-Item $temp -ItemType Directory -Force | Out-Null
    $zip = Join-Path $temp "update.zip"
    Log "開始下載更新包：$($remote.package_url)"
    Invoke-WebRequest -Uri (Get-CacheBustedUrl $remote.package_url) -OutFile $zip -TimeoutSec 90
    if (-not [string]::IsNullOrWhiteSpace([string]$remote.sha256)) {
        $actualHash = (Get-FileHash -Path $zip -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($actualHash -ne ([string]$remote.sha256).ToLowerInvariant()) { throw "更新包 SHA-256 驗證失敗。" }
    }
    $unpack = Join-Path $temp "unpacked"
    Expand-Archive -Path $zip -DestinationPath $unpack -Force
    $newExe = Get-ChildItem $unpack -Filter $GameExe -Recurse | Select-Object -First 1
    $newDll = Get-ChildItem $unpack -Filter "SDL2.dll" -Recurse | Select-Object -First 1
    if (-not $newExe -or -not $newDll) { throw "更新包缺少 $GameExe 或 SDL2.dll。" }
    Copy-Item $newExe.FullName $exe -Force
    Copy-Item $newDll.FullName (Join-Path $root "SDL2.dll") -Force
    $newRuntime = Get-ChildItem $unpack -Filter "libwinpthread-1.dll" -Recurse | Select-Object -First 1
    if ($newRuntime) { Copy-Item $newRuntime.FullName (Join-Path $root "libwinpthread-1.dll") -Force }
    $newVersion = Get-ChildItem $unpack -Filter "version.json" -Recurse | Select-Object -First 1
    if ($newVersion) { Copy-Item $newVersion.FullName $localVersionFile -Force }
    foreach ($file in @("launcher.ps1", "launcher.cmd", "README_WINDOWS.md", "update-url.txt")) {
        $source = Get-ChildItem $unpack -Filter $file -Recurse | Select-Object -First 1
        if ($source) { Copy-Item $source.FullName (Join-Path $root $file) -Force }
    }
    Log "更新成功：$($local.version) -> $($remote.version)；遊戲本體已替換。"
    Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
} catch {
    Log "更新失敗：$($_.Exception.Message)；改啟動本機版本。"
}
Start-LocalGame
