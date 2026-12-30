; Stand-in for the running program in test/installer.sh: a window that does not want to close.
; It writes every wish to close into C:\stay\asked.txt and gives way after as many refusals as C:\stay\refuse.txt says.
Unicode true
Name "stay"
OutFile "${OUT}"
RequestExecutionLevel user
SilentInstall normal
Page directory "" shown
Function shown
  FileOpen $9 "C:\stay\up.txt" w
  FileClose $9
FunctionEnd
Function .onUserAbort
  FileOpen $9 "C:\stay\asked.txt" a
  FileSeek $9 0 END
  FileWrite $9 "x"
  FileClose $9
  FileOpen $9 "C:\stay\refuse.txt" r
  FileRead $9 $8
  FileClose $9
  IntOp $7 $7 + 1
  IntCmp $7 $8 0 0 +2
  Abort
FunctionEnd
Section
SectionEnd
