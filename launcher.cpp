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

int WINAPI WinMain(HINSTANCE, HINSTANCE, LPSTR, int) {
    wchar_t modulePath[MAX_PATH]{};
    const DWORD length = GetModuleFileNameW(nullptr, modulePath, MAX_PATH);
    if (length == 0 || length >= MAX_PATH) return 1;

    std::wstring root(modulePath, length);
    const std::size_t slash = root.find_last_of(L"\\/");
    root = slash == std::wstring::npos ? L"." : root.substr(0, slash);

    const std::wstring script = root + L"\\launcher.ps1";
    std::wstring command = L"powershell.exe -NoLogo -NoProfile -NonInteractive "
                            L"-ExecutionPolicy Bypass -File " + Quote(script) +
                            L" -GameExe yulin_game.exe";

    STARTUPINFOW startup{};
    startup.cb = sizeof(startup);
    PROCESS_INFORMATION process{};
    std::wstring mutableCommand = command;
    if (!CreateProcessW(nullptr, mutableCommand.data(), nullptr, nullptr, FALSE,
                        CREATE_NO_WINDOW, nullptr, root.c_str(), &startup, &process)) {
        return static_cast<int>(GetLastError());
    }

    WaitForSingleObject(process.hProcess, INFINITE);
    DWORD exitCode = 1;
    GetExitCodeProcess(process.hProcess, &exitCode);
    CloseHandle(process.hThread);
    CloseHandle(process.hProcess);
    return static_cast<int>(exitCode);
}
#else
int main() { return 1; }
#endif
