#ifdef _WIN32
#define UNICODE
#define _UNICODE
#include <windows.h>

#include <string>

static std::wstring Quote(const std::wstring& value) {
    std::wstring result = L"\"";
    for (wchar_t ch : value) {
        if (ch == L'\"') result += L'\\';
        result += ch;
    }
    result += L"\"";
    return result;
}

static bool RunAndWait(const std::wstring& application,
                       const std::wstring& commandLine,
                       const std::wstring& workingDirectory,
                       DWORD& exitCode) {
    STARTUPINFOW startup{};
    startup.cb = sizeof(startup);
    PROCESS_INFORMATION process{};
    std::wstring mutableCommand = commandLine;
    SetLastError(ERROR_SUCCESS);
    if (!CreateProcessW(application.empty() ? nullptr : application.c_str(),
                        mutableCommand.data(), nullptr, nullptr, FALSE,
                        CREATE_NO_WINDOW, nullptr, workingDirectory.c_str(),
                        &startup, &process)) {
        return false;
    }
    WaitForSingleObject(process.hProcess, INFINITE);
    exitCode = 1;
    GetExitCodeProcess(process.hProcess, &exitCode);
    CloseHandle(process.hThread);
    CloseHandle(process.hProcess);
    return true;
}

static bool RunGameWithRetry(const std::wstring& game,
                             const std::wstring& workingDirectory,
                             DWORD& error) {
    for (int attempt = 0; attempt < 12; ++attempt) {
        DWORD exitCode = 1;
        if (RunAndWait(game, Quote(game), workingDirectory, exitCode) && exitCode == 0) return true;
        error = GetLastError();
        if (error != ERROR_SHARING_VIOLATION && error != ERROR_LOCK_VIOLATION && error != ERROR_ACCESS_DENIED) return false;
        Sleep(500);
    }
    return false;
}

int WINAPI WinMain(HINSTANCE, HINSTANCE, LPSTR, int) {
    // 建築方案 B 已成為 Windows 測試入口的預設場景；更新器與遊戲本體
    // 會繼承此環境變數，避免使用者雙擊 yulin_native.exe 時又回到舊
    // SDL2 建築材質路徑。離線 fallback 也維持同一個 PBR 設定。
    _wputenv_s(L"YULIN_PBR_BUILDING", L"1");
    wchar_t modulePath[MAX_PATH]{};
    const DWORD length = GetModuleFileNameW(nullptr, modulePath, MAX_PATH);
    if (length == 0 || length >= MAX_PATH) return 1;

    std::wstring root(modulePath, length);
    const std::size_t slash = root.find_last_of(L"\\/");
    root = slash == std::wstring::npos ? L"." : root.substr(0, slash);

    const std::wstring script = root + L"\\launcher.ps1";
    const std::wstring powershell = L"C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe";
    std::wstring command = Quote(powershell) + L" -NoLogo -NoProfile -NonInteractive "
                            L"-ExecutionPolicy Bypass -File " + Quote(script) +
                            L" -GameExe yulin_game.exe";
    MessageBoxW(nullptr,
                L"正在連線檢查御臨天下最新版本，請稍候。\n\n更新完成後會顯示實際同步的版本號。",
                L"御臨天下更新器",
                MB_OK | MB_ICONINFORMATION);
    DWORD exitCode = 1;
    if (RunAndWait(powershell, command, root, exitCode) && exitCode == 0) return 0;

    const std::wstring game = root + L"\\yulin_game.exe";
    DWORD error = ERROR_SUCCESS;
    if (RunGameWithRetry(game, root, error)) return 0;

    const std::wstring message = L"無法啟動御臨天下。\n\n請確認 yulin_game.exe、SDL2.dll 與 libwinpthread-1.dll 都在同一個資料夾。\n錯誤代碼: " + std::to_wstring(error);
    MessageBoxW(nullptr, message.c_str(), L"御臨天下啟動失敗", MB_OK | MB_ICONERROR);
    return static_cast<int>(error == 0 ? 1 : error);
}
#else
int main() { return 1; }
#endif
