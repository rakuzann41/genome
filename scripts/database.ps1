param([ValidateSet('start', 'stop')][string]$Action = 'start')
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$dataPath = Join-Path $projectRoot '.local\postgres'
$binPath = if ($env:PG_BIN) { $env:PG_BIN } else { 'C:\Program Files\PostgreSQL\18\bin' }
$control = Join-Path $binPath 'pg_ctl.exe'
if (-not (Test-Path -LiteralPath $control)) { throw 'PostgreSQL not found. Set PG_BIN to its bin directory.' }
if ($Action -eq 'stop') {
    if (Test-Path -LiteralPath (Join-Path $dataPath 'postmaster.pid')) { & $control -D $dataPath -m fast -w stop }
    exit $LASTEXITCODE
}
# A database started by an earlier desktop session can be reachable even when
# pg_ctl cannot inspect that session's process. Check the actual endpoint first.
& (Join-Path $binPath 'pg_isready.exe') -h 127.0.0.1 -p 55432 -U genome -d postgres 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) {
    Write-Host 'Project PostgreSQL: postgresql://genome@127.0.0.1:55432/postgres'
    exit 0
}
if (-not (Test-Path -LiteralPath (Join-Path $dataPath 'PG_VERSION'))) {
    New-Item -ItemType Directory -Force -Path (Split-Path $dataPath -Parent) | Out-Null
    & (Join-Path $binPath 'initdb.exe') -D $dataPath -U genome --encoding=UTF8 --locale=C --auth-host=trust --auth-local=trust
    if ($LASTEXITCODE -ne 0) { throw 'initdb failed' }
}
& $control -D $dataPath status 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    & $control -D $dataPath -l (Join-Path $projectRoot '.local\postgres.log') -o '-h 127.0.0.1 -p 55432' -w start
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL startup failed' }
}
Write-Host 'Project PostgreSQL: postgresql://genome@127.0.0.1:55432/postgres'
