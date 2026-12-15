"""Generate the review's independent numerical oracles.

uv run --no-project --with numpy --with scipy python scripts/reference.py
"""

import json
from pathlib import Path

import numpy as np
from scipy import signal

fs, n = 48000, 8192
t = np.arange(fs) / fs


def sine(f, phase=0):
    return np.sin(2 * np.pi * f * t + np.deg2rad(phase))


def bins(x):
    window = signal.windows.hann(n, sym=False)
    amplitudes = abs(np.fft.rfft(window * x[:n])) * 2 / window.sum()
    amplitudes[[0, -1]] /= 2
    return amplitudes


def stats(x):
    return dict(peak=max(abs(x)), pp=np.ptp(x), mean=x.mean(),
                rms=np.sqrt(np.mean(x**2)), ac=x.std())


one = sine(1000)
tone = sine(750)
product = tone**2
filtered = signal.sosfilt(signal.butter(2, 1000, "highpass", fs=fs, output="sos"), product)
alias = tone[::48]
off = bins(one)
k = int(off.argmax())
square = bins(0.4 * signal.square(2 * np.pi * 125 * t))
peaks = signal.find_peaks(square)[0]

reference = dict(
    fs=fs, samples=n, window="Hann", seconds=n / fs, spacing=fs / n,
    inputs=dict(offBinHz=1000, coherentHz=750, peak=1, aliasRate=1000,
                cutoff=1000, q=1 / np.sqrt(2), settlingSamples=fs // 2,
                quadrature=90, squareHz=125, squarePeak=0.4,
                labHz=440, labPeak=0.4, phases=[178, 179, 180]),
    cycle=one[:48].tolist(),
    sine=stats(one), interval=48 / fs, sampleStep=1, hop=n // 2,
    offBin=dict(index=k, hz=k * fs / n, amplitude=off[k], db=20 * np.log10(off[k])),
    coherent=bins(tone)[128], alias=int(abs(np.fft.rfft(alias)).argmax()),
    cancellation=stats(tone - tone), product=stats(product),
    dc=bins(product)[0], doubled=bins(product)[256],
    highpass=stats(filtered[fs//2:]), highpassDb=20 * np.log10(bins(filtered[fs//2:])[256]),
    radius=np.hypot(tone, sine(750, 90)).mean(),
    squarePeaks=sorted(int(i) for i in peaks[np.argsort(-square[peaks])[:4]]),
    residuals=[stats(0.4 * (sine(440) + sine(440, phase)))["rms"] for phase in (178, 179, 180)],
    tolerance=dict(
        sample=2e-6, sampleReason="Float32 output and accumulated phase versus a float64 oracle.",
        amplitude=3e-5, amplitudeReason="Float32 windowing, off-bin starting phase and filter settling.",
        db=0.001, dbReason="Logarithmic scale after the amplitude tolerance, before rounding labels.",
    ),
)
path = Path(__file__).resolve().parents[1] / "tests/unit/reference.json"
path.write_text(json.dumps(reference, indent=2, allow_nan=False) + "\n")
