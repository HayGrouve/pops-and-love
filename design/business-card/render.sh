#!/usr/bin/env bash
# Regenerate the print PDF and the PNG previews from card.html (and mockup.html).
# Needs: python3, agent-browser (its bundled Chrome is used for the PDF too). Run from anywhere:
#   business-card/render.sh            (PORT=8500 business-card/render.sh if something else holds port 8481)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(dirname "$here")"
port="${PORT:-8481}"
base="http://localhost:$port/business-card"
export AGENT_BROWSER_SESSION=card

chrome="${CHROME:-$(ls -d "$HOME"/.agent-browser/browsers/chrome-*/chrome 2>/dev/null | sort -V | tail -1)}"
[ -x "$chrome" ] || { echo "Chrome not found; set CHROME=/path/to/chrome" >&2; exit 1; }

# Serve the project root (the card uses ../assets for fonts)
started=""
if ! curl -fs --max-time 2 "$base/card.html" -o /dev/null; then
  (cd "$root" && exec python3 -m http.server "$port" >/dev/null 2>&1) & started=$!
  for _ in $(seq 50); do curl -fs --max-time 2 "$base/card.html" -o /dev/null && break; sleep 0.1; done
fi
cleanup(){ [ -n "$started" ] && kill "$started" 2>/dev/null || true; }
trap cleanup EXIT

# 1. Print PDF: 2 pages of 91 x 61 mm (the page size comes from card.html's @page rule), backgrounds on, no header/footer.
"$chrome" --headless --disable-gpu --no-sandbox --hide-scrollbars --run-all-compositor-stages-before-draw \
  --virtual-time-budget=5000 --no-pdf-header-footer --print-to-pdf="$here/pops-and-love-card.pdf" \
  "$base/card.html" 2>/dev/null
if python3 -c 'import pypdf' 2>/dev/null; then
  python3 "$here/pdf-boxes.py" "$here/pops-and-love-card.pdf"
else
  echo "warning: pypdf not found, so the PDF keeps Chrome's rounded page size and has no TrimBox (see README)" >&2
fi
echo "wrote pops-and-love-card.pdf"

# 2. PNG previews at 300 dpi, trimmed (85 x 55 mm = 1004 x 650 px): a viewport of 321 x 208 CSS px (84.9 x 55.0 mm)
#    at a device scale of 3.1268 (1004 / 321, nudged so 208 px rounds to 650). Chrome's rounding of the capture size wobbles
#    by a pixel now and then, so each capture is checked and retried.
agent-browser set viewport 321 208 3.1268 >/dev/null
for side in front back; do
  for try in 1 2 3 4; do
    agent-browser open "$base/card.html?trim=$side" >/dev/null
    agent-browser wait --fn "document.fonts.status === 'loaded' && [...document.images].every(i => i.complete)" >/dev/null
    agent-browser wait 300 >/dev/null
    agent-browser screenshot "$here/$side.png" >/dev/null
    python3 "$here/png-dpi.py" "$here/$side.png" 300 1004x650 && break
    [ "$try" = 4 ] && { echo "could not get a 1004 x 650 capture of $side" >&2; exit 1; }
  done
done

# 3. Presentation mockup (both sides at an angle), from the PNGs above
agent-browser set viewport 1600 1000 1.5 >/dev/null
agent-browser open "$base/mockup.html" >/dev/null
agent-browser wait --fn "document.fonts.status === 'loaded' && [...document.images].every(i => i.complete)" >/dev/null
agent-browser wait 300 >/dev/null
agent-browser screenshot "$here/mockup.png" >/dev/null
echo "wrote mockup.png"

# 4. The JPEGs for a print shop that does not take PDF (and mockup.jpg)
if python3 -c 'import pymupdf, PIL' 2>/dev/null; then
  python3 "$here/print-jpeg.py"
else
  echo "warning: pymupdf or pillow not found, so the JPEGs were not redrawn (see README)" >&2
fi
