#!/usr/bin/env bash
# Downloads the Time off empty-state icon from Flora into ./raw, named for process_icons.py.
# Usage: bash fetch_time_off.sh && python process_icons.py raw <apps/web/src/assets/icons>
set -euo pipefail
mkdir -p raw
curl -fsSL "https://media.flora.ai/node-inputs/2026/12/7/px7432f6egfdn6nwryv65qt2zd8jftmw/gen-m17fcp7y74cxbc2507w6z0t8018km52m-0.png" \
  -o raw/empty-states__time-off.png && echo "ok  empty-states__time-off"
