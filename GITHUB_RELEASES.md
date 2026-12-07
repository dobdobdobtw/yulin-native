# GitHub Releases 自動發布

本專案的 `.github/workflows/windows-release.yml` 會在推送 `v*` tag 時執行：

1. 在 Windows 2022 runner 下載 SDL2 2.30.0 MinGW x64 開發套件。
2. 以 MinGW-w64 編譯 C++20 + SDL2 GUI EXE。
3. 將 `yulin_native.exe`、`SDL2.dll`、啟動器與說明文件打包成 `yulin-windows-x64-latest.zip`。
4. 計算 ZIP 的 SHA-256。
5. 建立 GitHub Release，並上傳 ZIP 與 `latest.json`。

## Windows 測試端設定

將 `update-url.txt` 設為：

```text
https://github.com/OWNER/REPOSITORY/releases/latest/download/latest.json
```

使用者必須雙擊 `launcher.cmd`，不能直接雙擊 `yulin_native.exe`，因為更新檢查是在 launcher 中執行。

## 發布新版本

```bash
git add .
git commit -m "Prepare next native game build"
git push origin main
git tag v0.1.0
git push origin v0.1.0
```

推送 tag 後，GitHub Actions 會自動建置並建立 Release。之後 Windows 使用者下次執行 `launcher.cmd`，會下載最新的 `latest.json`，發現 build 較新時自動更新 EXE 與 SDL2.dll。

## 必要 repository 設定

GitHub repository 的 Actions 必須允許 workflow 建立與上傳 Release：

- Settings → Actions → General → Workflow permissions
- 選擇 **Read and write permissions**
- 保持允許 GitHub Actions 建立與更新 releases

Workflow 使用 GitHub 內建的 `GITHUB_TOKEN`，不需要把私人 token 寫進原始碼。
