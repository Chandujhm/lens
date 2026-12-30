$ErrorActionPreference = 'Stop'

$postgresBin = 'C:\Program Files\PostgreSQL\16\bin'
$initDb = Join-Path $postgresBin 'initdb.exe'
$psql = Join-Path $postgresBin 'psql.exe'
$createdb = Join-Path $postgresBin 'createdb.exe'
$projectDirectory = Split-Path -Parent $PSScriptRoot
$environmentFile = Join-Path $projectDirectory '.env'
$environmentBackup = Join-Path $projectDirectory '.env.postgres-backup'
$localRoot = Join-Path $env:LOCALAPPDATA 'SiriGlasses\PostgreSQL'
$dataDirectory = Join-Path $localRoot 'data'
$clusterSecretFile = Join-Path $localRoot 'cluster-admin.secure'
$initPasswordFile = Join-Path $localRoot 'initdb-password.tmp'
$roleSqlFile = Join-Path $localRoot 'provision-roles.sql'
$hostAddress = '127.0.0.1'
$port = 5433
$clusterRole = 'siri_glasses_cluster'
$migrationRole = 'siri_glasses_migrator'
$applicationRole = 'siri_glasses_user'
$databaseName = 'siri_glasses'

foreach ($requiredFile in @($initDb, $psql, $createdb)) {
    if (-not (Test-Path $requiredFile)) {
        throw "Required PostgreSQL 16 executable is missing: $requiredFile"
    }
}
if (-not (Test-Path $environmentFile)) {
    throw '.env is missing. Create it from .env.example before database setup.'
}

New-Item -Path $localRoot -ItemType Directory -Force | Out-Null
$identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls.exe $localRoot /inheritance:r /grant:r "$($identity):(OI)(CI)F" 'NT AUTHORITY\SYSTEM:(OI)(CI)F' | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw 'Could not restrict the local PostgreSQL directory to this Windows user.'
}

function New-UrlSafeSecret {
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $bytes = New-Object byte[] 32
        $rng.GetBytes($bytes)
        return [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
    }
    finally {
        $rng.Dispose()
    }
}

function Get-SecretFromProtectedFile([string]$Path) {
    $protected = (Get-Content -LiteralPath $Path -Raw).Trim()
    $secure = ConvertTo-SecureString $protected
    return (New-Object System.Management.Automation.PSCredential('local-pg', $secure)).GetNetworkCredential().Password
}

