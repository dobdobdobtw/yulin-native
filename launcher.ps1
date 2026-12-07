[CmdletBinding()]
param(
    [string]$ManifestUrl = $env:YULIN_UPDATE_MANIFEST,
    [string]$GameExe = "yulin_game.exe"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$exe = Join-Path $root $GameExe
$localVersionFile = Join-Path $root "version.json"
$urlFile = Join-Path $root "update-url.txt"
if ([string]::IsNullOrWhiteSpace($ManifestUrl) -and (Test-Path $urlFile)) {
    $ManifestUrl = (Get-Content $urlFile -Raw).Trim()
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
    Start-Process -FilePath $exe -WorkingDirectory $root
}

try {
    if ([string]::IsNullOrWhiteSpace($ManifestUrl) -or -not (Test-Path $localVersionFile)) {
        Start-LocalGame
        exit 0
    }
    $local = Get-Content $localVersionFile -Raw | ConvertFrom-Json
    $remote = Invoke-RestMethod -Uri (Get-CacheBustedUrl $ManifestUrl) -TimeoutSec 8
    if ((Get-BuildNumber $remote) -le (Get-BuildNumber $local)) {
        Start-LocalGame
        exit 0
    }
    if ([string]::IsNullOrWhiteSpace($remote.package_url)) { throw "latest.json 缺少 package_url。" }

    $temp = Join-Path $env:TEMP ("yulin-update-" + [guid]::NewGuid())
    New-Item $temp -ItemType Directory -Force | Out-Null
    $zip = Join-Path $temp "update.zip"
    Invoke-WebRequest -Uri (Get-CacheBustedUrl $remote.package_url) -OutFile $zip -TimeoutSec 60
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
    if (Test-Path (Join-Path $newExe.DirectoryName "version.json")) {
        Copy-Item (Join-Path $newExe.DirectoryName "version.json") $localVersionFile -Force
    }
    Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
} catch {
    Write-Warning ("更新失敗，將啟動目前本機版本：" + $_.Exception.Message)
}
Start-LocalGame
