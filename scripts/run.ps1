# Start the GraderKit stack with Docker Compose.
# Usage: .\scripts\run.ps1 [extra docker compose up options]
# If PowerShell blocks local scripts, run:
#   powershell -ExecutionPolicy Bypass -File .\scripts\run.ps1
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

function Test-DockerCommand {
    param([string[]]$DockerArgs)
    $previous = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & docker @DockerArgs *> $null
        return ($LASTEXITCODE -eq 0)
    }
    finally {
        $ErrorActionPreference = $previous
    }
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    [Console]::Error.WriteLine("error: Docker is not installed or is not on PATH.")
    [Console]::Error.WriteLine("Install Docker Desktop with the Compose plugin, then run this script again.")
    exit 127
}

if (-not (Test-DockerCommand -DockerArgs @("compose", "version"))) {
    [Console]::Error.WriteLine("error: the 'docker compose' plugin is not available.")
    [Console]::Error.WriteLine("Install or update Docker Desktop with Compose v2, then run this script again.")
    exit 1
}

if (-not (Test-DockerCommand -DockerArgs @("info"))) {
    [Console]::Error.WriteLine("error: Docker is installed, but the daemon is not reachable.")
    [Console]::Error.WriteLine("Start Docker Desktop, wait until it is ready, and check that 'docker info' works.")
    exit 1
}

docker compose up --build @args
exit $LASTEXITCODE
