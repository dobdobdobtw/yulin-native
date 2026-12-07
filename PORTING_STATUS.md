# 製作皇帝遊戲 → C++20 + SDL2 原生移植進度

本專案不直接把 TypeScript／Three.js 原始碼混入 C++，而是把原遊戲的玩法、資料模型、事件與互動做成 SDL2 原生等價模組。

## 已接入

- `emperor.ts`：皇帝第一人稱視角、龍袍／雙袖／手部、天子劍拔收與揮劍，已由 `main.cpp` 的原生 ray-casting 視覺實作。
- `game.ts`：第一人稱 WASD、滑鼠視角、跳躍、NPC 互動與事件快捷鍵，已接入原生主迴圈。
- `native_gameplay.hpp/.cpp`：第一批完整朝局規則模組。
  - 人口、國庫、民心、軍勢、文治、朝廷、稅率
  - 春夏秋冬季節與歲入結算
  - 太和殿、城門、東市、民坊、禁軍營、翰林院、常平倉、京城城牆八類建築
  - 建築升級與資源成本
  - 開倉賑濟、整軍備戰、興學育才、減免田賦政策
  - 黃河春汛、北境烽煙、翰林請命事件與二選一結果
  - 盛世、中興、守成、民亂、皇城陷落等結局狀態
- `native_city.hpp/.cpp`：保留城市資料與互動 API；目前第一人稱場景切換為無牆開放地表，牆面 ray-casting 與行走阻擋已停用。
- `native_crowd.hpp/.cpp`：已成為主程式唯一 NPC 資料來源，預設生成 300 名 NPC；每名 NPC 擁有獨立 seed、目標、能量、心情與 think clock，逐名執行自主 utility 決策、移動與回應皇帝。
- `native_ground.hpp/.cpp`：載入 `assets/ground_realistic.bmp`，以第一人稱 yaw、相機位置與 horizon 做重複平鋪透視取樣，移除舊綠色透視格線。
- `native_model.hpp/.cpp`：載入 NPC 低面數 OBJ 三角形網格，以第一人稱透視投影渲染；AI 狀態會驅動待機、思考抬臂、巡邏重心與休息呼吸變形。完整 rigged／animated GLB 亦已產生並放入發布包，後續可接入骨骼播放。
- `native_dialogue.hpp/.cpp`：載入中文思考泡泡材質，不再顯示內部 AI 編碼或固定省略號。
- `native_emperor.*`、`native_camera.*`、`native_renderer.*`、`native_ui.*`、`native_services.*`：已建立可編譯模組邊界，將逐步把目前 `main.cpp` 內的對應程式碼搬入。
- `native_sky.*`：已接入主渲染迴圈，提供天空漸層、日夜光源、星點與雲層；第一人稱滑鼠上下左右視角已啟動即捕捉。

## 進行中／下一批

- `crowd.ts`：拆成 C++ NPC 資料、職業活動、禁軍編隊、百姓日常、官員自主行動、流寇／叛亂與戰鬥模組。
- `camera.ts`：把第一人稱相機數值、視野距離、俯仰限制與碰撞邏輯獨立成 `native_camera.*`。
- `map.ts`／`renderer.ts`：城市資料仍保留供玩法使用；第一人稱渲染目前採無牆開放地表模式，後續可再逐步恢復可選建築。
- `ui.ts`：以 SDL2 原生 HUD、暫停、奏摺、政策、建築、交談與結局面板取代瀏覽器 DOM UI。
- `main.ts` 與音訊模組：加入原生存檔、音效、音量設定、標題狀態與啟動流程。

## 驗證原則

每一批模組都必須：

1. 通過 C++20 編譯與 smoke test。
2. 保留目前 Windows x64 可直接測試包。
3. 通過 GitHub Actions 自動編譯與 Release。
4. 不破壞第一人稱視角與原生 WASD 輸入。
