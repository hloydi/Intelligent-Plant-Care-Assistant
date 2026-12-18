param([Parameter(Mandatory=$true)][ipaddress]$Address)
Set-Location $PSScriptRoot
$env:PLANT_IP=$Address.IPAddressToString
if (!(Get-NetIPAddress -IPAddress $env:PLANT_IP -AddressFamily IPv4 -ErrorAction SilentlyContinue) -or $env:PLANT_IP -notmatch '^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)'){throw "Choose this computer's private IPv4 address"}
& "$env:LOCALAPPDATA\PlantCareTools\venv\Scripts\python.exe" phone_setup.py $env:PLANT_IP
if ($LASTEXITCODE) {throw 'Phone setup failed'}
docker compose -f compose.yaml -f wifi.yaml up -d
if ($LASTEXITCODE) {throw 'Docker startup failed'}
docker compose -f compose.yaml -f wifi.yaml exec -T phone nginx -s reload
