[CmdletBinding()]
param(
    [string]$ManifestUrl = $env:YULIN_UPDATE_MANIFEST,
    [string]$GameExe = "yulin_game.exe",
    [switch]$SkipUpdate
)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$exe = Join-Path $root $GameExe
$localVersionFile = Join-Path $root "version.json"
$urlFile = Join-Path $root "update-url.txt"
$logFile = Join-Path $root "update.log"
$defaultManifest = "https://github.com/dobdobdobtw/yulin-native-releases/releases/latest/download/latest.json"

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
    for ($attempt = 1; $attempt -le 12; $attempt++) {
        try {
            $stream = [System.IO.File]::Open($exe, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
            $stream.Dispose()
            Log "啟動遊戲：$exe（第 $attempt 次嘗試）"
            Start-Process -FilePath $exe -WorkingDirectory $root
            return
        } catch {
            Log "遊戲檔案暫時無法啟動（第 $attempt 次）：$($_.Exception.Message)"
            if ($attempt -eq 12) { throw }
            Start-Sleep -Milliseconds 500
        }
    }
}

function Show-UpdateFailureDialog([string]$reason) {
    Log "顯示更新失敗對話框：$reason"
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show(
            "更新遊戲失敗，現在使用原版本遊戲`r`n`r`n原因：$reason",
            "御臨天下",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Warning
        ) | Out-Null
    } catch {
        Log "無法顯示更新失敗對話框：$($_.Exception.Message)"
    }
}

function Show-UpdateSuccessDialog([string]$version) {
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show(
            "已同步御臨天下最新版本：v$version`r`n現在啟動的遊戲本體是 yulin_game.exe。",
            "御臨天下更新完成",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Information
        ) | Out-Null
    } catch {
        Log "無法顯示更新成功對話框：$($_.Exception.Message)"
    }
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
    $versionChanged = ([string]$remote.version -ne [string]$local.version)
    # yulin_native.exe 是「永遠先抓最新版本」的入口；即使本機 version.json 過時或損壞，
    # 也不能讓使用者繼續不知情地啟動舊遊戲。離線時才進入 catch 啟動本機版本。
    $needsUpdate = -not $SkipUpdate
    if (-not $needsUpdate) {
        Log "本機已是最新版本，不下載。"
        Start-LocalGame
        exit 0
    }
    if ([string]::IsNullOrWhiteSpace($remote.package_url)) { throw "latest.json 缺少 package_url。" }

    $temp = Join-Path $env:TEMP ("yulin-update-" + [guid]::NewGuid())
    New-Item $temp -ItemType Directory -Force | Out-Null
    $zip = Join-Path $temp "update.zip"
    Log "開始下載更新包：$($remote.package_url)"
    Invoke-WebRequest -UseBasicParsing -Uri (Get-CacheBustedUrl $remote.package_url) -OutFile $zip -TimeoutSec 90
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
    $newAssets = Join-Path $unpack "assets"
    if (Test-Path $newAssets) {
        $localAssets = Join-Path $root "assets"
        New-Item -ItemType Directory -Path $localAssets -Force | Out-Null
        Copy-Item (Join-Path $newAssets "*") $localAssets -Recurse -Force
        Log "遊戲 assets 已同步：$localAssets"
    }
    $newVersion = Get-ChildItem $unpack -Filter "version.json" -Recurse | Select-Object -First 1
    if ($newVersion) { Copy-Item $newVersion.FullName $localVersionFile -Force }
    foreach ($file in @("launcher.ps1", "launcher.cmd", "README_WINDOWS.md", "update-url.txt")) {
        $source = Get-ChildItem $unpack -Filter $file -Recurse | Select-Object -First 1
        if ($source) { Copy-Item $source.FullName (Join-Path $root $file) -Force }
    }
    $remote | ConvertTo-Json | Set-Content (Join-Path $root "last-update.json") -Encoding UTF8
    Log "更新成功：$($local.version) -> $($remote.version)；遊戲本體與 assets 已替換。"
    Show-UpdateSuccessDialog ([string]$remote.version)
    Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
} catch {
    $failureReason = $_.Exception.Message
    Log "更新失敗：$failureReason；改啟動本機版本。"
    Show-UpdateFailureDialog $failureReason
}
try {
    Start-LocalGame
} catch {
    $launchFailure = $_.Exception.Message
    Log "原版本遊戲啟動失敗：$launchFailure"
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show(
            "原版本遊戲也無法啟動。`r`n`r`n$launchFailure",
            "御臨天下",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Error
        ) | Out-Null
    } catch {}
}
