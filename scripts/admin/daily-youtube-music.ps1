# Execucao diaria (tarefa agendada "SmashCompendium - musicas do YouTube"):
# busca mais faixas, grava so as que batem em titulo e duracao (com backup) e desliga a tarefa ao terminar.
# Registro em scratch\youtube-diario.log
$ErrorActionPreference = "Continue"
$task = "SmashCompendium - musicas do YouTube"
Set-Location -LiteralPath (Split-Path (Split-Path $PSScriptRoot))
New-Item -ItemType Directory -Force scratch | Out-Null
$log = "scratch\youtube-diario.log"
function Write-Log($text) { Add-Content -LiteralPath $log -Value $text -Encoding utf8 }
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Write-Log "===== $(Get-Date -Format 'yyyy-MM-dd HH:mm') ====="

$out = & npx.cmd tsx --env-file=.env.local scripts/admin/match-youtube-music.ts --searches=90
$code = $LASTEXITCODE
Write-Log $out
if ($code -ne 0) { Write-Log "ERRO na busca (codigo $code): nada foi gravado. Tenta de novo amanha."; exit $code }

$out = & npx.cmd tsx --env-file=.env.local scripts/admin/apply-youtube-music.ts --apply
$code = $LASTEXITCODE
Write-Log $out
if ($code -ne 0) { Write-Log "ERRO ao gravar (codigo $code)."; exit $code }

$result = Get-Content -LiteralPath scratch\youtube-matches.json -Raw -Encoding UTF8 | ConvertFrom-Json
if ($result.pending -eq 0) {
    Disable-ScheduledTask -TaskName $task | Out-Null
    Write-Log "CONCLUIDO: todas as faixas ja foram pesquisadas. Tarefa diaria desligada."
}
