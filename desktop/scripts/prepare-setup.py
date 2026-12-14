#!/usr/bin/env python3
"""Prepare the branded NSIS installer in a checked-out desktop directory."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path.cwd()
build = root / "build"
package = root / "package.json"
if not package.is_file() or not (build / "icon.png").is_file():
    raise SystemExit("Run from the desktop directory.")
icon = Image.open(build / "icon.png").convert("RGBA")
icon.save(build / "installerIcon.ico", sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])

w, h = 164, 314
sidebar = Image.new("RGB", (w, h))
draw = ImageDraw.Draw(sidebar)
for y in range(h):
    t = y / (h - 1)
    draw.line((0,y,w,y), fill=(int(38-22*t), int(26-15*t), int(18-10*t)))
draw.rectangle((8,8,w-9,h-9), outline=(119,88,53))
draw.rectangle((12,12,w-13,h-13), outline=(65,47,32))
mark = icon.copy()
mark.thumbnail((126,126), Image.Resampling.LANCZOS)
sidebar.paste(mark, ((w-mark.width)//2, 52+(126-mark.height)//2), mark)

def font(size, serif=False):
    paths = [
        "C:/Windows/Fonts/georgia.ttf" if serif else "C:/Windows/Fonts/arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf" if serif else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "DejaVuSerif.ttf" if serif else "DejaVuSans.ttf",
    ]
    for p in paths:
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            pass
    return ImageFont.load_default()

def centered(text, y, f, fill):
    left, top, right, bottom = draw.textbbox((0,0), text, font=f)
    draw.text(((w-right+left)/2-left,y), text, font=f, fill=fill)

centered("FRONTIER'S", 192, font(17, True), (236,214,175))
centered("END", 214, font(25, True), (236,214,175))
draw.line((45,252,119,252), fill=(150,111,64))
centered("WINDOWS EDITION", 264, font(10), (187,161,124))
sidebar.save(build / "installerSidebar.bmp")

p = json.loads(package.read_text(encoding="utf-8"))
cfg = p["build"]
cfg["win"]["target"] = "nsis"
cfg["nsis"] = {
    **cfg.get("nsis", {}),
    "artifactName": "Frontiers-End-Setup-${version}-${arch}.${ext}",
    "oneClick": False,
    "perMachine": False,
    "allowToChangeInstallationDirectory": True,
    "createDesktopShortcut": True,
    "createStartMenuShortcut": True,
    "shortcutName": "Frontier's End",
    "uninstallDisplayName": "Frontier's End",
    "installerIcon": "build/installerIcon.ico",
    "uninstallerIcon": "build/installerIcon.ico",
    "installerSidebar": "build/installerSidebar.bmp",
    "uninstallerSidebar": "build/installerSidebar.bmp",
    "runAfterFinish": True,
    "deleteAppDataOnUninstall": False,
}
package.write_text(json.dumps(p, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
print("Branded NSIS setup configuration ready.")
