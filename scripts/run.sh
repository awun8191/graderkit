#!/usr/bin/env bash
# Start the EvalShelf stack with Docker Compose.
# Usage: ./scripts/run.sh [extra docker compose up options]
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

exec docker compose up --build "$@"