function Set-EnvironmentValue([string[]]$Lines, [string]$Name, [string]$Value) {
    $pattern = '^\s*' + [regex]::Escape($Name) + '\s*='
    $matchingIndexes = @()
    for ($index = 0; $index -lt $Lines.Length; $index++) {
        if ($Lines[$index] -match $pattern) {
            $matchingIndexes += $index
        }
    }
    if ($matchingIndexes.Count -gt 1) {
        throw "The .env file contains duplicate $Name entries. Remove duplicates and rerun setup."
    }
    $entry = "$Name=`"$Value`""
    if ($matchingIndexes.Count -eq 1) {
        $Lines[$matchingIndexes[0]] = $entry
        return ,$Lines
    }
    return ,($Lines + $entry)
}

if (Test-Path $clusterSecretFile) {
    $clusterPassword = Get-SecretFromProtectedFile $clusterSecretFile
}
else {
    if (Test-Path (Join-Path $dataDirectory 'PG_VERSION')) {
        throw 'The cluster exists but its protected local owner credential is missing. Refusing to alter or reinitialize it.'
    }
    $clusterPassword = New-UrlSafeSecret
    $clusterSecurePassword = ConvertTo-SecureString $clusterPassword -AsPlainText -Force
    ConvertFrom-SecureString $clusterSecurePassword | Set-Content -LiteralPath $clusterSecretFile -Encoding ASCII
}

$clusterDataExists = Test-Path (Join-Path $dataDirectory 'PG_VERSION')
if (-not $clusterDataExists) {
    if (Test-Path $dataDirectory) {
        $existingEntries = @(Get-ChildItem -LiteralPath $dataDirectory -Force)
        if ($existingEntries.Count -gt 0) {
            throw 'The PostgreSQL data directory exists and is not empty but is not an initialized cluster. It was left untouched.'
        }
    }
    else {
        New-Item -Path $dataDirectory -ItemType Directory -Force | Out-Null
    }
    Set-Content -LiteralPath $initPasswordFile -Value $clusterPassword -Encoding ASCII
    & $initDb -D $dataDirectory "--username=$clusterRole" '--auth-local=scram-sha-256' '--auth-host=scram-sha-256' "--pwfile=$initPasswordFile" '--encoding=UTF8' '--no-instructions'
    if ($LASTEXITCODE -ne 0) {
        throw 'initdb failed to initialize the per-user PostgreSQL cluster.'
    }
}

try {
    $configPath = Join-Path $dataDirectory 'postgresql.conf'
    $configLines = [System.Collections.Generic.List[string]]::new()
    $configLines.AddRange([System.IO.File]::ReadAllLines($configPath))
    $settings = @{
        'listen_addresses' = "listen_addresses = '$hostAddress'"
        'port' = "port = $port"
    }
    foreach ($settingName in $settings.Keys) {
        $found = $false
        for ($index = 0; $index -lt $configLines.Count; $index++) {
            if ($configLines[$index] -match ('^\s*#?\s*' + [regex]::Escape($settingName) + '\s*=')) {
                if (-not $found) {
                    $configLines[$index] = $settings[$settingName]
                    $found = $true
                }
                else {
                    $configLines[$index] = '# ' + $configLines[$index]
                }
            }
        }
        if (-not $found) {
            $configLines.Add($settings[$settingName])
        }
    }
    [System.IO.File]::WriteAllLines($configPath, $configLines, [System.Text.UTF8Encoding]::new($false))
}
finally {
    Remove-Item -LiteralPath $initPasswordFile -Force -ErrorAction SilentlyContinue
}

$env:PGPASSWORD = $clusterPassword
try {
    & (Join-Path $PSScriptRoot 'start-local-postgres.ps1')
    $envFileLines = [System.IO.File]::ReadAllLines($environmentFile)
    if (-not (Test-Path $environmentBackup)) {
        [System.IO.File]::Copy($environmentFile, $environmentBackup, $false)
        & icacls.exe $environmentBackup /inheritance:r /grant:r "$($identity):(F)" 'NT AUTHORITY\SYSTEM:(F)' | Out-Null
        if ($LASTEXITCODE -ne 0) {
            throw 'Could not secure the backup of the prior environment configuration.'
        }
    }

    $migrationPassword = New-UrlSafeSecret
    $applicationPassword = New-UrlSafeSecret
    $roleSql = @"
DO `$roles`$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '$migrationRole') THEN
        ALTER ROLE "$migrationRole" WITH LOGIN PASSWORD '$migrationPassword' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
    ELSE
        CREATE ROLE "$migrationRole" LOGIN PASSWORD '$migrationPassword' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '$applicationRole') THEN
        ALTER ROLE "$applicationRole" WITH LOGIN PASSWORD '$applicationPassword' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
    ELSE
        CREATE ROLE "$applicationRole" LOGIN PASSWORD '$applicationPassword' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
    END IF;
END
`$roles`$;
"@
    [System.IO.File]::WriteAllText($roleSqlFile, $roleSql, [System.Text.UTF8Encoding]::new($false))
    & $psql -X -w -h $hostAddress -p $port -U $clusterRole -d postgres -v ON_ERROR_STOP=1 -f $roleSqlFile | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not create or configure the local migration and application roles.'
    }

    $databaseExists = [string](& $psql -X -w -h $hostAddress -p $port -U $clusterRole -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$databaseName'")
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not inspect the project database in the local cluster.'
    }
    if ([string]::IsNullOrWhiteSpace($databaseExists) -or $databaseExists.Trim() -ne '1') {
        & $createdb -h $hostAddress -p $port -U $clusterRole -O $migrationRole $databaseName
        if ($LASTEXITCODE -ne 0) {
            throw 'Could not create the project database.'
        }
    }
    & $psql -X -w -h $hostAddress -p $port -U $clusterRole -d postgres -v ON_ERROR_STOP=1 -c "ALTER DATABASE `"$databaseName`" OWNER TO `"$migrationRole`"; GRANT CONNECT ON DATABASE `"$databaseName`" TO `"$applicationRole`";" | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not configure database ownership and connection permissions.'
    }

    & $psql -X -w -h $hostAddress -p $port -U $clusterRole -d $databaseName -v ON_ERROR_STOP=1 -c "ALTER SCHEMA public OWNER TO `"$migrationRole`"; GRANT USAGE ON SCHEMA public TO `"$applicationRole`"; GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO `"$applicationRole`"; GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO `"$applicationRole`"; ALTER DEFAULT PRIVILEGES FOR ROLE `"$migrationRole`" IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO `"$applicationRole`"; ALTER DEFAULT PRIVILEGES FOR ROLE `"$migrationRole`" IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO `"$applicationRole`";" | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not configure application schema and table permissions.'
    }

    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    $env:PGPASSWORD = $applicationPassword
    & $psql -X -w -h $hostAddress -p $port -U $applicationRole -d $databaseName -v ON_ERROR_STOP=1 -tAc 'SELECT current_database(), current_user;' | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'The generated application credentials could not connect to the new local database.'
    }

    $environmentLines = [System.IO.File]::ReadAllLines($environmentFile)
    $environmentLines = Set-EnvironmentValue $environmentLines 'DATABASE_URL' "postgresql://${applicationRole}:${applicationPassword}@${hostAddress}:${port}/${databaseName}?schema=public"
    $environmentLines = Set-EnvironmentValue $environmentLines 'MIGRATION_DATABASE_URL' "postgresql://${migrationRole}:${migrationPassword}@${hostAddress}:${port}/${databaseName}?schema=public"
    $adminPasswordLine = $environmentLines | Where-Object { $_ -match '^\s*ADMIN_PASSWORD\s*=' } | Select-Object -First 1
    if (-not $adminPasswordLine -or $adminPasswordLine -match '^\s*ADMIN_PASSWORD\s*=\s*""?\s*$' -or $adminPasswordLine -match '^\s*ADMIN_PASSWORD\s*=\s*"?[^"]{0,11}"?\s*$') {
        $environmentLines = Set-EnvironmentValue $environmentLines 'ADMIN_PASSWORD' (New-UrlSafeSecret)
    }
    [System.IO.File]::WriteAllLines($environmentFile, $environmentLines, [System.Text.UTF8Encoding]::new($false))
    Write-Output 'PASS Local PostgreSQL cluster is running for the current Windows user.'
    Write-Output 'PASS Dedicated database, migration role and non-superuser application role are configured.'
    Write-Output 'PASS Database connection verified on 127.0.0.1:5433.'
    Write-Output 'PASS Previous .env configuration is preserved in the ignored .env.postgres-backup file.'
}
finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $roleSqlFile -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $initPasswordFile -Force -ErrorAction SilentlyContinue
    Remove-Variable clusterPassword, migrationPassword, applicationPassword -ErrorAction SilentlyContinue
}
