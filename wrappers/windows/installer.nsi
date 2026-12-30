; B.A.B.Y BOQ for Windows — installer (per user, no administrator rights needed).
; Built with plain makensis from dist/win-unpacked (made by "electron-builder --win dir"), so it also builds on Linux
; without Wine. build.sh does all of it   ->  dist/BABY-BOQ-Setup.exe
; © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
Unicode true
!ifndef VERSION
  !define VERSION "1.0.0"
!endif
!define NAME "B.A.B.Y BOQ"
!define EXE "BABY-BOQ.exe"
; EXE, UNKEY and the folder never change: a new file goes over the old one
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\BABY-BOQ"
Name "${NAME}"
OutFile "dist\BABY-BOQ-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\BABY-BOQ"
InstallDirRegKey HKCU "${UNKEY}" "InstallLocation"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
ManifestDPIAware true
BrandingText "© 2026 Bawar Abbas — B.A.B.Y Engineering"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${NAME}"
VIAddVersionKey "FileDescription" "${NAME} Setup"
VIAddVersionKey "CompanyName" "Bawar Abbas — B.A.B.Y Engineering"
VIAddVersionKey "LegalCopyright" "© 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved."
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"

!include "MUI2.nsh"
!define MUI_ICON "build\icon.ico"
!define MUI_UNICON "build\icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Arabic"
!insertmacro MUI_LANGUAGE "Turkish"

; A running program is asked to close like a click on its X, so it can save or ask "Stay / Leave"; only one that hangs is ended.
; Windows does not let anybody write to the file of a program that runs: that is the test.
!macro CLOSE un
Function ${un}CloseIt
  StrCpy $1 0
  again:
  nsExec::Exec 'taskkill /IM "${EXE}"'
  Pop $0
  StrCpy $2 0
  loop:
    IfFileExists "$INSTDIR\${EXE}" 0 free
    ClearErrors
    FileOpen $0 "$INSTDIR\${EXE}" a
    IfErrors 0 closed
    Sleep 250
    IntOp $2 $2 + 1
    IntCmp $2 48 0 loop 0                                    ; twelve seconds
  IntCmp $1 2 0 ask 0
  nsExec::Exec 'taskkill /F /T /IM "${EXE}"'                 ; asked three times, still there: he was told
  Pop $0
  Sleep 2000
  Goto free
  ask:
  StrCpy $0 "$(OPEN)"
  IntCmp $1 0 +2
  StrCpy $0 "$(LAST)"
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$0" /SD IDRETRY IDRETRY more
  Abort
  more:
  IntOp $1 $1 + 1
  Goto again
  closed:
  FileClose $0
  free:
FunctionEnd
!macroend
!insertmacro CLOSE ""
!insertmacro CLOSE "un."
; Windows' setup programs know no Sorani: a Kurdish Windows gets the English text, so the Kurdish one stands under it (202B, 202C: from right to left, for each line)
LangString OPEN ${LANG_ENGLISH} "${NAME} is still open. Finish what you are typing, close it, then press Retry.$\r$\n$\r$\n${U+202B}${NAME} هێشتا کراوەیە.${U+202C}$\r$\n${U+202B}ئەوەی دەینووسیت تەواوی بکە،${U+202C}$\r$\n${U+202B}بەرنامەکە دابخە، پاشان Retry دابگرە.${U+202C}"
LangString OPEN ${LANG_ARABIC} "برنامج ${NAME} ما زال مفتوحاً. أكمل ما تكتبه وأغلقه، ثم اضغط إعادة المحاولة."
LangString OPEN ${LANG_TURKISH} "${NAME} hâlâ açık. Yazdığınızı bitirin, programı kapatın, sonra Yeniden Dene'ye basın."
LangString LAST ${LANG_ENGLISH} "${NAME} is still open. If you press Retry now, it will be closed and what is half typed is lost.$\r$\n$\r$\n${U+202B}${NAME} هێشتا کراوەیە.${U+202C}$\r$\n${U+202B}ئەگەر ئێستا Retry دابگریت،${U+202C}$\r$\n${U+202B}بەرنامەکە دادەخرێت${U+202C}$\r$\n${U+202B}و ئەوەی بە نیوەچڵی نووسراوە${U+202C}$\r$\n${U+202B}لەدەست دەچێت.${U+202C}"
LangString LAST ${LANG_ARABIC} "برنامج ${NAME} ما زال مفتوحاً. إذا ضغطت إعادة المحاولة الآن فسيُغلق البرنامج ويضيع ما لم تُكمل كتابته."
LangString LAST ${LANG_TURKISH} "${NAME} hâlâ açık. Şimdi Yeniden Dene'ye basarsanız program kapatılır ve yarım kalan yazınız kaybolur."

Section "Install"
  Call CloseIt
  SetOutPath "$INSTDIR"
  ; a clean folder each time: no files of an older version are left behind
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  File /r "dist\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Uninstall BABY-BOQ.exe"
  CreateShortcut "$DESKTOP\${NAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateShortcut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Bawar Abbas — B.A.B.Y Engineering"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall BABY-BOQ.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  Call un.CloseIt
  Delete "$DESKTOP\${NAME}.lnk"
  Delete "$SMPROGRAMS\${NAME}.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNKEY}"
  ; kept on purpose, also here: %APPDATA%\B.A.B.Y BOQ (sign-in, what was typed without internet, newer pages) and the copies in Documents
SectionEnd
