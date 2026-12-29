#!/usr/bin/env bash
# Start the GraderKit stack with Docker Compose.
# Usage: ./scripts/run.sh [extra docker compose up options]
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

if ! command -v docker >/dev/null 2>&1; then
    echo "error: Docker is not installed or is not on PATH." >&2
    echo "Install Docker Engine or Docker Desktop with the Compose plugin, then run this script again." >&2
    exit 127
fi

if ! docker compose version >/dev/null 2>&1; then
    echo "error: the 'docker compose' plugin is not available." >&2
    echo "Install Docker Compose v2 (the Compose plugin), then run this script again." >&2
    exit 1
fi

if ! docker info >/dev/null 2>&1; then
    echo "error: Docker is installed, but the daemon is not reachable." >&2
    echo "Start Docker (or Docker Desktop), wait until it is ready, and check that 'docker info' works." >&2
    exit 1
fi

exec docker compose up --build "$@"
