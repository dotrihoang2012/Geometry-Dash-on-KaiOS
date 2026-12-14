"""Convert official GD 2.2 Tower Platformer levels (5001..5004.txt) with ALL real PNG sprites,
kS38 color channels, FireSheet frame-by-frame animations, and text labels -> assets/levels/tower_1..4.js."""
import base64, zlib, json, os, sys, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import convert_level_deco as cld

REF_LVL = os.path.join(ROOT, 'reference', 'geometry-dash', 'assets', 'levels')
OUT_DIR = os.path.join(ROOT, 'assets', 'levels')

K = 0.8  # 30 GD units -> 24 px
SHEETS = ['GJ_GameSheet-hd.png', 'GJ_GameSheet02-hd.png', 'PixelSheet_01-hd.png', 'FireSheet_01-hd.png']
SHEET_IDX = {s: i for i, s in enumerate(SHEETS)}

SOLID_IDS = {1, 2, 3, 4, 5, 6, 7, 40, 83, 1964}
SPIKE_IDS = {8, 39, 103, 217, 218, 392, 458, 1705, 1706, 1707, 1708, 1709, 1710}
PAD_MAP = {35: 0, 140: 1, 1332: 2, 67: 3}
ORB_MAP = {36: 0, 141: 1, 1333: 2, 84: 3, 1022: 4}
COIN_IDS = {1329, 1614, 142}

NAMES = ['The Tower', 'The Sewers', 'The Cellar', 'The Secret Hollow']

print('Loading ObjectToolbox & sprite frames...')
TB = cld.load_toolbox()
FRAMES = cld.load_frames()

# Build animation sequence map for FireSheet_01-hd.png (e.g. foo_001.png -> [foo_001.png, foo_002.png, ...])
ANIM_SEQ = {}
for fname, finfo in FRAMES.items():
    if finfo['sheet'] == 'FireSheet_01-hd.png' and fname.endswith('_001.png'):
        prefix = fname[:-7]
        seq = [fname]
        for n in range(2, 24):
            nxt = f'{prefix}{n:03d}.png'
            if nxt in FRAMES:
                seq.append(nxt)
            else:
                break
        if len(seq) > 1:
            ANIM_SEQ[fname] = seq

def decode_level(lid):
    raw = open(os.path.join(REF_LVL, f'{lid}.txt'), 'rb').read().strip()
    raw = raw.replace(b'-', b'+').replace(b'_', b'/')
    raw += b'=' * ((-len(raw)) % 4)
    return zlib.decompress(base64.b64decode(raw), 16 + zlib.MAX_WBITS).decode('utf-8', 'ignore')

def parse_colors(hdr_str):
    hdr = hdr_str.split(',')
    hd = {hdr[i]: hdr[i+1] for i in range(0, len(hdr)-1, 2)}
    k38 = hd.get('kS38', '')
    cols = {}
    for entry in k38.split('|'):
        if not entry:
            continue
        ek = entry.split('_')
        ed = {ek[i]: ek[i+1] for i in range(0, len(ek)-1, 2)}
        cid = int(ed.get('6', 0))
        r = max(0, min(255, int(float(ed.get('1', 255)))))
        g = max(0, min(255, int(float(ed.get('2', 255)))))
        b = max(0, min(255, int(float(ed.get('3', 255)))))
        a = max(0.0, min(1.0, float(ed.get('7', 1.0))))
        bl = 1 if int(ed.get('5', 0)) else 0
        cols[cid] = (f'#{r:02x}{g:02x}{b:02x}', round(a, 2), bl)
    return cols

