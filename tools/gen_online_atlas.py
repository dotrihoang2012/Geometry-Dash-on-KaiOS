"""Generate lazy-loaded assets/levels/gd-online-atlas.js with ALL ObjectToolbox sprites
+ detail/secondary color sprites (*_color_001.png / *_2_001.png) + portal back sprites
from GJ_GameSheet-hd, GJ_GameSheet02-hd, PixelSheet_01-hd, FireSheet_01-hd.
"""
import json
import os
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import convert_level_deco as cld

OUT = os.path.join(ROOT, 'assets', 'levels', 'gd-online-atlas.js')

SHEET_MAP = {
    'GJ_GameSheet-hd.png': 0,
    'GJ_GameSheet02-hd.png': 1,
    'PixelSheet_01-hd.png': 2,
    'FireSheet_01-hd.png': 3,
    'GJ_ParticleSheet-hd.png': 4,
}

BLACK_PREFIXES = (
    'pit_', 'd_spikes_', 'd_ball_', 'd_cloud_', 'd_spikeWave',
    'd_thorn', 'd_spikewheel', 'd_wave_'
)
FRONT_PREFIXES = (
    'portal_', 'ring_', 'gravring', 'bump_', 'gravbump', 'boost_', 'dashRing_'
)
SPIN_PREFIXES = (
    'blade_', 'lightBlade_', 'sawblade', 'd_cogwheel', 'd_wheel',
    'd_cartwheel', 'd_spikewheel', 'd_rotatingBall', 'd_rotatingSquare', 'blackCogwheel'
)
PULSE_PREFIXES = (
    'ring_', 'gravring', 'dashRing_', 'd_circle_', 'd_ball_', 'd_flashRing_'
)


def _load_exact_toolbox(frames):
    """Exact AArch64 decode of ObjectToolbox::init() from libcocos2dcpp.so (4,093/4,093 IDs).
    Tracks 64-bit STR X / LDR X string-pointer spills and both std::map insertion helpers
    (0x8ef514 via X2 stack slot & 0x8ef63c via [X29, #0x160]).
    """
    data = open(os.path.join(cld.REF, 'lib', 'arm64-v8a', 'libcocos2dcpp.so'), 'rb').read()
    start, end = 0x7ef958, 0x81d51c
    regs = {}
    stack_w = {}
    stack_x = {}
    pending_id = None
    exact = {
        1: 'square_01_001.png',
        88: 'sawblade_01_001.png',
        89: 'sawblade_02_001.png',
        98: 'sawblade_03_001.png',
    }

    def read_str(v):
        if not isinstance(v, int):
            return ''
        so = v - 0x100000
        if 0 < so < len(data) - 64:
            z = data.find(b'\x00', so, so + 64)
            if z > so:
                return data[so:z].decode('ascii', 'ignore')
        return ''

    for off in range(start, end, 4):
        insn = struct.unpack_from('<I', data, off)[0]
        pc = off + 0x100000
        if (insn & 0x9f000000) == 0x90000000:  # ADRP
            rd = insn & 0x1f
            imm = (((insn >> 5) & 0x7ffff) << 2) | ((insn >> 29) & 3)
            if imm & (1 << 20):
                imm -= (1 << 21)
            regs[rd] = (pc & ~0xfff) + (imm << 12)
        elif (insn & 0xff800000) == 0x91000000:  # ADD imm
            rd, rn = insn & 0x1f, (insn >> 5) & 0x1f
            imm12 = ((insn >> 10) & 0xfff) << (12 if ((insn >> 22) & 1) else 0)
            if rn in regs and isinstance(regs[rn], int):
                regs[rd] = regs[rn] + imm12
            else:
                regs[rd] = ('slot', rn, imm12)
        elif (insn & 0xffe0ffe0) in (0xaa0003e0, 0x2a0003e0):  # MOV reg
            rd, rm = insn & 0x1f, (insn >> 16) & 0x1f
            regs[rd] = 0 if rm == 31 else regs.get(rm, ('reg', rm))
        elif (insn & 0xffe00000) in (0x52800000, 0xd2800000):  # MOVZ W/X
            rd = insn & 0x1f
            regs[rd] = ((insn >> 5) & 0xffff) << (((insn >> 21) & 3) * 16)
        elif (insn & 0xffe00000) in (0x72800000, 0xf2800000):  # MOVK W/X
            rd = insn & 0x1f
            sh = ((insn >> 21) & 3) * 16
            prev = regs.get(rd, 0) if isinstance(regs.get(rd), int) else 0
            regs[rd] = (prev & ~(0xffff << sh)) | (((insn >> 5) & 0xffff) << sh)
        elif (insn & 0xffc00000) == 0xb9000000:  # STR W
            rt, rn, imm = insn & 0x1f, (insn >> 5) & 0x1f, ((insn >> 10) & 0xfff) * 4
            v = 0 if rt == 31 else regs.get(rt, 0)
            if isinstance(v, int):
                stack_w[(rn, imm)] = v
        elif (insn & 0xffc00000) == 0xb9400000:  # LDR W
            rt, rn, imm = insn & 0x1f, (insn >> 5) & 0x1f, ((insn >> 10) & 0xfff) * 4
            if (rn, imm) in stack_w:
                regs[rt] = stack_w[(rn, imm)]
        elif (insn & 0xffc00000) == 0xf9000000:  # STR X
            rt, rn, imm = insn & 0x1f, (insn >> 5) & 0x1f, ((insn >> 10) & 0xfff) * 8
            v = 0 if rt == 31 else regs.get(rt, 0)
            if isinstance(v, int):
                stack_x[(rn, imm)] = v
        elif (insn & 0xffc00000) == 0xf9400000:  # LDR X
            rt, rn, imm = insn & 0x1f, (insn >> 5) & 0x1f, ((insn >> 10) & 0xfff) * 8
            if (rn, imm) in stack_x:
                regs[rt] = stack_x[(rn, imm)]
            else:
                regs[rt] = ('mem', rn, imm)
        elif (insn & 0xfc000000) == 0x94000000:  # BL
            imm26 = insn & 0x3ffffff
            if imm26 & (1 << 25):
                imm26 -= (1 << 26)
            tgt = pc + (imm26 << 2)
            if tgt == 0x8ef63c:
                pending_id = stack_w.get((29, 0x160))
            elif tgt == 0x8ef514:
                x2 = regs.get(2)
                if isinstance(x2, tuple) and x2[0] == 'slot':
                    pending_id = stack_w.get((x2[1], x2[2]))
                else:
                    pending_id = stack_w.get((19, 0x20))
            elif tgt == 0xe1798c and pending_id is not None:
                s = read_str(regs.get(1, 0))
                if s and s.endswith('.png') and not s.startswith('edit_') and not s.startswith('_') and s != 'emptyFrame.png' and s in frames:
                    exact[pending_id] = s
                elif s and (s.startswith('edit_') or s.startswith('invis_') or s == 'emptyFrame.png'):
                    # Preserve explicit edit_/invis_ marker so stale tb1 fallback cannot override it
                    exact[pending_id] = s
                pending_id = None
            elif tgt == 0xdcd358:
                regs[0] = ('heap', off)
    exact[1] = 'square_01_001.png'
    exact[88] = 'sawblade_01_001.png'
    exact[89] = 'sawblade_02_001.png'
    exact[98] = 'sawblade_03_001.png'
    return exact


