/* Launch the bundled Qt application without a console. */
#define UNICODE
#define _UNICODE
#include <windows.h>
#include <wchar.h>
#include <strsafe.h>
int WINAPI wWinMain(HINSTANCE a,HINSTANCE b,PWSTR args,int show) {
    wchar_t base[32768], exe[32768], script[32768], command[32768];
    const DWORD capacity = sizeof(base)/sizeof(*base);
    DWORD n=GetModuleFileNameW(NULL,base,capacity);
    if (!n || n>=capacity) return 1;
    wchar_t *slash=wcsrchr(base,L'\\');
    if (!slash) return 1;
    *slash=0;
    if (FAILED(StringCchPrintfW(exe,32768,L"%ls\\runtime\\pythonw.exe",base))
        || FAILED(StringCchPrintfW(script,32768,L"%ls\\main.py",base))
        || FAILED(StringCchPrintfW(command,32768,L"\"%ls\" \"%ls\" %ls",exe,script,args))) return 1;
    STARTUPINFOW si={0}; si.cb=sizeof(si); PROCESS_INFORMATION pi={0};
    if (!CreateProcessW(exe,command,NULL,NULL,FALSE,0,NULL,base,&si,&pi)) {
        MessageBoxW(NULL,L"Не удалось запустить «Рабочий штаб». Извлеките весь архив в одну папку.",L"Рабочий штаб",MB_OK|MB_ICONERROR);
        return 2;
    }
    CloseHandle(pi.hThread); CloseHandle(pi.hProcess); return 0;
}
