param([string]$Address)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if (!$Address) {
    $Address = Get-NetIPConfiguration | Where-Object {
        $_.IPv4DefaultGateway -and $_.NetAdapter.HardwareInterface -and $_.NetAdapter.Status -eq 'Up'
    } | ForEach-Object { $_.IPv4Address.IPAddress } | Select-Object -First 1
}
if (!$Address) {throw 'Specify LAN IPv4, e.g. ./phone.ps1 192.168.1.100'}
./ai.ps1
./wifi.ps1 $Address
if ($LASTEXITCODE) {throw 'Check Docker Desktop'}
$python="$env:LOCALAPPDATA\PlantCareTools\venv\Scripts\python.exe"
$bridges = @(Get-CimInstance Win32_Process -Filter "Name='python.exe'" | Where-Object { $_.CommandLine -match '\bbridge\.py\b' })
$main = $bridges | Where-Object { $_.CommandLine -notmatch '--usb-only' }
$usb = $bridges | Where-Object { $_.CommandLine -match '--usb-only' }
if (!$main) {
    $mode=if ($usb) {'wifi'} else {'auto'}
    Start-Process -FilePath $python -ArgumentList 'bridge.py',$mode -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardError "$PSScriptRoot\.runtime\bridge-errors.log"
} elseif (!$usb -and ($main.CommandLine -match '\bbridge\.py\s+wifi\b')) {
    Start-Process -FilePath $python -ArgumentList 'bridge.py','auto','--usb-only' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardError "$PSScriptRoot\.runtime\usb-dht-errors.log"
}
Invoke-Item .runtime/phone.png
