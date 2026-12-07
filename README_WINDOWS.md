御臨天下 C++ SDL2 Windows 原生測試版
====================================

這是「製作皇帝遊戲」核心操作的 C++20 + SDL2 原生移植測試包。它不是只用按鍵移動方塊的示範：遊戲主迴圈使用持續鍵盤狀態、相對滑鼠視角、皇帝巡城、NPC 對話、禁軍／流寇事件、拔劍與揮劍等原生遊戲流程。

一、直接測試
------------

1. 解壓縮整個 yulin-windows-x64 資料夾。
2. 直接雙擊 yulin_native.exe；它每次都會先從 GitHub 公開 mirror 下載並同步最新的 yulin_game.exe、assets 與 DLL，再啟動遊戲。只有網路或下載失敗時才會暫時啟動本機版本。
3. 遊戲視窗取得焦點後，滑鼠會被捕捉作為第一人稱轉頭輸入。
4. 若要暫時放開滑鼠，按 Esc；再次按 Esc 或點擊遊戲視窗可重新捕捉。

二、遊戲操作
------------

W / A / S / D 或方向鍵：皇帝持續行走
Shift：疾走
滑鼠左右移動：第一人稱轉頭
空白鍵：跳躍
1：拔出／收回天子劍
滑鼠左鍵：揮劍；未拔劍時會提示先按 1
E：與附近 NPC 交談
O：頒布巡城命令
R：處置附近流寇事件
5：興建／升級東市（朝局建築系統）
6：頒布開倉賑濟（政策系統）
7：推進一季並結算歲入
8 / 9：選擇目前急報事件的第一／第二方案
Esc：暫停／恢復滑鼠視角捕捉
Q：離開遊戲

三、編譯環境
------------

選擇其中一種工具鏈：

1. MinGW-w64 + CMake + PowerShell
2. Visual Studio 2022 Desktop development with C++ + CMake

另外下載 SDL2 development libraries，並將 SDL2_ROOT 設定為 SDL2 開發套件根目錄。例如：

  $env:SDL2_ROOT = "C:\libs\SDL2-2.30.0"

該目錄應包含 include\SDL2\SDL.h，以及 lib\x64\SDL2.lib 或 libSDL2.dll.a。

四、編譯與打包
--------------

MinGW PowerShell：

  .\build_mingw.ps1 -SDL2Root $env:SDL2_ROOT -Clean

MSVC PowerShell：

  .\build_msvc.ps1 -SDL2Root $env:SDL2_ROOT -Clean

建立 MinGW 可攜式包：

  .\package_windows.ps1 -Toolchain MinGW -SDL2Root $env:SDL2_ROOT -Version "0.1.0"

建立 MSVC 可攜式包：

  .\package_windows.ps1 -Toolchain MSVC -SDL2Root $env:SDL2_ROOT -Version "0.1.0"

產物會放在 dist\yulin-windows，並另外產生 dist\yulin-windows-版本.zip。資料夾內含 yulin_native.exe（自動更新入口）、yulin_game.exe（遊戲本體）、SDL2.dll、libwinpthread-1.dll、version.json、launcher.ps1 與「啟動遊戲.cmd」。

五、自動更新
------------

直接雙擊 yulin_native.exe 就會強制同步最新版本；「啟動遊戲.cmd」只是另一個相同入口。若要覆寫遠端版本檔，可在 Windows 環境設定：

  $env:YULIN_UPDATE_MANIFEST = "https://你的網域/latest.json"
  .\啟動遊戲.cmd

latest.json 格式：

  { "version": "0.1.1", "package_url": "https://你的網域/yulin-windows-0.1.1.zip" }

啟動器會比較本機 version.json 與 latest.json；遠端版本較新時，下載 ZIP、解壓到暫存目錄、驗證 yulin_game.exe 與 SDL2.dll 後替換遊戲本體，再啟動最新版本。無網路或更新失敗時會安全地啟動目前本機版本。

注意：自動更新需要你把 ZIP 與 latest.json 放到自己的 HTTPS 伺服器、GitHub Release 或其他檔案主機；腳本不會自行產生公開下載網址，也不會假造發布服務。
