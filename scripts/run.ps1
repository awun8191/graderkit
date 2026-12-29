# Start the EvalShelf stack with Docker Compose.
# Usage: .\scripts\run.ps1 [extra docker compose up options]
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
docker compose up --build @args
