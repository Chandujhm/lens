$ErrorActionPreference = 'Stop'

$pgCtl = 'C:\Program Files\PostgreSQL\16\bin\pg_ctl.exe'
$dataDirectory = Join-Path $env:LOCALAPPDATA 'SiriGlasses\PostgreSQL\data'

if (-not (Test-Path $pgCtl) -or -not (Test-Path (Join-Path $dataDirectory 'PG_VERSION'))) {
    Write-Output 'PASS Project PostgreSQL instance is not configured; nothing to stop.'
    exit 0
}

& $pgCtl status -D $dataDirectory *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Output 'PASS Project PostgreSQL instance is already stopped.'
    exit 0
}

& $pgCtl stop -D $dataDirectory -m fast -w -t 60
if ($LASTEXITCODE -ne 0) {
    throw 'Could not stop the project-owned PostgreSQL instance.'
}
Write-Output 'PASS Project-owned PostgreSQL instance stopped.'
