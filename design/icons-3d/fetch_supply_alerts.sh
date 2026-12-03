#!/usr/bin/env bash
# Downloads the 2 supply-alert icons from Flora into ./raw, named for process_icons.py.
# Usage: bash fetch_supply_alerts.sh && python process_icons.py raw <apps/web/src/assets/icons>
set -euo pipefail
mkdir -p raw
B="https://media.flora.ai/node-inputs/2026/12/3/px7432f6egfdn6nwryv65qt2zd8jftmw/gen-"
curl -fsSL "${B}m170y3qpecgjttyq1jjrd64k5x8kc733-0.png" -o raw/checklist__supply-alert-low.png && echo "ok  checklist__supply-alert-low"
curl -fsSL "${B}m176k9jtg4h2xhdtdaakw7h0rx8kcw0s-0.png" -o raw/checklist__supply-alert-out.png && echo "ok  checklist__supply-alert-out"
