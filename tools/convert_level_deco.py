"""Sinh js/levels/61-levels-deco.js tu 22 level goc (reference/geometry-dash/assets/levels/*.txt).

- Lay bang ID -> sprite cua ObjectToolbox (giai ma lenh AArch64 trong libcocos2dcpp.so).
- Xuat sprite that (block, spike, pit, portal, orb, pad, decoration...) cho tung object.
- Xuat Color Trigger (BG / Ground) de nen doi mau theo vi tri nhu GD goc.
Toa do: x_px = gx * 0.8, y_px = 174 - gy * 0.8 (tam object), 1 block = 24px, sprite -hd scale 0.4.
"""
import base64, zlib, struct, plistlib, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, 'reference', 'geometry-dash')
SPR = os.path.join(ROOT, 'assets', 'sprites')
OUT = os.path.join(ROOT, 'js', 'levels', '61-levels-deco.js')

GROUND_Y = 174
K = 0.8

# ---------- 1. ObjectToolbox id -> frame ----------
def load_toolbox():
    data = open(os.path.join(REF, 'lib', 'arm64-v8a', 'libcocos2dcpp.so'), 'rb').read()
    start, end = 0x7ef958, 0x81d51c
    regs, m = {}, {1: 'square_01_001.png'}
    for off in range(start, end, 4):
        insn = struct.unpack_from('<I', data, off)[0]
        pc = off + 0x100000
        if (insn & 0x9f000000) == 0x90000000:
            rd = insn & 0x1f
            imm = (((insn >> 5) & 0x7ffff) << 2) | ((insn >> 29) & 3)
            if imm & (1 << 20):
                imm -= (1 << 21)
            regs[rd] = (pc & ~0xfff) + (imm << 12)
        elif (insn & 0x9f000000) == 0x10000000:
            rd = insn & 0x1f
            imm = (((insn >> 5) & 0x7ffff) << 2) | ((insn >> 29) & 3)
            if imm & (1 << 20):
                imm -= (1 << 21)
            regs[rd] = pc + imm
        elif (insn & 0xff800000) == 0x91000000:
            rd, rn = insn & 0x1f, (insn >> 5) & 0x1f
            imm12 = ((insn >> 10) & 0xfff) << (12 if ((insn >> 22) & 1) else 0)
            if rn in regs:
                regs[rd] = regs[rn] + imm12
        elif (insn & 0xffe0ffe0) == 0xaa0003e0 or (insn & 0xffe0ffe0) == 0x2a0003e0:
            rd, rm = insn & 0x1f, (insn >> 16) & 0x1f
            if rm in regs:
                regs[rd] = regs[rm]
        elif (insn & 0xffe00000) == 0x52800000:
            regs[insn & 0x1f] = ((insn >> 5) & 0xffff) << (((insn >> 21) & 3) * 16)
        elif (insn & 0xffe00000) == 0x72800000:
            rd = insn & 0x1f
            sh = ((insn >> 21) & 3) * 16
            regs[rd] = (regs.get(rd, 0) & ~(0xffff << sh)) | (((insn >> 5) & 0xffff) << sh)
        elif (insn & 0xfc000000) == 0x94000000:
            if 1 in regs and 2 in regs:
                for k, sva in ((regs[1], regs[2]), (regs[2], regs[1])):
                    so = sva - 0x100000
                    if 0 < k < 5000 and 0 < so < len(data) - 100:
                        z = data.find(b'\x00', so, so + 64)
                        if z > so:
                            s = data[so:z].decode('ascii', 'ignore')
                            if s.endswith('.png') and not s.startswith('edit_') and not s.startswith('_') and not s[0].isdigit():
                                m[k] = s
    m.setdefault(206, 'boost_02_001.png')
    m.setdefault(217, 'spike_02_001.png')
    m.setdefault(218, 'spike_03_001.png')
    m.setdefault(458, 'spike_04_001.png')
    return m

# ---------- 2. Sprite rects ----------
def parse_rect(s):
    n = [int(float(v)) for v in re.findall(r'-?\d+\.?\d*', s)]
    return n

