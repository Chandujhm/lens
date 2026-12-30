param(
    [switch]$Generate
)

$ErrorActionPreference = 'Stop'
$projectDirectory = Split-Path -Parent $PSScriptRoot
$tsxCli = Join-Path $projectDirectory 'node_modules\tsx\dist\cli.mjs'
$node = Get-Command node -ErrorAction Stop
if (-not (Test-Path $tsxCli)) {
    throw 'The local TypeScript runner is missing. Run npm install in the project directory.'
}

if ($Generate) {
    & $node.Source $tsxCli (Join-Path $PSScriptRoot 'reset-admin-password.ts') '--generate'
    if ($LASTEXITCODE -ne 0) {
        exit $LASTEXITCODE
    }
    exit 0
}

$first = Read-Host 'Enter the new administrator password (input is hidden)' -AsSecureString
$second = Read-Host 'Re-enter the new administrator password (input is hidden)' -AsSecureString
$firstPlain = (New-Object System.Management.Automation.PSCredential('admin-reset', $first)).GetNetworkCredential().Password
$secondPlain = (New-Object System.Management.Automation.PSCredential('admin-reset', $second)).GetNetworkCredential().Password
if ($firstPlain -cne $secondPlain) {
    $firstPlain = $null
    $secondPlain = $null
    throw 'The entered passwords did not match. No account was changed.'
}

$payload = @{ password = $firstPlain } | ConvertTo-Json -Compress
$payload | & $node.Source $tsxCli (Join-Path $PSScriptRoot 'reset-admin-password.ts')
$result = $LASTEXITCODE
$firstPlain = $null
$secondPlain = $null
$payload = $null
if ($result -ne 0) {
    exit $result
}
