"""(T1629) THE FRAMES OF A CARD'S TAB SWITCHES (`facts-switch` scenario): one strip picture per switch, and per switch how long the screen kept
changing.

    python3 -I app/tools/testbed/facts-switch-frames.py <run dir> <base>      (reads <base>.mp4 + <base>.json; writes <base>-<n>-<from>-<to>.png and <base>-frames.json)

The recording starts ~1.5 s before the first tap: the offset is found from the card's tab strip (its underline moves at the tap). Each strip is
every frame that differs from the last kept one, from 0.3 s before the tap to 2.8 s after, in order, with the ms from the tap under each; frames are cut small (the
point is what is on the map and when, not the detail). `changes` = frames that differ from the one before; `settledMs` = the last frame that
still differs from the final one (by more than a few grey levels, mean over the body of the card), so a switch that jumps shows a late value.
Needs ffmpeg, ffprobe, numpy and Pillow.
"""
import json, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

d, base = sys.argv[1], sys.argv[2]
meta = json.load(open(os.path.join(d, base + '.json')))
mp4 = os.path.join(d, base + '.mp4')
pr = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', mp4], capture_output=True, check=True).stdout.decode().strip().split(',')
RW, RH = int(pr[0]), int(pr[1])
W = 252; H = round(W * RH / RW)
p = subprocess.run(['ffmpeg', '-v', 'info', '-i', mp4, '-an', '-fps_mode', 'passthrough', '-vf', f'scale={W}:{H},showinfo', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True)
ts = np.array([float(m) for m in re.findall(rb'pts_time:([0-9.]+)', p.stderr)])
fr = np.frombuffer(p.stdout, np.uint8).reshape(-1, H, W, 3).astype(np.int16)
n = min(len(ts), len(fr)); ts = ts[:n]; fr = fr[:n]
sw = meta['switches']
ty = int(meta['tabsY'] / RH * H)
strip = fr[:, max(0, ty - 8):ty + 8, :]
dstrip = np.r_[0, np.abs(np.diff(strip, axis=0)).mean(axis=(1, 2, 3))]
first = next((i for i in range(n) if ts[i] > 0.5 and dstrip[i] > 0.6), None)
if first is None:
    print('no tap found in the recording'); sys.exit(0)
off = ts[first] - sw[0]['ms'] / 1000
body = fr[:, int(H * 0.22):int(H * 0.80), :]
out = []
for k, s in enumerate(sw):
    t0 = s['ms'] / 1000 + off
    idx = [i for i in range(n) if t0 - 0.3 <= ts[i] <= t0 + 2.8]
    if not idx:
        out.append({'n': k + 1, 'from': s['from'], 'to': s['to'], 'frames': 0}); continue
    fin = body[[i for i in range(n) if t0 + 2.8 <= ts[i] <= t0 + 5.0][:1] or [idx[-1]]][0]
    diffs = [float(np.abs(body[i] - fin).mean()) for i in idx]
    late = [j for j, v in enumerate(diffs) if v > 4.0 and ts[idx[j]] >= t0]
    settled = round((ts[idx[late[-1]]] - t0) * 1000) if late else 0
    chg = sum(1 for j in range(1, len(idx)) if np.abs(fr[idx[j]] - fr[idx[j - 1]]).mean() > 1.0)
    # only the frames that differ from the last one kept (the recorder repeats a still screen), and the last
    keep = [idx[0]]
    for i in idx[1:]:
        if np.abs(fr[i] - fr[keep[-1]]).mean() > 1.0: keep.append(i)
    if keep[-1] != idx[-1]: keep.append(idx[-1])
    idx = keep
    cols = min(8, len(idx)); cw = W; ch = H
    rows = (len(idx) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * cw, rows * (ch + 14)), (30, 30, 30))
    dr = ImageDraw.Draw(sheet)
    for j, i in enumerate(idx):
        x, y = (j % cols) * cw, (j // cols) * (ch + 14)
        sheet.paste(Image.fromarray(fr[i].astype(np.uint8)), (x, y))
        dr.text((x + 3, y + ch + 1), f'{round((ts[i] - t0) * 1000):+d} ms', fill=(255, 255, 255))
    name = f'{base}-{k + 1}-{s["from"]}-{s["to"]}.png'
    sheet.save(os.path.join(d, name))
    out.append({'n': k + 1, 'from': s['from'], 'to': s['to'], 'frames': len(idx), 'changes': chg, 'settledMs': settled, 'strip': name})
json.dump(out, open(os.path.join(d, base + '-frames.json'), 'w'), indent=1)
for o in out:
    print(f"{o['n']}. {o['from']}>{o['to']}: {o.get('frames')} frames, {o.get('changes')} changes, last frame unlike the final at +{o.get('settledMs')} ms  {o.get('strip', '')}")