def load_frames():
    frames = {}
    for sheet in ('GJ_GameSheet02-hd', 'GJ_GameSheet-hd', 'PixelSheet_01-hd', 'FireSheet_01-hd'):
        pl = plistlib.load(open(os.path.join(SPR, sheet + '.plist'), 'rb'))['frames']
        for name, f in pl.items():
            r = parse_rect(f['textureRect'])
            o = parse_rect(f.get('spriteOffset', '{0,0}'))
            frames[name] = {'sheet': sheet + '.png', 'x': r[0], 'y': r[1], 'w': r[2], 'h': r[3],
                            'rot': 1 if f.get('textureRotated') else 0, 'ox': o[0], 'oy': o[1]}
    return frames

ALLOW = ('square_', 'plank_', 'spike_', 'iceSpike_', 'pit_', 'rod_', 'd_spikes_', 'd_cloud_', 'd_ball_',
         'chain_', 'd_0', 'd_1', 'd_2', 'd_3', 'd_4', 'd_5', 'd_6', 'd_7', 'd_8', 'd_9', 'd_chain',
         'bump_', 'gravbump', 'ring_0', 'gravring', 'portal_', 'blockOutline_', 'd_wave', 'd_bar_',
         'd_spikeart', 'd_art_', 'd_cartwheel', 'd_cogwheel', 'd_wheel', 'd_spikewheel', 'boost_',
         'd_thorn', 'd_square_', 'd_smallbar', 'd_brick', 'd_spiral', 'd_cross', 'sawblade', 'blade_',
         'blackCogwheel', 'd_link', 'd_pit', 'block00', 'd_block', 'd_zag', 'd_geometric', 'd_circle',
         'd_roundCloud', 'd_artCloud', 'd_spikeWave', 'd_exmark', 'd_arrow', 'd_skull', 'd_heart',
         'd_rotatingSquare', 'persp_outline_', 'lightsquare_01_', 'd_animWave', 'dA_blackSludge',
         'pixelart_', 'checkpoint_d_', 'd_gradient', 'd_grass', 'd_flower', 'd_whiteBlock',
         'd_animLoading', 'block010_', 'plank005_', 'block006_', 'GJBeast', 'd_flashRing_',
         'd_animSquare_', 'd_pixelArt01_', 'd_ringSeg_', 'd_rainbow_', 'triangle_d_')
DENY = ('glow', 'shine')
BLACK_DEFAULT = ('pit_', 'd_spikes_', 'd_ball_', 'd_cloud_', 'd_spikeWave', 'd_thorn',
                 'd_spikewheel', 'd_wave_')

def is_deco(name):
    return name.startswith('d_') or name.startswith('chain_') or name.startswith('rod_')

def default_layer(name):
    if is_deco(name):
        return -1
    if name.startswith(('portal_', 'ring_', 'gravring', 'bump_', 'gravbump', 'boost_')):
        return 5
    return 3

# ---------- 3. Level parsing ----------
def hexc(r, g, b):
    return '#%02x%02x%02x' % (int(r), int(g), int(b))

def parse_header(h):
    bg, gnd = None, None
    bg_id, gnd_id = 1, 1
    init_cols = {}
    parts = h.split(',')
    kv = {parts[i]: parts[i + 1] for i in range(0, len(parts) - 1, 2)}
    def col(s):
        p = s.split('_')
        d = {p[i]: p[i + 1] for i in range(0, len(p) - 1, 2)}
        return d
    if 'kA6' in kv and str(kv['kA6']).isdigit() and int(kv['kA6']) > 0:
        bg_id = int(kv['kA6'])
    if 'kA7' in kv and str(kv['kA7']).isdigit() and int(kv['kA7']) > 0:
        gnd_id = int(kv['kA7'])
    if 'kS29' in kv:
        d = col(kv['kS29']); bg = hexc(d['1'], d['2'], d['3'])
    if 'kS30' in kv:
        d = col(kv['kS30']); gnd = hexc(d['1'], d['2'], d['3'])
    if 'kS38' in kv:
        for ent in kv['kS38'].split('|'):
            d = col(ent)
            ch_id = d.get('6')
            if ch_id and ch_id.lstrip('-').isdigit() and '1' in d and '2' in d and '3' in d:
                c_hex = hexc(d['1'], d['2'], d['3'])
                op = float(d.get('7', 1) or 1)
                bl = 1 if d.get('5') == '1' else 0
                init_cols[int(ch_id)] = (c_hex, op, bl)
                if ch_id == '1000':
                    bg = c_hex
                elif ch_id == '1001':
                    gnd = c_hex
    return bg, gnd, bg_id, gnd_id, init_cols

