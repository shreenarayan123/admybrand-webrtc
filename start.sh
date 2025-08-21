#!/usr/bin/env bash
set -e
MODE=${MODE:-wasm}
export MODE


if [ "$1" == "server" ] || [ "$MODE" == "server" ]; then
echo "Starting in SERVER mode"
docker compose --profile server up --build
else
echo "Starting in WASM mode"
docker compose up --build
fi