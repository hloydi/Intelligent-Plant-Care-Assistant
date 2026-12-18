$ErrorActionPreference='Stop'
$root='D:\PlantCareAI'
$env:OLLAMA_MODELS="$root\models"
$env:OLLAMA_HOST='127.0.0.1:11438'
$env:OLLAMA_NO_CLOUD='1'
$env:OLLAMA_NUM_PARALLEL='1'
$api="http://$env:OLLAMA_HOST/api/tags"
try { $tags=Invoke-RestMethod $api -TimeoutSec 2 } catch {
    Start-Process "$root\ollama.exe" -ArgumentList 'serve' -WindowStyle Hidden -WorkingDirectory $root -RedirectStandardError "$root\server.log"
    foreach ($attempt in 1..30) {
        Start-Sleep -Seconds 1
        try { $tags=Invoke-RestMethod $api -TimeoutSec 2; break } catch {}
    }
}
if (!$tags) {throw 'PlantCare Ollama server unavailable'}
if ($tags.models.name -notcontains 'qwen2.5vl:3b') {
    & "$root\ollama.exe" pull qwen2.5vl:3b
    if ($LASTEXITCODE) {throw 'Failed to download Qwen'}
}
