"""Measure gated active RMS and oversampled peaks of the source creature recordings."""
import array
import json
import math
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public/audio/sfx/creatures"
RATE = 192_000
WINDOW = RATE * 2 // 50  # 20 ms of stereo interleaved samples


def measure(path):
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path), "-map", "0:a:0",
        "-ar", str(RATE), "-ac", "2", "-f", "f32le", "-",
    ])
    pcm = array.array("f", raw)
    energies = []
    for start in range(0, len(pcm), WINDOW):
        window = pcm[start:start + WINDOW]
        energies.append((sum(sample * sample for sample in window), len(window)))

    gate = max(energy / count for energy, count in energies) * 0.001
    active = [(energy, count) for energy, count in energies if energy / count >= gate]
    rms = 10 * math.log10(sum(energy for energy, _ in active) / sum(count for _, count in active))
    peak = 20 * math.log10(max(map(abs, pcm)))
    transient_trim = -2 if path.parent.name in ("cairn", "sentinel") else 0
    gain = min(3, -23 - rms, -6 - peak) + transient_trim
    return {"activeRms": round(rms, 2), "peak192k": round(peak, 2), "gainDb": round(gain, 2)}


if __name__ == "__main__":
    levels = {
        path.relative_to(ASSETS).as_posix(): measure(path)
        for path in sorted(ASSETS.rglob("*")) if path.is_file()
    }
    (ROOT / "src/audio/creatureLevels.json").write_text(json.dumps(levels, indent=2) + "\n", encoding="utf-8")
