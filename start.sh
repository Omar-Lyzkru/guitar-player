#!/bin/sh
# Starts Guitar Player on Linux (or a Mac) and opens it in your browser.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Guitar Player needs Node.js 18 or newer. Install it with one of these, then run ./start.sh again:"
  echo "  Ubuntu, Debian, Mint:  sudo apt install nodejs"
  echo "  Fedora:                sudo dnf install nodejs"
  echo "  Arch, Manjaro:         sudo pacman -S nodejs"
  exit 1
fi
if [ "$(node -p 'parseInt(process.versions.node)')" -lt 18 ]; then
  echo "Your Node.js is $(node -v), and Guitar Player needs 18 or newer. Get it from https://nodejs.org"
  exit 1
fi
exec node server.mjs
