"""Measure original files without rewriting them. Run from tiny-dent with FFmpeg on PATH."""
import json
import math
from pathlib import Path
import re
import subprocess

root = Path(__file__).resolve().parents[1]
manifest = root / 'src/audio/musicLoudness.json'
keys = {
    'tranquility-base': 'menu', 'infinite-perspective': 'opening', 'vaporware': 'space',
    'kitfittheme': 'rock', 'tetra': 'metal', 'curious-critters': 'plastic', 'lazy-day': 'fur',
    'kalimba-relaxation': 'ice', 'icy-realm': 'icy',
    'exploration-theme': 'reserve-exploration', 'forget-me-not': 'reserve-forget',
}
results = {}
for path in sorted((root / 'public/audio/music').rglob('*')):
    if path.suffix not in ('.mp3', '.ogg'):
        continue
    run = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-vn',
                          '-af', 'loudnorm=I=-23:TP=-2:LRA=11:print_format=json',
                          '-f', 'null', '-'], capture_output=True, text=True, check=True)
    measurement = json.loads(re.search(r'\{\s*"input_i".*?\}', run.stderr, re.S)[0])
    lufs, peak, lra = (float(measurement[key]) for key in ('input_i', 'input_tp', 'input_lra'))
    if not all(math.isfinite(value) for value in (lufs, peak, lra)):
        raise ValueError(f'Invalid measurement: {path}')
    results[keys[path.stem]] = dict(lufs=lufs, truePeakDb=peak, lra=lra, gainDb=round(min(-23-lufs, -2-peak), 2))
manifest.write_text(json.dumps(results, indent=2) + '\n', encoding='utf-8')
print(f'Measured {len(results)} original files; wrote {manifest}')