# Exact ObjectToolbox::perspectiveBlockFrame(int) ranges from libcocos2dcpp.so (0x7ef15c)
PERSP_RANGES = (
    (515, 523, 'persp_blockb'),
    (524, 532, 'persp_blockc'),
    (533, 541, 'persp_blockd'),
    (542, 550, 'persp_blocke'),
    (551, 559, 'persp_blockf'),
    (560, 568, 'persp_blockg'),
    (569, 577, 'persp_blockh'),
    (578, 586, 'persp_lblock01'),
    (587, 595, 'persp_lblock02'),
    (596, 604, 'persp_lblock03'),
    (605, 613, 'persp_lblock04'),
    (614, 622, 'persp_lblock05'),
    (623, 631, 'persp_block001'),
    (632, 640, 'persp_block002'),
    (943, 951, 'persp_block005'),
    (980, 988, 'persp_block007'),
    (1024, 1032, 'persp_block005b'),
    (1063, 1071, 'persp_block009'),
    (1552, 1560, 'persp_block011'),
)
# Mapping from 3D piece index (0..8 matching persp_outline_01..09) -> fill piece number (_01.._05)
PERSP_PIECE_NUM = (1, 1, 1, 3, 3, 3, 2, 5, 4)


def _persp_fill_frame(oid, frames):
    if oid == 902:
        return 'persp_lblock01_06_001.png' if 'persp_lblock01_06_001.png' in frames else None
    for lo, hi, pref in PERSP_RANGES:
        if lo <= oid <= hi:
            idx = oid - lo
            pnum = PERSP_PIECE_NUM[idx]
            cand = f'{pref}_0{pnum}_001.png'
            if cand in frames:
                return cand
            cand1 = f'{pref}_01_001.png'
            if cand1 in frames:
                return cand1
    return None


