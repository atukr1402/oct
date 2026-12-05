#!/usr/bin/env bash
# Puts a new OCT version on this page (https://atukr1402.github.io/oct/).
#
#   ./publish.sh <version> <OCT.apk> [<folder with the desktop installers>]
#
# The installers are named OCT-<version>-win-x64.exe, -linux-amd64.deb, -linux-x86_64.AppImage, -mac-arm64.dmg and
# -mac-x64.dmg (as the OCT build makes them). Here they get names without a version (OCT-Windows.exe …), so the page's
# download links never change: they point at the newest release. Installers already uploaded with the same size are
# skipped, so it can be run again after a slow or broken upload. The Android app lives in this repository (OCT.apk).
set -euo pipefail
cd "$(dirname "$0")"
ver=${1:?version, e.g. 1.3.0}; apk=${2:?path to OCT.apk}; dir=${3:-}
tag="v$ver"
declare -A NAME=([win-x64.exe]=OCT-Windows.exe [linux-amd64.deb]=OCT-Linux.deb [linux-x86_64.AppImage]=OCT-Linux.AppImage
                 [mac-arm64.dmg]=OCT-Mac-Apple-chip.dmg [mac-x64.dmg]=OCT-Mac-Intel.dmg)
declare -A KIND=([OCT-Windows.exe]=windows [OCT-Linux.deb]=linux-deb [OCT-Linux.AppImage]=linux-appimage
                 [OCT-Mac-Apple-chip.dmg]=mac-arm [OCT-Mac-Intel.dmg]=mac-intel)

cp "$apk" OCT.apk
gh release view "$tag" >/dev/null 2>&1 || gh release create "$tag" --title "OCT $ver" --latest \
  --notes "OCT $ver. Download page: https://atukr1402.github.io/oct/"

if [ -n "$dir" ]; then
  stage=$(mktemp -d)
  have=$(gh release view "$tag" --json assets -q '.assets[] | "\(.name) \(.size)"')
  for tail in win-x64.exe linux-amd64.deb linux-x86_64.AppImage mac-arm64.dmg mac-x64.dmg; do
    src="$dir/OCT-$ver-$tail"; name=${NAME[$tail]}
    [ -f "$src" ] || { echo "  not found: $src"; continue; }
    if grep -qx "$name $(stat -c %s "$src")" <<<"$have"; then echo "  already uploaded: $name"; continue; fi
    ln -s "$(realpath "$src")" "$stage/$name"
    echo "  uploading $name ($(( $(stat -c %s "$src") / 1000000 )) MB)"
    gh release upload "$tag" "$stage/$name" --clobber
  done
fi

# what the page shows: the version, the Android app, and the computer apps that are uploaded
python3 - "$ver" "$tag" <<'EOF'
import json, os, subprocess, sys
ver, tag = sys.argv[1], sys.argv[2]
kinds = {"OCT-Windows.exe": "windows", "OCT-Linux.deb": "linux-deb", "OCT-Linux.AppImage": "linux-appimage",
         "OCT-Mac-Apple-chip.dmg": "mac-arm", "OCT-Mac-Intel.dmg": "mac-intel"}
assets = json.loads(subprocess.run(["gh", "release", "view", tag, "--json", "assets"], capture_output=True, text=True, check=True).stdout)["assets"]
desktop = {kinds[a["name"]]: {"file": a["name"], "size": a["size"]} for a in assets if a["name"] in kinds and a.get("state", "uploaded") == "uploaded"}
data = {"version": ver, "android": {"file": "OCT.apk", "size": os.path.getsize("OCT.apk")}, "desktop": desktop}
open("release.json", "w").write(json.dumps(data, indent=1) + "\n")
print("release.json:", ", ".join(["OCT.apk"] + [v["file"] for v in desktop.values()]))
EOF

git add -A
if git diff --cached --quiet; then echo "Nothing new to put on the page."; else
  git commit -q -m "OCT $ver"
  git push -q
  echo "Page updated: https://atukr1402.github.io/oct/ (live in about a minute)"
fi
