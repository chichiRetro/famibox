# Famibox の枠なしEXEを作ります。ビルド.bat から実行されます。
# 出来上がった Famibox.exe と WebView2 のDLLは、1つ上のフォルダ(Famibox)に置かれます。
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here
$out = Join-Path (Split-Path -Parent $here) 'dist\Famibox'
if (-not (Test-Path "$out\Famibox.html")) { throw 'まず python src/build.py を実行してください' }
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw 'csc.exe (.NET Framework 4) が見つかりません' }
$name = 'Microsoft.Web.WebView2.Core.dll'
$core = Get-ChildItem $here -Filter $name -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $core) {
  $roots = @("$env:USERPROFILE\.nuget\packages\microsoft.web.webview2", "$env:USERPROFILE\Documents\Codex")
  $core = Get-ChildItem $roots -Recurse -Filter $name -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match '\\lib\\net4' } | Sort-Object FullName -Descending | Select-Object -First 1
}
if (-not $core) { throw "$name が見つかりません。WebView2 SDK の Core / WinForms / WebView2Loader の3つのDLLをこのフォルダに置いて、もう一度実行してください。" }
$lib = $core.DirectoryName
$win = Join-Path $lib 'Microsoft.Web.WebView2.WinForms.dll'
$loader = Join-Path $lib 'WebView2Loader.dll'
if (-not (Test-Path $loader)) {
  $pkg = $lib; while ($pkg -and -not (Test-Path (Join-Path $pkg 'runtimes'))) { $pkg = Split-Path -Parent $pkg }
  if ($pkg) { $loader = Join-Path $pkg 'runtimes\win-x64\native\WebView2Loader.dll' }
}
if (-not (Test-Path $loader)) { throw 'WebView2Loader.dll (x64) が見つかりません。' }
"WebView2 SDK: $lib"
if (-not (Test-Path Famibox.ico)) { & $csc /nologo /target:exe /r:System.Drawing.dll /out:mark3.exe mark3.cs; if ($LASTEXITCODE) { throw 'アイコンの作成に失敗しました' }; & .\mark3.exe Famibox.ico }
if (Test-Path "$out\Famibox.exe") { Copy-Item "$out\Famibox.exe" "$here\old-launcher.exe" -Force }
& $csc /nologo /target:winexe /platform:x64 /optimize+ /r:System.Windows.Forms.dll /r:System.Drawing.dll "/r:$($core.FullName)" "/r:$win" /win32icon:Famibox.ico "/out:$out\Famibox.exe" Famibox.cs
if ($LASTEXITCODE) { throw 'Famibox.exe のビルドに失敗しました' }
Copy-Item $core.FullName, $win, $loader -Destination $out -Force
"完了: $out\Famibox.exe （前の起動用EXEは build フォルダに old-launcher.exe として残しました）"
