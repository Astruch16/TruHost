#!/usr/bin/env bash
# Downloads the Settings icons (section menu and setting rows) from Flora into ./raw, named for process_icons.py.
# Usage: bash fetch_settings.sh && python process_icons.py raw <apps/web/src/assets/icons>
set -euo pipefail
mkdir -p raw
B=https://media.flora.ai/node-inputs/2026/12/11/px7432f6egfdn6nwryv65qt2zd8jftmw
get() { curl -fsSL "$B/gen-$1-0.png" -o "raw/settings__$2.png" && echo "ok  settings__$2"; }
get m179e20bvy8sp7mddmtm2bcv5n8kxdfe profile
get m176gr87g5kn2j26wx2ye35t598kw5s8 security
get m17b90sgs9ywy2hkn2khjxzh9x8kwnkr notifications
get m17bakge4tdv7hf2hbv3q8nmhd8kwhc2 preferences
get m1738y2tgax5b10epk58av2t5n8kx73g password
get m176pgkdp8d825f3evmf9qd9398kxkkf phone
get m1737bctbds3je898pynw0sw558kw1r3 backup-codes
get m17eprsfqy8m7zgp878zjj5xkx8kwm1x laptop
get m173q5vwa4fvwnf8hcw78hte998kwk75 staff
get m177mbtz80hmmw4k4nddck95pd8kxbte property
