"""Extract all 1,207 Geometry Dash 2.2 SD icons + compact plist metadata into assets/icons/."""
import glob
import json
import os
import plistlib
import re
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "reference", "geometry-dash", "assets", "icons")
DST_DIR = os.path.join(ROOT, "assets", "icons")

PREFIXES = ("player_ball", "jetpack", "spider", "player", "robot", "swing", "ship", "bird", "dart")


def parse_nums(s):
    return [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", str(s or ""))]


def pack_frame(fd):
    if not fd:
        return None
    r = parse_nums(fd.get("textureRect"))
    if len(r) < 4:
        return None
    off = parse_nums(fd.get("spriteOffset"))
    ox = off[0] if len(off) >= 1 else 0
    oy = off[1] if len(off) >= 2 else 0
    rot = 1 if fd.get("textureRotated") else 0
    # Use ints where possible for tiny JSON
    def fmt(v):
        iv = int(round(v))
        return iv if abs(v - iv) < 0.01 else round(v, 1)
    return [fmt(r[0]), fmt(r[1]), fmt(r[2]), fmt(r[3]), fmt(ox), fmt(oy), rot]


def main():
    os.makedirs(DST_DIR, exist_ok=True)
    plists = sorted(glob.glob(os.path.join(SRC_DIR, "*.plist")))
    atlas = {}
    copied = 0
    for pl_path in plists:
        bn = os.path.basename(pl_path)
        if bn.endswith("-hd.plist") or bn.endswith("-uhd.plist"):
            continue
        key = bn[:-6]  # e.g. player_459, ship_38, robot_01
        png_src = os.path.join(SRC_DIR, key + ".png")
        if not os.path.exists(png_src):
            continue
        pref = None
        for p in PREFIXES:
            if key.startswith(p + "_") and key[len(p) + 1:].isdigit():
                pref = p
                break
        if not pref:
            continue

        png_dst = os.path.join(DST_DIR, key + ".png")
        if not os.path.exists(png_dst) or os.path.getsize(png_dst) != os.path.getsize(png_src):
            shutil.copy2(png_src, png_dst)
            copied += 1

        try:
            data = plistlib.load(open(pl_path, "rb"))
            frames = data.get("frames", {})
        except Exception:
            continue

        if pref in ("robot", "spider"):
            entry = {}
            for pi, pnum in enumerate(("01", "02", "03", "04"), 1):
                m = pack_frame(frames.get(f"{key}_{pnum}_001.png"))
                s = pack_frame(frames.get(f"{key}_{pnum}_2_001.png"))
                e = pack_frame(frames.get(f"{key}_{pnum}_extra_001.png"))
                g = pack_frame(frames.get(f"{key}_{pnum}_glow_001.png"))
                if m:
                    pe = {"m": m}
                    if s:
                        pe["s"] = s
                    if e:
                        pe["e"] = e
                    if g:
                        pe["g"] = g
                    entry[f"p{pi}"] = pe
            if entry.get("p1"):
                atlas[key] = entry
        else:
            m = pack_frame(frames.get(f"{key}_001.png"))
            s = pack_frame(frames.get(f"{key}_2_001.png"))
            e = pack_frame(frames.get(f"{key}_extra_001.png"))
            g = pack_frame(frames.get(f"{key}_glow_001.png"))
            eb = 0
            if pref == "bird":
                dome = pack_frame(frames.get(f"{key}_3_001.png"))
                if dome:
                    e = dome
                    eb = 1
            if m:
                entry = {"m": m}
                if s:
                    entry["s"] = s
                if e:
                    entry["e"] = e
                    if eb:
                        entry["b"] = 1
                if g:
                    entry["g"] = g
                atlas[key] = entry

    meta_path = os.path.join(DST_DIR, "gd-icons-meta.js")
    js = "window.GD_ICON_ATLAS=" + json.dumps(atlas, separators=(",", ":")) + ";\n"
    with open(meta_path, "w", encoding="utf-8") as f:
        f.write(js)

    print(f"OK icons: {len(atlas)} entries, copied {copied} PNGs, meta={len(js)} bytes")


if __name__ == "__main__":
    main()
