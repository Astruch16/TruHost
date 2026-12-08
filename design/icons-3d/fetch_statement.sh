#!/usr/bin/env bash
# Downloads the statement row icon (admin Statements page, By Property) from Flora into ./raw, named for
# process_icons.py.
# Usage: bash fetch_statement.sh && python process_icons.py raw <apps/web/src/assets/icons>
set -euo pipefail
mkdir -p raw
curl -fsSL "https://media.flora.ai/node-inputs/2026/12/8/px7432f6egfdn6nwryv65qt2zd8jftmw/gen-m175vjgd8mp6aw576dz2305jh18kp9vy-0.png" \
  -o raw/notices__monthly-statement.png && echo "ok  notices__monthly-statement"