def main():
    frames = cld.load_frames()
    # Also load GD 2.2 GJ_ParticleSheet-hd (213 particle/shape art objects IDs 3801..4013)
    import plistlib
    ps_pl = os.path.join(cld.SPR, 'GJ_ParticleSheet-hd.plist')
    if os.path.exists(ps_pl):
        pl = plistlib.load(open(ps_pl, 'rb'))['frames']
        for pname, pf in pl.items():
            r = cld.parse_rect(pf['textureRect'])
            o = cld.parse_rect(pf.get('spriteOffset', '{0,0}'))
            frames[pname] = {
                'sheet': 'GJ_ParticleSheet-hd.png',
                'x': r[0], 'y': r[1], 'w': r[2], 'h': r[3],
                'rot': 1 if pf.get('textureRotated') else 0,
                'ox': o[0], 'oy': o[1]
            }
    tb = cld.load_toolbox()
    tb.update(_load_exact_toolbox(frames))

    # Extra known GD 1.0-2.1 core gameplay & art object IDs
    EXTRA_OIDS = {
        8: 'spike_01_001.png',
        9: 'spike_01_001.png',
        10: 'portal_01_front_001.png',
        11: 'portal_02_front_001.png',
        12: 'portal_03_front_001.png',
        13: 'portal_04_front_001.png',
        35: 'bump_01_001.png',
        36: 'ring_01_001.png',
        39: 'spike_02_001.png',
        47: 'portal_07_front_001.png',
        67: 'gravbump_01_001.png',
        84: 'gravring_01_001.png',
        99: 'portal_08_front_001.png',
        101: 'portal_09_front_001.png',
        103: 'spike_02_001.png',
        111: 'portal_10_front_001.png',
        135: 'spike_02_001.png',
        140: 'bump_02_001.png',
        141: 'ring_02_001.png',
        200: 'boost_01_001.png',
        201: 'boost_02_001.png',
        202: 'boost_03_001.png',
        203: 'boost_04_001.png',
        216: 'colorSpike_01_001.png',
        217: 'colorSpike_02_001.png',
        218: 'colorSpike_03_001.png',
        458: 'spike_04_001.png',
        660: 'portal_13_front_001.png',
        720: 'pit_07_2_001.png',
        745: 'portal_14_front_001.png',
        1022: 'gravJumpRing_01_001.png',
        1331: 'portal_17_front_001.png',
        1332: 'bump_03_001.png',
        1333: 'ring_03_001.png',
        1334: 'boost_05_001.png',
        1764: 'd_ball_01_001.png',
        1765: 'd_circle_01_001.png',
        1766: 'd_roundCloud_01_001.png',
        1767: 'd_roundCloud_02_001.png',
        1768: 'd_roundCloud_03_001.png',
    }
    for k, v in EXTRA_OIDS.items():
        if k not in tb or tb[k] not in frames:
            tb[k] = v

    sprites = []
    sp_idx = {}

    def add_sprite(fname):
        if fname in sp_idx:
            return sp_idx[fname]
        f = frames.get(fname)
        if not f:
            return None
        idx = len(sprites)
        sp_idx[fname] = idx
        sprites.append([
            SHEET_MAP.get(f['sheet'], 0),
            f['x'], f['y'], f['w'], f['h'],
            f['rot'], f['ox'], f['oy']
        ])
        return idx

    id_map = {}
    detail_map = {}
    portal_back = {}
    black_set = {}
    deco_set = {}
    front_set = {}
    spin_set = {}
    pulse_set = {}
    glow_set = {}
    sym_set = {}

    SYM_2 = ('sawblade_01_001.png', 'd_wheel_01_001.png')
    SYM_4 = (
        'd_cogwheel_01_001.png', 'blackCogwheel_01_001.png', 'blackCogwheel_01_color_001.png',
        'blade_01_001.png', 'blade_b_01_001.png', 'darkblade_01_001.png',
        'd_cartwheel_01_001.png', 'd_spikewheel_01_001.png'
    )

    INVIS_OIDS = {
        29, 30, 31, 32, 33, 104, 105, 221, 717, 718, 743, 744,
        899, 901, 914, 1006, 1007, 1049, 1268, 1346, 1347, 1520,
        1585, 1595, 1611, 1612, 1613, 1616, 1755, 1811, 1812, 1813,
        1814, 1815, 1816, 1817, 1818, 1819, 1829, 1830, 1859
    }

    for oid, fname in sorted(tb.items()):
        if oid in INVIS_OIDS or fname not in frames:
            continue
        low = fname.lower()
        if low.startswith('invis_') or low.startswith('edit_') or fname == 'emptyFrame.png':
            continue
        # 3D filled perspective blocks (515..640, 902, 943..951, 980..988, 1024..1032, 1063..1071, 1552..1560):
        # Use dedicated fill sprite entry as base (colored by k21) and persp_outline_* as detail (colored by 3DL/k22),
        # keeping 506..514 pure outline-only lines with NO fill!
        pfill = _persp_fill_frame(oid, frames)
        if pfill and fname.startswith('persp_outline_'):
            out_si = add_sprite(fname)
            pf = frames[pfill]
            pf_key = pfill + '|' + fname
            if pf_key in sp_idx:
                si = sp_idx[pf_key]
            else:
                si = len(sprites)
                sp_idx[pf_key] = si
                sprites.append([
                    SHEET_MAP.get(pf['sheet'], 0),
                    pf['x'], pf['y'], pf['w'], pf['h'],
                    pf['rot'], pf['ox'], pf['oy']
                ])
            id_map[str(oid)] = si
            if out_si is not None:
                detail_map[str(si)] = out_si
            continue
        is_glow = ('glow' in low or 'shine' in low or 'd_gradient' in low)
        si = add_sprite(fname)
        if si is None:
            continue
        id_map[str(oid)] = si

        if is_glow:
            glow_set[str(si)] = 1
        if fname in SYM_2:
            sym_set[str(si)] = 2
        elif fname in SYM_4:
            sym_set[str(si)] = 4
        if fname.startswith(BLACK_PREFIXES) and oid not in (1764, 1765, 1766, 1767, 1768):
            black_set[str(si)] = 1
        if fname.startswith(('d_', 'chain_', 'rod_')):
            deco_set[str(si)] = 1
        if fname.startswith(FRONT_PREFIXES):
            front_set[str(si)] = 1
        if fname.startswith(SPIN_PREFIXES):
            spin_set[str(si)] = 1
        if fname.startswith(PULSE_PREFIXES) and oid not in (1764, 1765, 1766, 1767, 1768):
            pulse_set[str(si)] = 1

        # Portal back sprite
        if fname.startswith('portal_') and fname.endswith('_front_001.png'):
            bk = fname.replace('_front_', '_back_')
            if bk in frames:
                bki = add_sprite(bk)
                if bki is not None:
                    portal_back[str(si)] = bki

        # Detail / secondary color sprite (*_color_001.png or *_2_001.png)
        if '_color_' not in fname:
            c1 = fname.replace('_001.png', '_color_001.png')
            c2 = fname.replace('_001.png', '_2_001.png')
            det = c1 if c1 in frames else (c2 if c2 in frames else None)
            if det and 'glow' not in det.lower():
                di = add_sprite(det)
                if di is not None:
                    detail_map[str(si)] = di

    # GD 2.1 Radial Glow Circles (1886=medium 80x80, 1887=small 40x40, 1888=large 120x120):
    # 4 quarter-circle convex radial gradients rotated 0/90/180/270 deg around center (symSet=4)
    for r_oid, q_name in (
        (1886, 'd_gradient_02_001.png'),
        (1887, 'd_gradient_b_02_001.png'),
        (1888, 'd_gradient_c_02_001.png'),
    ):
        qf = frames.get(q_name)
        if qf:
            rsi = len(sprites)
            sprites.append([
                SHEET_MAP.get(qf['sheet'], 0),
                qf['x'], qf['y'], qf['w'], qf['h'],
                qf['rot'], -int(qf['w'] // 2), int(qf['h'] // 2)
            ])
            id_map[str(r_oid)] = rsi
            glow_set[str(rsi)] = 1
            deco_set[str(rsi)] = 1
            sym_set[str(rsi)] = 4

    payload = {
        'sprites': sprites,
        'idMap': id_map,
        'detailMap': detail_map,
        'portalBack': portal_back,
        'blackSet': black_set,
        'decoSet': deco_set,
        'frontSet': front_set,
        'spinSet': spin_set,
        'pulseSet': pulse_set,
        'glowSet': glow_set,
        'symSet': sym_set,
    }
    js = '/* Full GD ObjectToolbox + Detail Sprite Atlas for Online Levels */\n'
    js += 'window.GD_ONLINE_ATLAS=' + json.dumps(payload, separators=(',', ':')) + ';\n'
    open(OUT, 'w', encoding='utf-8').write(js)
    print('sprites:', len(sprites), 'idMap:', len(id_map), 'detailMap:', len(detail_map),
          'portalBack:', len(portal_back), 'bytes:', len(js))


if __name__ == '__main__':
    main()
