# 御臨天下：C++ SDL2 原生引擎垂直切片

這是從「製作皇帝遊戲」任務的玩法原型重新整理出的 **C++20 + SDL2 原生視窗版本**。

## 目前畫面

- SDL2 原生遊戲視窗
- 2D 俯視皇城地圖與格網
- 建築、城牆、宮殿、市集的資料化碰撞
- 立體底座、屋頂高光與陰影的基礎偽 3D 建築效果
- 皇帝金色菱形角色
- 禁軍、官員、百姓、流寇彩色角色與血條
- 國勢與提示資訊透過視窗標題與介面色塊顯示
- SDL2 即時事件迴圈與 VSYNC 渲染

## 編譯與開啟遊戲

Ubuntu/Debian 需要 SDL2 開發套件：

```bash
sudo apt-get install libsdl2-dev
```

建置並啟動：

```bash
make
./yulin_native
```

也可以：

```bash
make run
```

## Windows 編譯與自動更新

Windows 的 MinGW / MSVC 編譯、SDL2 DLL 打包、ZIP 發布與啟動更新器請參考 [README_WINDOWS.md](README_WINDOWS.md)。主要腳本如下：

```powershell
$env:SDL2_ROOT = "C:\libs\SDL2-2.30.0"
.\build_msvc.ps1 -SDL2Root $env:SDL2_ROOT -Clean
.\package_windows.ps1 -Toolchain MSVC -SDL2Root $env:SDL2_ROOT -Version "0.1.0"
```

發布後，使用者雙擊包內的「啟動遊戲.cmd」。設定 `YULIN_UPDATE_MANIFEST` 後，啟動器會在每次開啟前比較遠端 `latest.json`，有新版本就先更新，更新失敗則啟動本機版本。

## 操作

- `W A S D` 或方向鍵：移動皇帝
- `T`：與附近 NPC 對話
- `O`：對附近 NPC 下旨
- `R`：命令禁軍剿匪
- `E`：處理附近 NPC 的請求
- `Q` 或 `Esc`：離開遊戲

## 引擎分層

目前仍是單檔垂直切片，但核心已經使用原生遊戲迴圈。下一階段會拆成：

```text
Engine/Core       SDL 時間、輸入、視窗生命週期
Engine/Renderer   SDL2 2D / OpenGL 或 Vulkan 後端
Game/World        城池、建築、碰撞盒
Game/Simulation   NPC、AI、戰鬥、國勢
Game/UI            HUD、對話、命令面板
```

之後可以把現有 SDL2 渲染後端替換成 OpenGL/Vulkan，並加入真正的 3D 網格、第一人稱相機、模型、骨骼動畫、音效與 LOD。
