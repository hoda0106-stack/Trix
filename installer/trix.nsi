; ملفان: ويندوز 10 و11 (64 بت) بالمحرك الحديث، وويندوز 7 و8 و10 (32 بت) بالمحرك القديم
; makensis -DNEW=<app.7z للنسخة الحديثة> -DPLUG=<مجلد nsis7z.dll> -DOUT=<الناتج> trix.nsi
; makensis -DOLD=<مجلد نسخة ويندوز 7> -DOUT=<الناتج> trix.nsi
Unicode true
!ifdef NEW
SetCompressor zlib
!addplugindir /x86-unicode "${PLUG}"
!else
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!endif
!include MUI2.nsh
!include x64.nsh
!include WinVer.nsh
!include LogicLib.nsh
!define VER 2.1.2
!define REG "Software\Microsoft\Windows\CurrentVersion\Uninstall\Trix"
Name "تريكس"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Trix"
InstallDirRegKey HKCU "Software\Trix" "Dir"
RequestExecutionLevel user
ManifestSupportedOS all
ManifestDPIAware true
BrandingText "تريكس ${VER} — تطوير أحمد شاكر عياش"
VIProductVersion "2.1.2.0"
VIAddVersionKey /LANG=1025 "ProductName" "Trix"
VIAddVersionKey /LANG=1025 "FileDescription" "Trix Setup"
VIAddVersionKey /LANG=1025 "FileVersion" "${VER}"
VIAddVersionKey /LANG=1025 "LegalCopyright" "GPL-3.0"
!define MUI_ICON trix.ico
!define MUI_UNICON trix.ico
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\Trix.exe"
!define MUI_FINISHPAGE_RUN_TEXT "تشغيل تريكس الآن"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Arabic"

Function .onInit
  ${IfNot} ${AtLeastWin7}
    MessageBox MB_ICONSTOP|MB_RTLREADING|MB_RIGHT "تريكس يحتاج ويندوز 7 أو أحدث." /SD IDOK
    Abort
  ${EndIf}
!ifdef NEW
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP|MB_RTLREADING|MB_RIGHT "هذا الملف لويندوز 10 و11 بنظام 64 بت.$\r$\nحمّل ملف ويندوز 7 من صفحة تريكس، فهو المناسب لجهازك." /SD IDOK
    Abort
  ${EndIf}
!endif
FunctionEnd

; لا نحذف إلا مجلداً ثبّته تريكس
!macro WIPE
  ${If} ${FileExists} "$INSTDIR\trix-install"
    nsExec::Exec 'taskkill /F /T /IM Trix.exe'
    Pop $0
    Sleep 700
    RMDir /r "$INSTDIR\resources"
    RMDir /r "$INSTDIR\locales"
    Delete "$INSTDIR\*.dll"
    Delete "$INSTDIR\*.pak"
    Delete "$INSTDIR\*.bin"
    Delete "$INSTDIR\icudtl.dat"
    Delete "$INSTDIR\vk_swiftshader_icd.json"
    Delete "$INSTDIR\LICENSE*"
    Delete "$INSTDIR\Trix.exe"
    Delete "$INSTDIR\trix-install"
  ${EndIf}
!macroend

Section
  !insertmacro WIPE
  SetOutPath "$INSTDIR"
!ifdef NEW
  InitPluginsDir
  File "/oname=$PLUGINSDIR\app.7z" "${NEW}"
  Nsis7z::Extract "$PLUGINSDIR\app.7z"
  Delete "$PLUGINSDIR\app.7z"
  StrCpy $1 "new"
!else
  File /r "${OLD}/*"
  StrCpy $1 "old"
!endif
  ${IfNot} ${FileExists} "$INSTDIR\Trix.exe"
    MessageBox MB_ICONSTOP|MB_RTLREADING|MB_RIGHT "لم يكتمل التثبيت. تأكد من وجود مساحة كافية ثم أعد المحاولة." /SD IDOK
    Abort
  ${EndIf}
  FileOpen $0 "$INSTDIR\trix-install" w
  FileWrite $0 "$1 ${VER}"
  FileClose $0
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$DESKTOP\تريكس.lnk" "$INSTDIR\Trix.exe"
  CreateShortCut "$SMPROGRAMS\تريكس.lnk" "$INSTDIR\Trix.exe"
  WriteRegStr HKCU "Software\Trix" "Dir" "$INSTDIR"
  WriteRegStr HKCU "${REG}" "DisplayName" "تريكس"
  WriteRegStr HKCU "${REG}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${REG}" "Publisher" "أحمد شاكر عياش"
  WriteRegStr HKCU "${REG}" "DisplayIcon" "$INSTDIR\Trix.exe"
  WriteRegStr HKCU "${REG}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${REG}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${REG}" "NoModify" 1
  WriteRegDWORD HKCU "${REG}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  !insertmacro WIPE
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\تريكس.lnk"
  Delete "$SMPROGRAMS\تريكس.lnk"
  DeleteRegKey HKCU "${REG}"
  DeleteRegKey HKCU "Software\Trix"
SectionEnd
