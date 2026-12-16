#!/usr/bin/env bash
# Copy the design tokens and the Inter font from the Bloq.X design-system repo into app/design/.
# Usage: tools/sync-design.sh /path/to/BLOQ.X-Brand-Design-System
set -euo pipefail
DS="${1:?Give the path to your clone of bloqit/BLOQ.X-Brand-Design-System}"
OUT="$(cd "$(dirname "$0")/.." && pwd)/app/design"
mkdir -p "$OUT"
cp "$DS/02_Design-System/generated/tokens.css" "$OUT/tokens.css"
cp "$DS/02_Design-System/foundations/typography/fonts/Inter-Variable.woff2" "$OUT/Inter-Variable.woff2"
cp "$DS/02_Design-System/foundations/typography/fonts/LICENSE-OFL.txt" "$OUT/LICENSE-OFL.txt"
echo "design-system commit $(git -C "$DS" rev-parse HEAD)" > "$OUT/SOURCE.txt"
echo "Synced from $(git -C "$DS" rev-parse --short HEAD)"
