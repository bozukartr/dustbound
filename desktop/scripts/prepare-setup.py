#!/usr/bin/env python3
"""Generate the native Frontier's End NSIS installer design on Windows or Linux."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path.cwd()
build = root / "build"
package = root / "package.json"
if not package.is_file() or not (build / "icon.png").is_file():
    raise SystemExit("Run from the desktop directory.")
p = json.loads(package.read_text(encoding="utf-8"))
version = str(p["version"])
icon = Image.open(build / "icon.png").convert("RGBA")
icon.save(build / "installerIcon.ico", sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])

# Oversampling keeps the small native NSIS bitmaps crisp.
S = 3
INK = (22, 23, 24)
PAPER = (239, 232, 216)
GOLD = (199, 159, 103)
MUTED = (177, 169, 151)

def font(size, serif=False, bold=False):
    if serif:
        names = ["C:/Windows/Fonts/georgiab.ttf" if bold else "C:/Windows/Fonts/georgia.ttf",
                 "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
                 "DejaVuSerif-Bold.ttf" if bold else "DejaVuSerif.ttf"]
    else:
        names = ["C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
                 "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                 "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"]
    for name in names:
        try:
            return ImageFont.truetype(name, size*S)
        except OSError:
            continue
    return ImageFont.load_default()

def canvas(w,h):
    return Image.new("RGB", (w*S,h*S), INK)

def coords(points):
    return tuple(int(v*S) for v in points)

def text(draw, pos, value, size, fill, serif=False, bold=False, anchor="lt"):
    draw.text(coords(pos), value, font=font(size,serif,bold), fill=fill, anchor=anchor)

def mark_on(img, x, y, size):
    mark = icon.copy()
    mark.thumbnail((size*S,size*S), Image.Resampling.LANCZOS)
    img.paste(mark, (x*S+(size*S-mark.width)//2,y*S+(size*S-mark.height)//2), mark)

def save(img, name, w, h):
    img.resize((w,h), Image.Resampling.LANCZOS).save(build/name, format="BMP")

def sidebar(name, uninstall=False):
    w,h=164,314
    img=canvas(w,h)
    d=ImageDraw.Draw(img)
    # Quiet dusk gradient and layered frontier silhouettes, not a faux screenshot.
    for y in range(h*S):
        t=y/(h*S-1)
        color=tuple(round(a+(b-a)*t) for a,b in zip((33,35,35),(16,18,19)))
        d.line((0,y,w*S,y),fill=color)
    d.ellipse(coords((101,135,143,177)),fill=(146,107,65))
    for pts, color in [
        ([(0,208),(21,179),(38,187),(56,170),(80,192),(101,169),(128,186),(145,165),(164,192),(164,314),(0,314)],(57,50,40)),
        ([(0,224),(21,206),(40,214),(67,191),(81,201),(102,194),(125,214),(145,201),(164,214),(164,314),(0,314)],(40,39,33)),
        ([(0,245),(35,221),(57,228),(83,216),(105,229),(134,218),(164,230),(164,314),(0,314)],(23,25,24)),
    ]:
        d.polygon([(x*S,y*S) for x,y in pts],fill=color)
    d.line(coords((15,16,149,16)),fill=GOLD,width=S)
    text(d,(82,25),"F R O N T I E R",9,GOLD,bold=True,anchor="mt")
    mark_on(img,31,45,102)
    text(d,(82,151),"FRONTIER'S",16,PAPER,serif=True,bold=True,anchor="mt")
    text(d,(82,173),"END",27,PAPER,serif=True,bold=True,anchor="mt")
    d.rectangle(coords((13,255,151,302)),fill=(22,23,24))
    d.line(coords((22,263,142,263)),fill=GOLD,width=S)
    text(d,(82,272),"UNINSTALL" if uninstall else "WINDOWS EDITION",9,PAPER,bold=True,anchor="mt")
    text(d,(82,286),"VERSION "+version+"  /  X64",8,MUTED,anchor="mt")
    save(img,name,w,h)

sidebar("installerSidebar.bmp")
sidebar("uninstallerSidebar.bmp",uninstall=True)

# Native MUI header appears on directory, options and progress pages.
header=canvas(150,57)
d=ImageDraw.Draw(header)
d.rectangle(coords((0,0,149,56)),fill=(25,27,27))
d.rectangle(coords((0,0,2,56)),fill=GOLD)
mark_on(header,7,8,40)
text(d,(52,12),"FRONTIER'S",12,PAPER,serif=True,bold=True)
text(d,(52,27),"END",17,PAPER,serif=True,bold=True)
text(d,(52,45),"WINDOWS SETUP",7,GOLD,bold=True)
save(header,"installerHeader.bmp",150,57)

# Retain Electron Builder's maintained install, upgrade, elevation and uninstall
# machinery. Add a proper native welcome page before its assisted flow.
(build / "frontiers-setup.nsh").write_text(
    "!macro customWelcomePage\n"
    "  !insertmacro MUI_PAGE_WELCOME\n"
    "!macroend\n",
    encoding="utf-8",
)

cfg = p["build"]
cfg["win"]["target"] = "nsis"
cfg["nsis"] = {
    **cfg.get("nsis", {}),
    "artifactName": "Frontiers-End-Setup-${version}-${arch}.${ext}",
    "oneClick": False,
    "perMachine": False,
    "selectPerMachineByDefault": False,
    "allowToChangeInstallationDirectory": True,
    "createDesktopShortcut": True,
    "createStartMenuShortcut": True,
    "shortcutName": "Frontier's End",
    "uninstallDisplayName": "Frontier's End",
    "installerIcon": "build/installerIcon.ico",
    "uninstallerIcon": "build/installerIcon.ico",
    "installerHeader": "build/installerHeader.bmp",
    "installerSidebar": "build/installerSidebar.bmp",
    "uninstallerSidebar": "build/uninstallerSidebar.bmp",
    "include": "build/frontiers-setup.nsh",
    "multiLanguageInstaller": True,
    "displayLanguageSelector": False,
    "runAfterFinish": True,
    "deleteAppDataOnUninstall": False,
}
package.write_text(json.dumps(p, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
print("Professional native NSIS setup design ready:", version)
