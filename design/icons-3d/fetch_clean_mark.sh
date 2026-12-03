#!/usr/bin/env bash
# Downloads the CleanMark icon from Flora into ./raw, named for process_icons.py.
# Usage: bash fetch_clean_mark.sh && python process_icons.py raw <apps/web/src/assets/icons>
set -euo pipefail
mkdir -p raw
curl -fsSL "https://media.flora.ai/node-inputs/2026/12/3/px7432f6egfdn6nwryv65qt2zd8jftmw/gen-m1787aha6eswvcz86dsqe3ykd18kd0fy-0.png" \
  -o raw/status__clean.png && echo "ok  status__clean"
