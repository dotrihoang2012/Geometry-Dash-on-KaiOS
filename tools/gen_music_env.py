import os
import glob
import struct
import math
import subprocess
import json
import imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MUSIC_DIR = os.path.join(ROOT, "assets", "music")
OUT_FILE = os.path.join(ROOT, "js", "core", "03b-music-env.js")

SR = 8000
HZ = 20
WIN = SR // HZ  # 400 samples per frame (50ms)


def compute_env(ffmpeg_exe, path):
    cmd = [
        ffmpeg_exe, "-v", "error", "-i", path,
        "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"
    ]
    raw = subprocess.check_output(cmd)
    n_samples = len(raw) // 2
    if n_samples == 0:
        return ""
    samples = struct.unpack("<" + "h" * n_samples, raw[:n_samples * 2])

    # Compute low-passed (bass/kick) + full RMS per 50ms window
    vals = []
    lp = 0.0
    for i in range(0, n_samples, WIN):
        chunk = samples[i:i + WIN]
        if not chunk:
            break
        s2 = 0.0
        for x in chunk:
            fx = x / 32768.0
            lp = lp * 0.72 + fx * 0.28  # emphasize bass/kick
            s2 += lp * lp * 2.2 + fx * fx * 0.35
        vals.append(math.sqrt(s2 / len(chunk)))

    if not vals:
        return ""

    sorted_v = sorted(vals)
    g_peak = sorted_v[max(0, int(len(sorted_v) * 0.98) - 1)]
    if g_peak < 1e-4:
        g_peak = max(sorted_v) or 1.0

    # Local adaptive contrast so both quiet intros and loud drops pulse clearly
    chars = []
    n = len(vals)
    half_w = 15  # +/- 0.75s window
    for idx in range(n):
        v = vals[idx]
        if v < g_peak * 0.03:
            chars.append("0")
            continue
        lo = max(0, idx - half_w)
        hi = min(n, idx + half_w + 1)
        win = vals[lo:hi]
        w_min = min(win)
        w_max = max(max(win), g_peak * 0.18)
        span = max(w_max - w_min, g_peak * 0.08)
        rel = max(0.0, min(1.0, (v - w_min) / span))
        # Blend local beat contrast (75%) + overall loudness (25%)
        loud = min(1.0, v / g_peak)
        out = min(1.0, (rel ** 1.15) * 0.75 + loud * 0.25)
        q = max(0, min(15, int(round(out * 15))))
        chars.append("0123456789abcdef"[q])
    return "".join(chars)


def main():
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    env_map = {}
    for p in sorted(glob.glob(os.path.join(MUSIC_DIR, "*.ogg"))):
        name = os.path.basename(p)
        env = compute_env(ffmpeg_exe, p)
        env_map[name] = env
        print(f"{name}: {len(env)} frames ({len(env)/HZ:.1f}s)")

    with open(OUT_FILE, "w", encoding="utf-8") as f:
        f.write("/* Precomputed 20Hz audio beat envelopes (0-f) from assets/music/*.ogg */\n")
        f.write("window.MUSIC_PULSE_ENV = ")
        json.dump(env_map, f, separators=(",", ":"))
        f.write(";\n")
    print("Wrote:", OUT_FILE, "bytes:", os.path.getsize(OUT_FILE))


if __name__ == "__main__":
    main()
