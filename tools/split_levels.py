"""Split 60-levels-official.js and 61-levels-deco.js into per-level lazy chunks
assets/levels/lvl_1.js .. lvl_22.js + lightweight js/levels/60-levels-meta.js.
"""
import base64
import json
import os
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'assets', 'levels')
META_OUT = os.path.join(ROOT, 'js', 'levels', '60-levels-meta.js')
REF_LVLS = os.path.join(ROOT, 'reference', 'geometry-dash', 'assets', 'levels')


SLOPE_1X1 = {
    664, 665, 681, 682, 683, 684, 703, 707, 713, 715, 730, 732,
    762, 826, 827, 877, 1014, 1033, 1037, 1041, 1043, 1187, 1338,
}
SLOPE_2X1 = {
    666, 704, 706, 708, 709, 710, 711, 712, 714, 716, 731, 733,
    763, 878, 1015, 1034, 1038, 1042, 1044, 1188, 1339,
}


def load_phys_extra(lvl_num):
    """Map rounded (x_px, y_px) -> [gid...] and extract solid slope objects from raw GD level."""
    path = os.path.join(REF_LVLS, '%d.txt' % lvl_num)
    if not os.path.exists(path):
        return {}, []
    raw = open(path, 'rb').read().strip()
    dec = zlib.decompress(base64.urlsafe_b64decode(raw + b'==='), 15 + 32).decode('utf-8', 'ignore')
    gmap = {}
    slopes = []
    seen_slopes = set()
    for p in dec.split(';')[1:]:
        if not p.strip():
            continue
        kv = p.split(',')
        d = {kv[i]: kv[i + 1] for i in range(0, len(kv) - 1, 2)}
        try:
            oid = int(d.get('1', 0) or 0)
            cx_f = float(d.get('2', 0) or 0) * 0.8
            cy_f = 174.0 - float(d.get('3', 0) or 0) * 0.8
        except ValueError:
            continue

        gs = d.get('57', '')
        gids = [int(g) for g in gs.split('.') if g.isdigit() and int(g) > 0] if gs else []
        if gids:
            gmap[(round(cx_f), round(cy_f))] = gids

        if oid in SLOPE_1X1 or oid in SLOPE_2X1:
            try:
                rot = int(round(float(d.get('6', 0) or 0))) % 360
                sc = float(d.get('32', 1) or 1)
            except ValueError:
                rot, sc = 0, 1.0
            if rot % 90 != 0:
                continue
            w0 = (48.0 if oid in SLOPE_2X1 else 24.0) * sc
            h0 = 24.0 * sc
            w = h0 if (rot in (90, 270)) else w0
            h = w0 if (rot in (90, 270)) else h0
            lx = -1 if d.get('4') == '1' else 1
            ly = -1 if d.get('5') == '1' else 1
            if rot == 0:
                rx, ry = lx, ly
            elif rot == 90:
                rx, ry = -ly, lx
            elif rot == 180:
                rx, ry = -lx, -ly
            else:
                rx, ry = ly, -lx
            # orient: 0=bottom-right(/), 1=bottom-left(\), 2=top-right(\ ceil), 3=top-left(/ ceil)
            orient = (0 if rx > 0 else 1) + (0 if ry > 0 else 2)
            sx = round(cx_f - w * 0.5, 1)
            sy = round(cy_f - h * 0.5, 1)
            sw = round(w, 1)
            sh = round(h, 1)
            skey = (round(sx), round(sy), round(sw), round(sh), orient)
            if skey in seen_slopes:
                continue
            seen_slopes.add(skey)
            sobj = [9, sx, sy, sw, sh, orient]
            if gids:
                sobj.append(gids)
            slopes.append(sobj)
    return gmap, slopes


def extract_json(path):
    txt = open(path, 'r', encoding='utf-8').read()
    eq = txt.find('=')
    s = txt[eq + 1:].strip()
    if s.endswith(';'):
        s = s[:-1].strip()
    return json.loads(s)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    official = extract_json(os.path.join(ROOT, 'js', 'levels', '60-levels-official.js'))
    deco = extract_json(os.path.join(ROOT, 'js', 'levels', '61-levels-deco.js'))

    meta_levels = []
    deco_levels = deco.get('levels', [])

    for i, lv in enumerate(official):
        lv_meta = {k: v for k, v in lv.items() if k != 'objects'}
        meta_levels.append(lv_meta)

        objs = lv.get('objects', [])
        dc = deco_levels[i] if i < len(deco_levels) else None
        gmap, slopes = load_phys_extra(i + 1)
        if dc and dc.get('moves') and gmap:
            new_objs = []
            for o in objs:
                cx = round(o[1] + o[3] * 0.5)
                cy = round(o[2] + o[4] * 0.5)
                gids = gmap.get((cx, cy))
                if not gids:
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            gids = gmap.get((cx + dx, cy + dy))
                            if gids:
                                break
                        if gids:
                            break
                if gids and len(o) == 6:
                    new_objs.append(list(o) + [gids])
                else:
                    new_objs.append(o)
            objs = new_objs
        if slopes:
            objs = list(objs) + slopes
            objs.sort(key=lambda o: o[1])

        payload = {
            'objects': objs,
            'deco': dc
        }
        chunk_path = os.path.join(OUT_DIR, 'lvl_%d.js' % (i + 1))
        chunk_js = 'window.__GD_LOAD_LEVEL&&window.__GD_LOAD_LEVEL(%d,%s);\n' % (
            i, json.dumps(payload, separators=(',', ':'))
        )
        open(chunk_path, 'w', encoding='utf-8').write(chunk_js)

    deco_meta = {
        'sheets': deco.get('sheets', []),
        'names': deco.get('names', []),
        'sprites': deco.get('sprites', []),
        'levels': []
    }
    meta_js = (
        '/* Lightweight metadata only (objects & deco lazy-loaded from assets/levels/lvl_*.js) */\n'
        'window.OFFICIAL_LEVELS=' + json.dumps(meta_levels, separators=(',', ':')) + ';\n'
        'window.LEVEL_DECO=' + json.dumps(deco_meta, separators=(',', ':')) + ';\n'
    )
    open(META_OUT, 'w', encoding='utf-8').write(meta_js)
    print('Split %d levels into %s' % (len(official), OUT_DIR))
    print('60-levels-meta.js bytes:', len(meta_js.encode('utf-8')))


if __name__ == '__main__':
    main()
