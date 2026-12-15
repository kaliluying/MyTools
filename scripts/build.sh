#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm --prefix frontend run build
touch frontend/dist/.gitkeep
go build -trimpath -o bin/mytools .
echo "Built bin/mytools"
