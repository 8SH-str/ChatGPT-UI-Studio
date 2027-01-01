param([switch]$Test)
$ErrorActionPreference='Stop'
$framework=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$bin=Join-Path $PSScriptRoot 'bin'
$exe=Join-Path $bin 'Tide.exe'
New-Item -ItemType Directory -Force -Path $bin | Out-Null
$refs=@('WindowsBase','PresentationFramework','PresentationCore') | ForEach-Object { '/reference:'+(Join-Path $framework "WPF\$_.dll") }
$sources=@('Desktop.cs','Swim.cs','Art.cs','Theme.cs','Proof.cs') | ForEach-Object {Join-Path $PSScriptRoot $_}
& (Join-Path $framework 'csc.exe') /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ /reference:System.Xaml.dll /reference:System.Windows.Forms.dll /reference:System.Drawing.dll @refs "/out:$exe" @sources
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
if ($Test) {
    $process=Start-Process -WindowStyle Hidden -FilePath $exe -ArgumentList '--test',('"{0}"' -f $bin) -Wait -PassThru
    if ($process.ExitCode -ne 0) {throw 'Tests failed. See %LOCALAPPDATA%\UIStudio\Tide\error.txt'}
    Get-Content (Join-Path $bin 'checks.txt')
}
