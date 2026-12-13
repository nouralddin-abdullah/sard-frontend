#!/usr/bin/env bash
# Regenerates the web's brand files from the Android app's brand sources (docs/design/web-design-system.md §15):
#
#   public/favicon.ico (16, 32, 48) and public/favicon.svg   the «س» in white on an accent rounded square (D8)
#   public/apple-touch-icon.png (180), icon-192.png, icon-512.png   the app's launcher icon (wordmark on accent)
#   public/icon-maskable-512.png   the app's adaptive icon: the wordmark inside the safe zone on full-bleed accent
#   public/logo.png (512)   the accent wordmark on white: the Organization logo in the JSON-LD (same URL, D9)
#   public/og-default.jpg (1200×630)   the default share image, from scripts/brand/og-default.html (same URL, D9)
#   scripts/brand/logo-mark.svg and src/ui/brand/LogoMark.jsx   the wordmark traced to a vector
#
# Needs ImageMagick (convert or magick), potrace (apt-get install potrace), node, and Playwright's Chromium.
# Usage, from anywhere:  scripts/brand/make-icons.sh [path/to/sard-app]     (default: ../sard-app beside this repo)
set -euo pipefail

cd "$(dirname "$0")/../.."
APP="${1:-${SARD_APP:-../sard-app}}"
ACCENT="#1A88FC"

WORDMARK="$APP/assets/brand/logo_mark.png"     # 1415×618, the white «سرد» on transparent
SIN="$APP/tool/brand/notification_mark.png"     # 453×496, the white «س» with its feathers, on transparent
ICON_FULL="$APP/tool/brand/icon_full.png"       # 1024², the launcher icon: the wordmark on accent, opaque
ICON_FG="$APP/tool/brand/icon_foreground.png"   # 1024², the adaptive icon's foreground: the wordmark in the safe zone

for file in "$WORDMARK" "$SIN" "$ICON_FULL" "$ICON_FG"; do
  [[ -f "$file" ]] || { echo "missing $file (pass the sard-app checkout as the first argument)" >&2; exit 1; }
done
IM="$(command -v magick || command -v convert)" || { echo "ImageMagick is not installed" >&2; exit 1; }
if [[ "$(basename "$IM")" == magick ]]; then IDENTIFY=("$IM" identify); else IDENTIFY=(identify); fi
command -v potrace >/dev/null || { echo "potrace is not installed (apt-get install potrace)" >&2; exit 1; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# No timestamps or tool names in the PNGs, so a rerun on the same sources gives the same bytes.
PNG_OPTS=(-depth 8 -strip -define png:exclude-chunks=date,time)

# 1. Vectors: trace the white marks (alpha -> black on white, which potrace fills).
"$IM" "$WORDMARK" -alpha extract -trim +repage -threshold 50% -negate "$TMP/wordmark.pbm"
"$IM" "$SIN" -alpha extract -trim +repage -threshold 50% -negate "$TMP/sin.pbm"
potrace "$TMP/wordmark.pbm" -s --flat -o "$TMP/wordmark.svg"
potrace "$TMP/sin.pbm" -s --flat -o "$TMP/sin.svg"
node scripts/brand/brand.mjs svg "$TMP/wordmark.svg" "$TMP/sin.svg"

# 2. Favicon: the «س» at about 62% (a 320 box) of a 512 accent square with 22% corners, then 48/32/16 in one .ico.
"$IM" -size 512x512 xc:none -fill "$ACCENT" -draw "roundrectangle 0,0 511,511 112,112" \
  \( "$SIN" -resize 320x320 \) -gravity center -composite "${PNG_OPTS[@]}" "$TMP/fav-512.png"
# Each size is resampled from the master with Lanczos, which keeps the feathers apart at 16px better than the default.
"$IM" "$TMP/fav-512.png" -filter Lanczos \( -clone 0 -resize 48x48 \) \( -clone 0 -resize 32x32 \) \
  \( -clone 0 -resize 16x16 \) -delete 0 public/favicon.ico

# 3. App icons. The launcher icon is opaque already; flattening onto the accent makes sure no alpha is left (iOS shows
#    transparency as black).
for size in 180 192 512; do
  out="public/icon-$size.png"
  [[ $size == 180 ]] && out="public/apple-touch-icon.png"
  "$IM" "$ICON_FULL" -resize "${size}x${size}" -background "$ACCENT" -alpha remove -alpha off "${PNG_OPTS[@]}" "$out"
done
"$IM" -size 1024x1024 "xc:$ACCENT" "$ICON_FG" -composite -resize 512x512 -alpha off "${PNG_OPTS[@]}" \
  public/icon-maskable-512.png

# 4. logo.png: the accent wordmark at 70% of the width (358px), centered on white.
"$IM" -size 512x512 xc:white \( "$WORDMARK" -trim +repage -fill "$ACCENT" -colorize 100 -resize 358x \) \
  -gravity center -composite -alpha off "${PNG_OPTS[@]}" public/logo.png

# 5. The share image, rendered with the real web font.
node scripts/brand/brand.mjs og

# Checks: sizes, opacity and the share image's weight (it must stay under 150 KB).
"${IDENTIFY[@]}" -format "%f %wx%h opaque=%[opaque]\n" public/favicon.ico public/apple-touch-icon.png public/icon-192.png \
  public/icon-512.png public/icon-maskable-512.png public/logo.png public/og-default.jpg
og_bytes=$(wc -c < public/og-default.jpg)
if (( og_bytes >= 150 * 1024 )); then echo "public/og-default.jpg is $og_bytes bytes (limit 150 KB)" >&2; exit 1; fi
echo "Done. og-default.jpg: $og_bytes bytes."
