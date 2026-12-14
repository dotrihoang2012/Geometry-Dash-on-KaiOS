"""Generate window.GD_ID_MAP and window.GD_PORTAL_BACK in js/levels/60-levels-meta.js
from libcocos2dcpp.so ObjectToolbox + LEVEL_DECO.names so online levels can render
full GD sprites, portals, blocks, spikes, slopes, and decorations at runtime.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import convert_level_deco as cld

META_PATH = os.path.join(ROOT, 'js', 'levels', '60-levels-meta.js')


def main():
    tb = cld.load_toolbox()
    txt = open(META_PATH, 'r', encoding='utf-8').read()
    # Strip any existing GD_ID_MAP line so script is idempotent
    lines = [ln for ln in txt.splitlines() if not ln.startswith('window.GD_ID_MAP=')]
    base_txt = '\n'.join(lines)

    ld_str = base_txt.split('window.LEVEL_DECO=')[1].strip()
    if ld_str.endswith(';'):
        ld_str = ld_str[:-1].strip()
    ld = json.loads(ld_str)
    name_to_idx = {n: i for i, n in enumerate(ld['names'])}

    id_map = {}
    for oid, fname in sorted(tb.items()):
        if fname in name_to_idx:
            id_map[str(oid)] = name_to_idx[fname]

    portal_back = {}
    for i, nm in enumerate(ld['names']):
        if nm.startswith('portal_') and nm.endswith('_front_001.png'):
            bk = nm.replace('_front_', '_back_')
            if bk in name_to_idx:
                portal_back[str(i)] = name_to_idx[bk]

    extra = (
        'window.GD_ID_MAP=' + json.dumps(id_map, separators=(',', ':')) +
        ';window.GD_PORTAL_BACK=' + json.dumps(portal_back, separators=(',', ':')) + ';'
    )
    open(META_PATH, 'w', encoding='utf-8').write(base_txt + '\n' + extra + '\n')
    print('GD_ID_MAP entries:', len(id_map), 'portal_back:', len(portal_back), 'extra bytes:', len(extra))


if __name__ == '__main__':
    main()
