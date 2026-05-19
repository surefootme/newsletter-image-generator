#!/usr/bin/env bash
# One-command setup for the newsletter-hero MCP server.
# Run this once on each teammate's Mac.

set -euo pipefail
cd "$(dirname "$0")"
SERVER_DIR="$(pwd)"

echo "→ Checking Node.js"
if ! command -v node >/dev/null 2>&1; then
  echo "  ✗ Node.js is required."
  echo "    Install from https://nodejs.org or run: brew install node"
  exit 1
fi
NODE_MAJOR="$(node -p 'parseInt(process.versions.node)')"
if [[ "$NODE_MAJOR" -lt 18 ]]; then
  echo "  ✗ Node 18+ required (you have $(node --version)). Upgrade and re-run."
  exit 1
fi
echo "  ✓ Node $(node --version)"

echo "→ Creating .env if missing"
if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "  ✓ Created .env — edit it now and add GEMINI_API_KEY"
  echo "    Get a free key: https://aistudio.google.com/app/apikey"
else
  echo "  ✓ .env already exists"
fi

echo "→ Installing dependencies"
npm install --silent
echo "  ✓ Installed"

echo "→ Smoke-testing the server"
if timeout 2 node server.js < /dev/null > /dev/null 2>&1; then
  : # exit 0 (unlikely, server normally times out)
else
  CODE=$?
  if [[ "$CODE" -ne 124 && "$CODE" -ne 143 ]]; then
    echo "  ✗ Server failed to start. Run 'node server.js' to see the error."
    exit 1
  fi
fi
echo "  ✓ Server boots"

cat <<EOF

──────────────────────────────────────────────────────────────────────
Setup done. Add this to Claude's MCP config (~/.claude.json,
under "mcpServers", or via Cowork Settings → Connectors → Add MCP):

  "newsletter_hero": {
    "command": "node",
    "args": ["$SERVER_DIR/server.js"]
  }

Then restart Claude. Test by saying:
  "Make a hero image for a concept: momentum"

The PNG will land in $(cd .. && pwd)/outputs/
──────────────────────────────────────────────────────────────────────
EOF
