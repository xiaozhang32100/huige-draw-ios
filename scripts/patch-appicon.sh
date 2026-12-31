#!/usr/bin/env bash
# 将 expo prebuild 生成的 AppIcon.appiconset（单张 1024 图标）替换为按设备尺寸的
# 传统图标集合，从而不再把 1024×1024 的 marketing 图标打进 Assets.car（约 4.2MB）。
# 仅在 macOS（sips）上运行，供 CI 在 prebuild 之后、xcodebuild 之前调用。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

SRC="assets/icon.png"
SET="$(find ios -type d -name "AppIcon.appiconset" -print -quit 2>/dev/null || true)"
if [ -z "$SET" ]; then
  echo "[patch-appicon] AppIcon.appiconset not found under ios/"
  exit 1
fi
if [ ! -f "$SRC" ]; then
  echo "[patch-appicon] source icon missing: $SRC"
  exit 1
fi

echo "[patch-appicon] iconset: $SET"
rm -f "$SET"/*.png

# (文件名, 像素边长, idiom, size, scale)
ENTRIES=(
  "icon-iphone-20@2x.png 40 iphone 20x20 2x"
  "icon-iphone-20@3x.png 60 iphone 20x20 3x"
  "icon-iphone-29@2x.png 58 iphone 29x29 2x"
  "icon-iphone-29@3x.png 87 iphone 29x29 3x"
  "icon-iphone-40@2x.png 80 iphone 40x40 2x"
  "icon-iphone-40@3x.png 120 iphone 40x40 3x"
  "icon-iphone-60@2x.png 120 iphone 60x60 2x"
  "icon-iphone-60@3x.png 180 iphone 60x60 3x"
  "icon-ipad-20@1x.png 20 ipad 20x20 1x"
  "icon-ipad-20@2x.png 40 ipad 20x20 2x"
  "icon-ipad-29@1x.png 29 ipad 29x29 1x"
  "icon-ipad-29@2x.png 58 ipad 29x29 2x"
  "icon-ipad-40@1x.png 40 ipad 40x40 1x"
  "icon-ipad-40@2x.png 80 ipad 40x40 2x"
  "icon-ipad-76@1x.png 76 ipad 76x76 1x"
  "icon-ipad-76@2x.png 152 ipad 76x76 2x"
  "icon-ipad-83.5@2x.png 167 ipad 83.5x83.5 2x"
)

for entry in "${ENTRIES[@]}"; do
  read -r file px idiom size scale <<<"$entry"
  sips -z "$px" "$px" "$SRC" --out "$SET/$file" >/dev/null
done

{
  echo '{'
  echo '  "images": ['
  last=$((${#ENTRIES[@]} - 1))
  for i in "${!ENTRIES[@]}"; do
    read -r file px idiom size scale <<<"${ENTRIES[$i]}"
    comma=","
    [ "$i" -eq "$last" ] && comma=""
    printf '    { "filename": "%s", "idiom": "%s", "scale": "%s", "size": "%s" }%s\n' \
      "$file" "$idiom" "$scale" "$size" "$comma"
  done
  echo '  ],'
  echo '  "info": { "author": "xcode", "version": 1 }'
  echo '}'
} >"$SET/Contents.json"

ls -la "$SET"
echo "[patch-appicon] done (1024 marketing icon omitted)"
