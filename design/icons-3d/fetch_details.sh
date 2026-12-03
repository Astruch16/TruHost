#!/usr/bin/env bash
# Downloads the 8 property Details card icons from Flora into ./raw, named for process_icons.py.
# Usage: bash fetch_details.sh && python process_icons.py raw <apps/web/src/assets/icons>
set -euo pipefail
mkdir -p raw
B="https://media.flora.ai/node-inputs/2026/12/3/px7432f6egfdn6nwryv65qt2zd8jftmw/gen-"
while read -r name run; do
  [ -z "$name" ] && continue
  curl -fsSL "${B}${run}-0.png" -o "raw/${name}.png" && echo "ok  $name"
done <<'LIST'
details__address m1715v4ytbfmzf2y9mnkqv8crd8kd6gr
details__layout m17f2m3s0chn4bdx7h2e310zks8kcct8
details__check-in-out m17208c576rjgaxh09d7dt4nts8kckqk
details__listings m17900cagh5wvmjw89k0nmebcd8kc2yr
details__str-registration m17fpy2qb6wqnzmb90aqrfqwfx8kdsjw
details__business-licence m178txqwq36skt5t13xvrbjxs98kcj16
details__cleaning-fee m177hxwe22p69kw4st166yf7zx8kdxsf
details__cleaner-pay m176n34ca9bsr11dybkzm7xs698kcjj3
LIST
