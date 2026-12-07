# JavaScript／TypeScript 依賴盤點

## 目前已放入 `source_reference/` 的檔案

目前能直接讀取的參考檔共 8 個：

| 參考檔 | 對應 C++ 模組 | 狀態 |
|---|---|---|
| `emperor.ts` | `native_emperor.*` | 第一人稱身體、龍袍、雙袖、天子劍已在原生主程式有初版；正在拆模組 |
| `game.ts` | `native_game.*` | 主迴圈與玩法入口已在 `main.cpp`；正在拆出狀態與事件 |
| `crowd.ts` | `native_crowd.*` | 目前只有簡化 NPC；完整依賴缺失，正在分階段重建 |
| `camera.ts` | `native_camera.*` | 第一人稱相機數值已移植至現有 ray-casting，相機模組正在拆出 |
| `renderer.ts` | `native_renderer.*` | SDL2 軟體 ray-casting 已存在；Three.js 後製效果尚未轉換 |
| `ui.ts` | `native_ui.*` | 目前只有 SDL2 HUD；完整面板與交談畫面正在建立 |
| `main.ts` | `native_app.*` | Windows 原生啟動／遊戲迴圈已存在，音訊與存檔仍待補齊 |
| `map.ts` | `native_city.*` | 地圖常數已轉入城市模組 |

## 由參考檔引用但目前缺失的遊戲模組

這些檔案在原始參考檔中被 import，但目前沒有隨 `source_reference/` 一起提供：

- `types.ts`：`GameState`、`BuildingId`、`Effects`、`EndingId` 等資料型別。
- `rules.ts`：`createGame`、`parseGame`、`build`、`applyPolicy`、`chooseOption`、`advanceSeason`、`setTax`。
- `data.ts`：`BUILDINGS`、`EVENTS`、`POLICIES`、`SEASONS`、`ENDINGS`、`MAX_TURNS`。
- `city.ts`：宮城、宮殿、城牆、外城建築與場景同步。
- `wallWalk.ts`：碰撞、城牆／樓梯導航、可行走地面與世界邊界。
- `npcAi.ts`：NPC mind、目標選擇、請求、記憶、官員自主行動與對話。
- `guardUnits.ts`：禁軍裝備、武器、視野、編隊與遠近戰姿勢。
- `professions.ts`：百姓職業、工作道具與工作動畫。
- `outerDistrict.ts`：外城建築、民房、商店、街道與室內活動。
- `gateState.ts`：南門、外城門、城門血量、門閘與攻城狀態。
- `outerGateState.ts`：四座外城門的狀態與砲擊防禦。
- `nomads.ts`：遊牧騎兵、戰馬、弓騎兵波次與觸發機率。
- `death.ts`：死亡姿勢、死亡血條與死亡事件。
- `dayNight.ts`：日夜循環與時間顯示。
- `models.ts`：皇帝與 NPC GLB 模型 URL／資產定義。
- `game/combatAudio.ts`：戰鬥音效與空間音訊。
- `game/titleAudio.ts`：標題音樂曲目。

## 由參考檔引用但目前缺失的 engine 模組

- `engine/assets.ts`：GLB、材質與資產載入。
- `engine/audio.ts`：音效播放與音量管理。
- `engine/loop.ts`：固定步進／渲染迴圈。
- `engine/save.ts`：存檔、設定與 `SaveData`。
- `engine/voice.ts`：NPC 語音與空間化聲音。
- `engine/npcAiScheduler.ts`：NPC AI 排程。
- `engine/performanceProfiler.ts`：效能分析。
- `engine/simulationWorkerPool.ts`：模擬工作執行緒。
- `engine/spatialGrid.ts`：NPC 空間索引。
- `styles/main.css`：原 Web UI 的版面與視覺樣式。

## C++ 轉換原則

目前缺少的 TypeScript 原始檔不能被假裝成「已完整轉換」。C++ 端會以相同的資料模型、規則、狀態轉移與玩家可見行為重建；Three.js 專屬內容則改用 SDL2 原生渲染、固定池、空間網格與 C++ 資料結構實現。

目前第一批已落地的是 `native_gameplay.*`，它對應 `types.ts`、`data.ts` 與 `rules.ts` 的核心朝局部分。接下來的轉換順序是 `native_city` → `native_crowd` → `native_emperor`／`native_camera` → `native_ui`／`native_renderer` → `native_audio`／`native_save`。
