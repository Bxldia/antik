#!/usr/bin/env bash
# Removes the Antik panel on macOS. Your Collection stays in
# ~/Library/Application Support/Antik unless you pass --remove-data.
set -euo pipefail
TARGET="$HOME/Library/Application Support/Adobe/CEP/extensions/antik"
DATA="$HOME/Library/Application Support/Antik"
if [ -d "$TARGET" ]; then rm -rf "$TARGET"; echo "  + Antik panel removed"; else echo "  Antik isn't installed."; fi
if [ "${1:-}" = "--remove-data" ] && [ -d "$DATA" ]; then rm -rf "$DATA"; echo "  + Collection and settings removed"; fi
echo "  Restart After Effects to finish."
