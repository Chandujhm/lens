$ErrorActionPreference = 'Stop'

$postgresBin = 'C:\Program Files\PostgreSQL\16\bin'
$pgCtl = Join-Path $postgresBin 'pg_ctl.exe'
$pgIsReady = Join-Path $postgresBin 'pg_isready.exe'
$dataDirectory = Join-Path $env:LOCALAPPDATA 'SiriGlasses\PostgreSQL\data'
$logFile = Join-Path $env:LOCALAPPDATA 'SiriGlasses\PostgreSQL\postgres.log'
$port = 5433

if (-not (Test-Path $pgCtl) -or -not (Test-Path $pgIsReady)) {
    throw 'PostgreSQL 16 pg_ctl.exe or pg_isready.exe was not found.'
}
if (-not (Test-Path (Join-Path $dataDirectory 'PG_VERSION'))) {
    throw 'The project-owned PostgreSQL cluster is not initialized. Run npm run db:setup first.'
}

& $pgCtl status -D $dataDirectory *> $null
if ($LASTEXITCODE -eq 0) {
    Write-Output 'PASS Project PostgreSQL instance is already running.'
    exit 0
}

& $pgIsReady -h 127.0.0.1 -p $port -q *> $null
if ($LASTEXITCODE -eq 0) {
    throw "Port $port is already serving another PostgreSQL instance; refusing to start a duplicate."
}

& $pgCtl start -D $dataDirectory -l $logFile -o "-h 127.0.0.1 -p $port" -w -t 60
if ($LASTEXITCODE -ne 0) {
    throw 'The project-owned PostgreSQL instance failed to start. See the local PostgreSQL log.'
}

& $pgIsReady -h 127.0.0.1 -p $port -q
if ($LASTEXITCODE -ne 0) {
    throw 'PostgreSQL did not become ready on 127.0.0.1:5433.'
}
Write-Output 'PASS Project PostgreSQL instance is ready on 127.0.0.1:5433.'