def main():
    tb = load_toolbox()
    frames = load_frames()
    sprite_list, sprite_idx = [], {}
    levels = []
    total = 0
    for li in range(1, 23):
        raw = open(os.path.join(REF, 'assets', 'levels', '%d.txt' % li), 'rb').read().strip()
        dec = zlib.decompress(base64.urlsafe_b64decode(raw + b'==='), 15 + 32).decode('utf-8', 'ignore')
        parts = dec.split(';')
        bg0, gnd0, bg_id, gnd_id, init_cols = parse_header(parts[0])
        layers = {}
        colors = []
        enters = []
        moves = []
        ch_triggers = []  # (gx, ch_id, hex_color)
        raw_objs = []
        ENTER_IDS = (22, 23, 24, 25, 26, 27, 28, 55, 56, 57, 58, 59)
        for p in parts[1:]:
            if not p.strip():
                continue
            kv = p.split(',')
            d = {kv[i]: kv[i + 1] for i in range(0, len(kv) - 1, 2)}
            try:
                oid = int(d.get('1', 0))
                gx = float(d.get('2', 0)); gy = float(d.get('3', 0))
            except ValueError:
                continue
            if oid in ENTER_IDS:
                enters.append([round(gx * K), oid])
                continue
            if oid == 901:
                try:
                    tg = int(d.get('51', 0) or 0)
                    mdx = round(float(d.get('28', 0) or 0) * K, 1)
                    mdy = round(-float(d.get('29', 0) or 0) * K, 1)
                    mdur = round(float(d.get('10', 0) or 0), 3)
                    meas = int(d.get('30', 0) or 0)
                    if tg > 0:
                        moves.append([round(gx * K), tg, mdx, mdy, mdur, meas])
                except ValueError:
                    pass
                continue
            # Color triggers (BG=1000, GND=1001, Line=1002, 3DL=1003, Obj=1004, Ch 1..999)
            target = None
            if oid == 29: target = 1000
            elif oid == 30: target = 1001
            elif oid == 104: target = 1002
            elif oid == 105: target = 1004
            elif oid == 744: target = 1003
            elif oid == 899:
                try: target = int(d.get('23', 0))
                except ValueError: target = None
            if target is not None:
                try:
                    c = hexc(float(d.get('7', 255)), float(d.get('8', 255)), float(d.get('9', 255)))
                    dur = float(d.get('10', 0) or 0)
                    op = float(d.get('35', 1) or 1)
                    bl = 1 if d.get('17') == '1' else 0
                except ValueError:
                    continue
                if target in (1000, 1001):
                    colors.append([round(gx * K), 0 if target == 1000 else 1, c, round(dur, 2)])
                else:
                    ch_triggers.append((gx, target, (c, op, bl)))
                continue
            name = tb.get(oid)
            if not name or name not in frames:
                continue
            if not name.startswith(ALLOW) or any(x in name for x in DENY):
                continue
            raw_objs.append((gx, gy, name, d))

        ch_triggers.sort(key=lambda t: t[0])
        raw_objs.sort(key=lambda o: o[0])
        cur_cols = dict(init_cols)
        trig_i = 0
        palette, pal_map = [], {}

        for gx, gy, name, d in raw_objs:
            while trig_i < len(ch_triggers) and ch_triggers[trig_i][0] <= gx:
                _, tch, tcol = ch_triggers[trig_i]
                cur_cols[tch] = tcol
                trig_i += 1
            # Portals: ve them mat sau
            names = [name]
            if name.startswith('portal_') and name.endswith('_front_001.png'):
                back = name.replace('_front_', '_back_')
                if back in frames:
                    names = [back, name]
            try:
                rot = int(round(float(d.get('6', 0) or 0))) % 360
                sc = float(d.get('32', 1) or 1)
                layer = int(d['24']) if '24' in d else None
            except ValueError:
                rot, sc, layer = 0, 1.0, None
            fl = (1 if d.get('4') == '1' else 0) | (2 if d.get('5') == '1' else 0)
            ch_s = d.get('21')
            ch_i = int(ch_s) if (ch_s and ch_s.lstrip('-').isdigit()) else 0
            if (ch_s is None and name.startswith(BLACK_DEFAULT)) or ch_i == 1010:
                fl |= 4  # to den tuyen
            elif ch_i > 0:
                c_info = cur_cols.get(ch_i)
                if c_info:
                    c_hex, c_op, c_bl = c_info
                    if c_hex == '#000000' and c_op >= 0.99 and c_bl == 0:
                        fl |= 4
                    elif c_hex != '#ffffff' or c_op < 0.99 or c_bl == 1:
                        p_str = c_hex if (c_op >= 0.99 and c_bl == 0) else ('%s|%.2f|%d' % (c_hex, c_op, c_bl))
                        if p_str not in pal_map:
                            pal_map[p_str] = len(palette) + 1
                            palette.append(p_str)
                        fl |= (pal_map[p_str] << 3)
            g_str = d.get('57', '')
            gids = []
            if g_str and moves:
                for gs in g_str.split('.'):
                    if gs.isdigit() and int(gs) > 0:
                        gids.append(int(gs))
            for nm in names:
                if nm not in sprite_idx:
                    sprite_idx[nm] = len(sprite_list)
                    sprite_list.append(nm)
                lay = layer if layer is not None else default_layer(nm)
                if nm.endswith('_back_001.png'):
                    lay = -1
                x = round(gx * K, 1)
                y = round(GROUND_Y - gy * K, 1)
                layers.setdefault(lay, []).append([x, y, sprite_idx[nm], rot, fl, int(round(sc * 100)), gids])
                total += 1
        segs = []
        g_map = []
        for li_idx, lay in enumerate(sorted(layers.keys())):
            items = sorted(layers[lay], key=lambda a: a[0])
            flat = []
            for obj_idx, it in enumerate(items):
                x, y = it[0], it[1]
                flat.extend([int(x) if x == int(x) else x, int(y) if y == int(y) else y, it[2], it[3], it[4], it[5]])
                if it[6]:
                    g_map.append([li_idx, obj_idx] + it[6])
            segs.append(flat)
        colors.sort(key=lambda c: c[0])
        enters.sort(key=lambda e: e[0])
        moves.sort(key=lambda m: m[0])
        levels.append({
            'bg': bg0 or '#287dff',
            'gnd': gnd0 or '#0066ff',
            'bgTex': 'game_bg_%02d_001.png' % bg_id,
            'gndTex': 'groundSquare_%02d_001.png' % gnd_id,
            'palette': palette,
            'colors': colors,
            'enters': enters,
            'moves': moves,
            'gMap': g_map,
            'layers': segs
        })
    sprites = {}
    sheet_map = {'GJ_GameSheet-hd.png': 0, 'GJ_GameSheet02-hd.png': 1, 'PixelSheet_01-hd.png': 2, 'FireSheet_01-hd.png': 3}
    for nm in sprite_list:
        f = frames[nm]
        sprites[nm] = [sheet_map.get(f['sheet'], 0), f['x'], f['y'], f['w'], f['h'], f['rot'], f['ox'], f['oy']]
    out = {'sheets': ['GJ_GameSheet-hd.png', 'GJ_GameSheet02-hd.png', 'PixelSheet_01-hd.png', 'FireSheet_01-hd.png'], 'names': sprite_list,
           'sprites': [sprites[n] for n in sprite_list], 'levels': levels}
    js = '/* Sprite + decoration + color triggers cua 22 level goc (sinh boi tools/convert_level_deco.py) */\n'
    js += 'window.LEVEL_DECO = ' + json.dumps(out, separators=(',', ':')) + ';\n'
    open(OUT, 'w', encoding='utf-8').write(js)
    print('sprites:', len(sprite_list), 'objects:', total, 'bytes:', len(js))

if __name__ == '__main__':
    main()
