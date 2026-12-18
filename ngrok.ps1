param([switch]$Stop,[switch]$NoPreview)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$name='plantcare-remote'
$image='ngrok/ngrok@sha256:f4aecc0b87f9c830930268d0f607aa27866a7a486da99b35d7bf3ffd72c9636e'
$qr='.runtime\ngrok.png'
$policy='.runtime\ngrok-policy.json'
$config="$env:LOCALAPPDATA\ngrok\ngrok.yml"
function Get-RemoteId {
    $id=docker ps -aq --filter "name=^/$name$" --filter 'label=plantcare.remote=phone'
    if ($LASTEXITCODE) {throw 'Check Docker Desktop'}
    return $id
}
function Stop-PlantCareNgrok {
    $id=Get-RemoteId
    if ($id) {
        docker rm -f $id | Out-Null
        if ($LASTEXITCODE) {throw 'Cannot stop PlantCare tunnel'}
    }
    if (Test-Path $qr) {Remove-Item -LiteralPath $qr}
}
if ($Stop) { Stop-PlantCareNgrok; return }
$local=[uri](Get-Content .runtime/phone-url.txt -Raw)
if ($local.Port -ne 1885 -or !(Get-NetIPAddress -IPAddress $local.Host -ErrorAction SilentlyContinue)) {throw 'Start PlantCare.cmd first'}
$origin="http://$($local.Host):1885"
$key=(Get-Content .runtime/phone.key -Raw).Trim()
$null=Invoke-RestMethod "$origin/api/data" -Headers @{'X-PlantCare'=$key} -TimeoutSec 5
$ips=@((Resolve-DnsName connect.ngrok-agent.com -Type A -DnsOnly | Where-Object Type -eq A).IPAddress)
if (!$ips.Count) {throw 'Cannot resolve ngrok agent address'}
$vpn=Find-NetRoute -RemoteIPAddress $ips[0] | Where-Object IPAddress | Select-Object -First 1
if (!$vpn -or $vpn.InterfaceAlias -notin 'DurevVPN','AmneziaVPN') {throw 'Connect AmneziaVPN or DurevVPN first'}
foreach ($ip in $ips) {
    if ((Find-NetRoute -RemoteIPAddress $ip | Select-Object -First 1).InterfaceIndex -ne $vpn.InterfaceIndex) {throw 'Check VPN routing'}
}
$rules=(Get-Content $policy -Raw | ConvertFrom-Json).on_http_request
if ($rules[0].actions[0].type -ne 'oauth' -or $rules[0].actions[0].config.provider -ne 'google' -or
    $rules[1].actions[0].type -ne 'deny' -or $rules[1].expressions[0] -notmatch 'identity\.email in') {throw 'Check Google access policy'}
if (!(Test-Path $config)) {throw 'Missing ngrok configuration'}
$id=Get-RemoteId
if ($id -and (docker inspect -f '{{.State.Running}}' $id) -ne 'true') { Stop-PlantCareNgrok; $id=$null }
if (!$id) {
    $id=docker run -d --name $name --label plantcare.remote=phone --network plantcare_default --cap-drop ALL --security-opt no-new-privileges -v "${config}:/etc/plant.yml:ro" -v "${PSScriptRoot}\.runtime\ngrok-policy.json:/etc/policy.json:ro" $image http http://phone:80 --config /etc/plant.yml --traffic-policy-file /etc/policy.json --inspect=false --log=stdout --log-format=json
    if ($LASTEXITCODE) {throw 'Could not start PlantCare tunnel'}
}
try {
    $url=$null
    foreach ($attempt in 1..45) {
        if ((docker inspect -f '{{.State.Running}}' $id) -ne 'true') {throw 'Check ngrok configuration and account'}
        $lines=docker logs --tail 100 $id
        foreach ($line in $lines) {
            if ($line -notmatch 'started tunnel') {continue}
            $entry=$line | ConvertFrom-Json
            if ($entry.addr.Host -eq 'phone:80' -and $entry.url -match '^https://[a-z0-9-]+\.ngrok(-free)?\.(app|dev|com|io)$') {$url=$entry.url}
        }
        if ($url) {break}
        Start-Sleep 1
    }
    if (!$url) {throw 'No endpoint for PlantCare'}
    foreach ($path in '/','/api/data','/api/diary/history/24h') {
        $verified=$false
        foreach ($attempt in 1..3) {
            $redirect=& curl.exe -sS --max-time 12 -o NUL -H 'ngrok-skip-browser-warning: 1' -w '%{redirect_url}' "$url$path"
            if ($redirect -match '^https://(accounts\.google\.com|[a-z0-9.-]+\.ngrok(-free)?\.(app|dev|com|io))/') {$verified=$true;break}
            Start-Sleep 2
        }
        if (!$verified) {throw 'Could not verify login redirect'}
    }
    & "$env:LOCALAPPDATA\PlantCareTools\venv\Scripts\python.exe" -c "import qrcode,sys,pathlib; p=pathlib.Path('.runtime'); qrcode.make(sys.argv[1]+'/#'+(p/'phone.key').read_text().strip(),box_size=9).save(p/'ngrok.png')" $url
    if ($LASTEXITCODE) {throw 'Failed to create QR'}
    if (!$NoPreview) {Invoke-Item $qr}
    Write-Output $url
} catch {Stop-PlantCareNgrok; throw}
