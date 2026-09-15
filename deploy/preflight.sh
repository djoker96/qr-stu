#!/bin/sh
set -eu

command -v docker >/dev/null || { echo "docker is required" >&2; exit 1; }
docker compose version >/dev/null || { echo "docker compose v2 is required" >&2; exit 1; }

echo "OS: $(uname -srm)"
echo "Docker: $(docker --version)"
echo "Compose: $(docker compose version --short)"
echo "CPU cores: $(getconf _NPROCESSORS_ONLN 2>/dev/null || echo unknown)"
echo "Memory:"
free -h 2>/dev/null || echo "  unavailable"
echo "Disk:"
df -h /opt 2>/dev/null || df -h .
echo "Running containers:"
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Ports}}'