def convert_one(idx, lid):
    dec = decode_level(lid)
    parts = dec.split(';')
    cols = parse_colors(parts[0])
    bg_hex = cols.get(1000, ('#140822', 1.0, 0))[0]

    blocks = []
    hazards = []
    pads = []
    orbs = []
    cps = []
    coins = []
    texts = []
    goal = None

    sp_map = {}
    sprites = []
    anim_map = {}
    pal_map = {}
    palette = []

    def get_sp_idx(sname):
        if sname in sp_map:
            return sp_map[sname]
        f = FRAMES[sname]
        si = len(sprites)
        sp_map[sname] = si
        sprites.append([SHEET_IDX[f['sheet']], f['x'], f['y'], f['w'], f['h'], f['rot'], f['ox'], f['oy']])
        return si

    def get_pal_idx(cid):
        if cid not in cols:
            return 0
        hx, al, bl = cols[cid]
        if hx == '#ffffff' and al >= 0.99 and bl == 0:
            return 0
        key = f'{hx}|{al}|{bl}'
        if key in pal_map:
            return pal_map[key]
        pi = len(palette) + 1
        pal_map[key] = pi
        palette.append(key)
        return pi

    raw_deco = []  # (zOrder, x, [x, y, si, rot, fl, scX, scY, palIdx])

    for o in parts[1:]:
        if not o:
            continue
        kv = o.split(',')
        d = {kv[i]: kv[i+1] for i in range(0, len(kv)-1, 2)}
        if '1' not in d or '2' not in d or '3' not in d:
            continue
        oid = int(d['1'])
        gx = float(d['2'])
        gy = float(d['3'])
        sc = float(d.get('32', 1.0))
        sx = float(d.get('128', sc))
        sy = float(d.get('129', sc))
        rot = int(round(float(d.get('6', 0))))
        fx = 1 if d.get('4') == '1' else 0
        fy = 1 if d.get('5') == '1' else 0
        hide = (d.get('135') == '1')
        cid = int(d.get('21', 0)) if '21' in d else (int(d.get('22', 0)) if '22' in d else 0)
        z_order = int(float(d.get('25', 0))) if '25' in d else 0
        z_layer = int(float(d.get('24', 0))) if '24' in d else 0

        cx = gx * K
        cy = -gy * K

        # 1. Collision & gameplay entities (always extracted even if hidden)
        if oid in SOLID_IDS:
            w = round(24.0 * abs(sx), 1)
            h = round((12.0 if oid == 40 else 24.0) * abs(sy), 1)
            blocks.append([round(cx - w / 2, 1), round(cy - h / 2, 1), w, h])
        elif oid in SPIKE_IDS:
            w = round((15.0 if oid in (392, 458, 103, 217, 218) else 20.0) * abs(sx), 1)
            h = round((14.0 if oid in (392, 458, 103, 217, 218) else 20.0) * abs(sy), 1)
            hazards.append([round(cx - w / 2, 1), round(cy - h / 2, 1), w, h, rot])
        elif oid in PAD_MAP:
            pads.append([round(cx - 10, 1), round(cy + 4, 1), PAD_MAP[oid]])
        elif oid in ORB_MAP:
            orbs.append([round(cx, 1), round(cy, 1), ORB_MAP[oid]])
        elif oid == 2063:
            cps.append([round(cx, 1), round(cy, 1)])
        elif oid in COIN_IDS:
            coins.append([round(cx, 1), round(cy, 1)])
        elif oid == 3600:
            goal = [round(cx, 1), round(cy, 1)]
        elif oid == 914 and '31' in d and not hide:
            try:
                raw_t = d['31'].replace('-', '+').replace('_', '/')
                raw_t += '=' * ((-len(raw_t)) % 4)
                t_str = base64.b64decode(raw_t).decode('utf-8', 'ignore').strip()
                if t_str:
                    texts.append([round(cx, 1), round(cy, 1), t_str, get_pal_idx(cid), round(abs(sc), 2)])
            except Exception:
                pass

        # 2. Real visual PNG sprite
        if hide:
            continue
        if cid in cols and cols[cid][1] <= 0.02:
            continue
        sname = TB.get(oid)
        if not sname or sname not in FRAMES:
            continue
        # Skip huge full-screen gradient fogs that slow down KaiOS fillrate
        if sname.startswith('d_gradient_') and abs(sx) * abs(sy) > 12:
            continue

        si = get_sp_idx(sname)
        if sname in ANIM_SEQ and str(si) not in anim_map:
            anim_map[str(si)] = [get_sp_idx(fn) for fn in ANIM_SEQ[sname]]

        pal_idx = get_pal_idx(cid)
        fl = fx | (fy << 1)
        z_key = z_layer * 1000 + z_order
        raw_deco.append((z_key, round(cx, 1), [round(cx, 1), round(cy, 1), si, rot, fl, int(round(abs(sx) * 100)), int(round(abs(sy) * 100)), pal_idx]))

    blocks.sort(key=lambda b: (b[0], b[1]))
    hazards.sort(key=lambda h: (h[0], h[1]))

    # Bucket deco into 3 z-bands (bg < 0, mid 0..3, fg > 3), each sorted by X for fast binary search
    bg_layer, mid_layer, fg_layer = [], [], []
    for zk, cx_v, item in raw_deco:
        if zk < 0:
            bg_layer.append(item)
        elif zk <= 3000:
            mid_layer.append(item)
        else:
            fg_layer.append(item)
    bg_layer.sort(key=lambda a: a[0])
    mid_layer.sort(key=lambda a: a[0])
    fg_layer.sort(key=lambda a: a[0])

    # Flatten layers for compact JS & fast iteration (stride 8)
    def flatten(lst):
        out = []
        for a in lst:
            out.extend(a)
        return out

    start = [28.0, -118.0]
    near = [b for b in blocks if -10 <= b[0] <= 120]
    if near:
        near.sort(key=lambda b: (abs(b[0] - 24), b[1]))
        b0 = near[0]
        start = [round(b0[0] + 4, 1), round(b0[1] - 22, 1)]

    if not goal and blocks:
        last_b = max(blocks, key=lambda b: b[0])
        goal = [round(last_b[0], 1), round(last_b[1] - 18, 1)]

    out_obj = {
        'id': lid,
        'name': NAMES[idx],
        'bg': bg_hex,
        'sheets': SHEETS,
        'sprites': sprites,
        'anims': anim_map,
        'palette': palette,
        'layers': [flatten(bg_layer), flatten(mid_layer), flatten(fg_layer)],
        'texts': texts,
        'start': start,
        'goal': goal or [2400, -100],
        'blocks': blocks,
        'hazards': hazards,
        'pads': pads,
        'orbs': orbs,
        'cps': cps,
        'coins': coins
    }
    js = f'window.__GD_LOAD_TOWER&&window.__GD_LOAD_TOWER({idx},{json.dumps(out_obj, separators=(",", ":"))});'
    out_path = os.path.join(OUT_DIR, f'tower_{idx+1}.js')
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(js)
    print(f'tower_{idx+1}.js ({NAMES[idx]}): {len(raw_deco)} real sprites ({len(sprites)} unique, {len(anim_map)} anims), {len(palette)} colors, {len(texts)} texts, {len(js)//1024} KB')

for i, lid in enumerate([5001, 5002, 5003, 5004]):
    convert_one(i, lid)
