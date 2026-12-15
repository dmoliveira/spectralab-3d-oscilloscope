"""Run `python3 reproduce.py capture.csv metadata.json` with Python 3.10+ and NumPy."""
import json
import sys
from pathlib import Path

import numpy as np

data = np.genfromtxt(sys.argv[1], delimiter=",", names=True)
meta = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
p = meta["preset"]
fs = meta["sampleRate"]
assert len(data) == meta["count"]
assert data["sample_index"][0] == meta["firstSample"]
assert np.all(np.diff(data["sample_index"]) == 1)
assert np.allclose(data["time_s"] * fs, data["sample_index"], rtol=0, atol=1e-6)
y = data["result"]
if p["mix"] == "A+B" and p["filter"] == "Bypass":
    assert np.max(np.abs(y - (data["a"] + data["b"]))) < 1e-6

n = p["sampler"] or p["size"]
win = "Rectangular" if p["sampler"] else p["window"]
# Use N+1 then drop the duplicated endpoint to match a periodic window.
w = {"Hann": np.hanning, "Hamming": np.hamming, "Blackman": np.blackman,
     "Rectangular": np.ones}[win](n + 1)[:-1]
peak = np.abs(np.fft.rfft(w * y[-n:])) / w.sum()
peak[1:-1] *= 2
bins = np.fft.rfftfreq(n, 1 / fs)
k = int(np.argmax(peak))
print(f"{len(y)} samples at {fs} Hz; spacing = {fs/n:g} Hz")
print(f"Peak bin {k}: {bins[k]:.5f} Hz, {peak[k]:.8g} u" if peak[k] > 1e-6 else "Below the −120 dB floor")
if len(y) >= fs // 10:
    for ch in ("a", "b", "result"):
        print(f"First 100 ms, {ch} RMS: {np.sqrt(np.mean(data[ch][:fs//10]**2)):.9g}")
if len(y) == 3 * fs:
    for f in (2, 440, 442, 882):
        coeff = np.dot(y, np.exp(-2j * np.pi * f * np.arange(len(y)) / fs))
        print(f"{f} Hz projection: {2*abs(coeff)/len(y):.6f}")
