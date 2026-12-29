#!/usr/bin/env bash
# Usage: ./build.sh [version]   Writes dist/parish-planner.html and dist/parish-planner.exe
set -euo pipefail
cd "$(dirname "$0")"
version="${1:-dev build}"
mkdir -p dist
sed "s|>dev build<|>$version<|" index.html > dist/parish-planner.html
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui" -o dist/parish-planner.exe .
