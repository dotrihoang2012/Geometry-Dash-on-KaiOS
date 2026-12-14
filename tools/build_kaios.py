import os, shutil
SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(SRC, "dist-kaios")
os.makedirs(DIST, exist_ok=True)
order = [
 "js/ads/kaiads.v5.min.js","js/ads/kaiads.js",
 "js/core/00-polyfills.js","js/core/01-constants.js","js/core/02-gameloop.js",
 "js/core/03-audio.js","js/core/03b-music-env.js","js/core/04-input.js","js/core/05-renderer.js",
 "js/core/06-assets.js","js/core/07-storage.js","js/core/08-objectpool.js",
 "js/game/10-gamemanager.js","js/game/11-levelmanager.js","js/game/12-physics.js",
 "js/game/14-camera.js","js/game/15-gd-api.js","js/game/20-mode-cube.js",
 "js/modes/mode-cube.js","js/modes/mode-ship.js","js/modes/mode-ball.js",
 "js/modes/mode-ufo.js","js/modes/mode-wave.js","js/modes/mode-robot.js",
 "js/modes/mode-spider.js","js/ui/40-menu-home.js","js/ui/44-menu-debug.js","js/levels/60-levels-meta.js",
]
parts = []
for rel in order:
    p = os.path.join(SRC, rel.replace("/", os.sep))
    src = open(p, encoding="utf-8").read()
    if src.strip() in ("/* Stub */", "[] // Empty level data stub"):
        parts.append("\n/* ---- %s (stub, skipped) ---- */\n" % rel)
        if "levels-official" in rel:
            parts.append("window.OFFICIAL_LEVELS = window.OFFICIAL_LEVELS || [];\n")
    else:
        parts.append("\n/* ===== %s ===== */\n" % rel + src)
game_atlas = open(os.path.join(SRC, "assets", "sprites", "game-atlas.json"), encoding="utf-8").read()
menu_atlas = open(os.path.join(SRC, "assets", "sprites", "menu-atlas.json"), encoding="utf-8").read()
atlas_js = "window.GAME_ATLAS=" + game_atlas + ";\nwindow.MENU_ATLAS=" + menu_atlas + ";\n"
open(os.path.join(SRC, "assets", "sprites", "atlas-data.js"), "w", encoding="utf-8").write(atlas_js)
boot_js = "\n(function(){var b=false;function go(){if(b)return;b=true;if(window.GameManager)GameManager.boot();}if(document.readyState==='complete'||document.readyState==='interactive'){go();}else{window.addEventListener('DOMContentLoaded',go);window.addEventListener('load',go);}})();\n"
merged = atlas_js + "\n".join(parts) + boot_js
merged = (merged
    .replace("'assets/levels/", "'js/levels/")
    .replace('"assets/levels/', '"js/levels/')
    .replace("'assets/sprites/", "'style/sprites/")
    .replace('"assets/sprites/', '"style/sprites/')
    .replace("'assets/music/", "'style/music/")
    .replace('"assets/music/', '"style/music/')
    .replace("'assets/sfx/", "'style/sfx/")
    .replace('"assets/sfx/', '"style/sfx/')
    .replace("'assets/icons/", "'style/icons/")
    .replace('"assets/icons/', '"style/icons/')
)
os.makedirs(os.path.join(DIST, "js"), exist_ok=True)
os.makedirs(os.path.join(DIST, "style"), exist_ok=True)
open(os.path.join(DIST, "js", "geo.js"), "w", encoding="utf-8").write(merged)
css = open(os.path.join(SRC, "css", "app.css"), encoding="utf-8").read()
open(os.path.join(DIST, "style", "app.css"), "w", encoding="utf-8").write(css)
for old_f in ("geo.js", "app.css"):
    old_p = os.path.join(DIST, old_f)
    if os.path.isfile(old_p):
        os.remove(old_p)
html = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>Geo Dash</title>
<link rel="stylesheet" href="style/app.css">
</head>
<body>
<canvas id="gameCanvas" width="320" height="240"></canvas>
<audio id="musicAudio" preload="auto" loop></audio>
<audio id="sfx1" preload="auto"></audio>
<audio id="sfx2" preload="auto"></audio>
<audio id="sfx3" preload="auto"></audio>
<script src="js/geo.js"></script>
</body>
</html>
"""
dst_html = os.path.join(DIST, "index.html")
if not os.path.exists(dst_html):
    open(dst_html, "w", encoding="utf-8").write(html)
dst_manifest = os.path.join(DIST, "manifest.webapp")
if not os.path.exists(dst_manifest):
    shutil.copy(os.path.join(SRC, "manifest.webapp"), dst_manifest)
# Copy icons/ as-is; split assets/ -> js/levels (*.js) and style/{sprites,music,sfx} (*.png, *.ogg)
src_icons = os.path.join(SRC, "icons")
dst_icons = os.path.join(DIST, "icons")
if os.path.isdir(src_icons):
    if os.path.isdir(dst_icons): shutil.rmtree(dst_icons)
    shutil.copytree(src_icons, dst_icons)

old_assets = os.path.join(DIST, "assets")
if os.path.isdir(old_assets):
    shutil.rmtree(old_assets)

for sub, dst_sub in (
    ("levels", os.path.join(DIST, "js", "levels")),
    ("sprites", os.path.join(DIST, "style", "sprites")),
    ("music", os.path.join(DIST, "style", "music")),
    ("sfx", os.path.join(DIST, "style", "sfx")),
    ("icons", os.path.join(DIST, "style", "icons")),
):
    s = os.path.join(SRC, "assets", sub)
    if os.path.isdir(s):
        if os.path.isdir(dst_sub): shutil.rmtree(dst_sub)
        shutil.copytree(s, dst_sub)

# Optimize dist-kaios/style/sprites: remove unused build/dev files & downscale huge HD sheets
try:
    from PIL import Image
    sp_dir = os.path.join(DIST, "style", "sprites")
    UNUSED_SPRITES = {
        "GJ_GameSheet02.png", "GJ_GameSheetGlow-hd.png", "GJ_GameSheetGlow.png",
        "bg-01.png", "bigFont-hd.png", "gjFont21.png", "gjFont32.png",
        "ground-tile.png", "slidergroove2-hd.png", "atlas-data.js",
        "game-atlas.json", "menu-atlas.json"
    }
    SCALE_MAP = {
        "GJ_GameSheet-hd.png": 0.5,
        "GJ_GameSheet02-hd.png": 0.5,
        "GJ_GameSheet03-hd.png": 0.5,
        "GJ_GameSheet03.png": 0.5,
        "GJ_GameSheet04.png": 0.5,
        "GJ_ShopSheet.png": 0.5,
        "GJ_ShopSheet01.png": 0.5,
        "FireSheet_01-hd.png": 0.5,
        "PixelSheet_01-hd.png": 0.5,
        "GJ_ParticleSheet-hd.png": 0.5,
        "PlayerExplosion_16-hd.png": 0.25,
        "square01_001-hd.png": 0.5,
        "GJ_square01-hd.png": 0.5,
        "GJ_square02-hd.png": 0.5,
        "GJ_square04-hd.png": 0.5,
        "GJ_button_01-hd.png": 0.5,
        "GJ_button_04-hd.png": 0.5,
    }
    for fn in list(os.listdir(sp_dir)):
        fp = os.path.join(sp_dir, fn)
        if not os.path.isfile(fp):
            continue
        if fn in UNUSED_SPRITES or fn.endswith((".plist", ".fnt")):
            os.remove(fp)
            continue
        sc = SCALE_MAP.get(fn)
        if sc is None and (fn.startswith("game_bg_") or fn.startswith("groundSquare_")):
            sc = 0.5
        if sc and fn.endswith(".png"):
            im = Image.open(fp)
            nw = max(1, int(round(im.width * sc)))
            nh = max(1, int(round(im.height * sc)))
            im = im.resize((nw, nh), Image.Resampling.LANCZOS)
            # Keep full RGBA on core gameplay sprite sheets so radial glows & solid art tiles never get alpha banding/black seams
            KEEP_RGBA = {"GJ_GameSheet-hd.png", "GJ_GameSheet02-hd.png"}
            if fn not in KEEP_RGBA:
                if im.mode == "RGBA":
                    r, g, b, a = im.split()
                    a = a.point(lambda v: 0 if v < 4 else (255 if v > 246 else v))
                    im = Image.merge("RGBA", (r, g, b, a))
                    im = im.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
                elif im.mode == "RGB":
                    im = im.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
            im.save(fp, "PNG", optimize=True)
except Exception as e:
    print("WARN sprite optimize skipped:", e)

print("OK dist:", DIST)
print("geo.js bytes:", len(merged.encode("utf-8")))
print("index.html bytes:", len(html.encode("utf-8")))
