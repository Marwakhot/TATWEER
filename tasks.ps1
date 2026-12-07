# Windows equivalent of the Makefile:  ./tasks.ps1 <env|up|down|migrate|seed|test|reset|logs>
param([Parameter(Mandatory = $true)][string]$Task)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Invoke-Compose { docker compose @args; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }

function New-EnvFile {
    if (-not (Test-Path .env)) {
        $bytes = New-Object byte[] 48
        [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        $secret = [Convert]::ToBase64String($bytes).Replace('+', '-').Replace('/', '_').TrimEnd('=')
        (Get-Content .env.example) -replace '^JWT_SECRET=.*', "JWT_SECRET=$secret" | Set-Content -Encoding utf8 .env
        Write-Host ".env created"
    }
}

switch ($Task) {
    "env"     { New-EnvFile }
    "up"      { New-EnvFile; Invoke-Compose up -d --build }
    "down"    { Invoke-Compose down }
    "migrate" { Invoke-Compose run --rm api alembic upgrade head }
    "seed"    { Invoke-Compose run --rm api python -m scripts.seed }
    "test"    { Invoke-Compose run --rm api pytest -q }
    "reset"   {
        Invoke-Compose run --rm api alembic downgrade base
        Invoke-Compose run --rm api alembic upgrade head
        Invoke-Compose run --rm api python -m scripts.seed
    }
    "logs"    { Invoke-Compose logs -f api }
    default   { Write-Error "Unknown task '$Task'. Use env|up|down|migrate|seed|test|reset|logs" }
}
