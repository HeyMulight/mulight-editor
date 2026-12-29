# Build from a clean checkout in Windows PowerShell or PowerShell 7.
[CmdletBinding()]
param([string]$SdkPackage, [string]$OutDir)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
if (-not $OutDir) { $OutDir = Join-Path $repo 'downloads' }
$version = '1.0.3537.50'
$expected = '5ea526bbd728adda0da4d31219267e96460494a427e4894c4e09d9f320f4b9aa'
$build = Join-Path ([IO.Path]::GetTempPath()) ('Mulight-' + [guid]::NewGuid().ToString('N'))
$stage = Join-Path $build 'package'
[void][IO.Directory]::CreateDirectory($stage)
[void][IO.Directory]::CreateDirectory($OutDir)
if (-not $SdkPackage) {
    $SdkPackage = Join-Path $build 'WebView2.nupkg'
    Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $SdkPackage
}
if ((Get-FileHash -LiteralPath $SdkPackage -Algorithm SHA256).Hash -ne $expected) { throw 'Unexpected WebView2 SDK SHA256' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$sdk = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $SdkPackage).Path)
try {
    foreach ($name in @('lib/net462/Microsoft.Web.WebView2.Core.dll','lib/net462/Microsoft.Web.WebView2.WinForms.dll','runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt','NOTICE.txt')) {
        $entry = $sdk.GetEntry($name)
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,(Join-Path $stage $entry.Name))
    }
} finally { $sdk.Dispose() }
Copy-Item -LiteralPath (Join-Path $repo 'studio.html') -Destination $stage
Copy-Item -LiteralPath (Join-Path $repo 'site.webmanifest') -Destination $stage
Copy-Item -LiteralPath (Join-Path $repo 'favicon.ico') -Destination $stage
[void][IO.Directory]::CreateDirectory((Join-Path $stage 'branding'))
foreach ($name in @('icon-180.png','icon-192.png','icon-512.png')) {
    Copy-Item -LiteralPath (Join-Path $repo ('branding/'+$name)) -Destination (Join-Path $stage 'branding')
}
Copy-Item -LiteralPath (Join-Path $PSScriptRoot '使用说明.txt') -Destination $stage
$csc = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /codepage:65001 /platform:x64 /target:winexe /optimize+ "/out:$stage\Mulight.exe" "/win32icon:$PSScriptRoot\mulight.ico" "/r:$stage\Microsoft.Web.WebView2.Core.dll" "/r:$stage\Microsoft.Web.WebView2.WinForms.dll" /r:System.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll "$PSScriptRoot\Mulight.cs"
if ($LASTEXITCODE -ne 0) { throw 'Compilation failed' }
$zip = Join-Path $OutDir 'Mulight-6.1-Windows-x64.zip'
$package = Join-Path $build 'desktop.zip'
[IO.Compression.ZipFile]::CreateFromDirectory($stage,$package)
Copy-Item -LiteralPath $package -Destination $zip
$checksum = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText((Join-Path $OutDir 'SHA256SUMS.txt'),($checksum+'  '+[IO.Path]::GetFileName($zip)+[Environment]::NewLine),[Text.Encoding]::ASCII)
Write-Output $checksum
