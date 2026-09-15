#!/bin/sh
set -efu

set -- ${SSH_ORIGINAL_COMMAND:-}
[ "$#" -eq 2 ] && [ "$1" = release ] || {
  echo "Only a QR-Stu release command is allowed" >&2
  exit 1
}

image=$2
printf '%s\n' "$image" | grep -Eq '^ghcr\.io/djoker96/qr-stu:sha-[0-9a-f]{40}$' || {
  echo "Release image must use the full immutable QR-Stu SHA tag" >&2
  exit 1
}

exec /opt/qrstu/release.sh "$image"
