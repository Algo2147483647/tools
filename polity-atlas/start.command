#!/bin/bash
set -e
cd -- "$(dirname -- "$0")"
# Finder-launched shells may not inherit Homebrew's PATH.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js 22.12 or newer, then run this script again."
  read -r -p "Press Enter to close..."
  exit 1
fi
node scripts/start.mjs "$@"
