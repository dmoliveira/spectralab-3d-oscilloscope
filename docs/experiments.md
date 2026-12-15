# Four experiments beyond the prompts

Use the [instrument](https://dmoliveira.github.io/spectralab-3d-oscilloscope/). Keep a prediction and one value **with units** for each trial. Record settings in a snapshot before changing them.

## 1. Phase is an angle; delay is time

**Question:** is a 90° lead always the same number of milliseconds?

1. Open [Lab 3](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=3). In Controls select A+B. Set B to Sine, phase +90°. Keep A phase at 0°. Both are at 2 Hz.
2. Pause. The first rising A crossing is one quarter of the way across the screen. In Inspect place cursors on the corresponding rising crossings of A and B. Use seconds measured from the left of the display.
3. Record `tB − tA`. Repeat with both at 4 Hz. Avoid measuring to the next falling crossing.

<details><summary>Compare the result</summary>

For a positive phase shift in `sin(2πft + φ)`, the nearest crossing moves left by `φ/(2πf)` seconds. The expected signed differences are −0.125 s and −0.0625 s. The angle stayed constant while the duration halved. Now predict the phase of a copy delayed by 20 ms at 5 and 10 Hz: −36° and −72° respectively.
</details>

## 2. Beat rate or a new spectral line?

Import [beat-spectrum.json](../public/examples/beat-spectrum.json) via Notebook. These settings give equal 0.3 peaks at 440 and 442 Hz. Count the envelope maxima over three seconds. Capture CSV and Metadata. Change Combine from A+B to A×B and take another capture. Use the [independent script](engineering.md#independent-check).

| Direct projection, peak u | A+B | A×B |
|---|---:|---:|
| 2 Hz | 0 | 0.045 |
| 440 Hz | 0.3 | 0 |
| 442 Hz | 0.3 | 0 |
| 882 Hz | 0 | 0.045 |

The addition is `0.6 cos(2πt) sin(2π × 441t)`. Its magnitude has two maxima each second. Multiplication converts the two frequencies into a difference and a sum. At 48 kHz the 144,000-point interval contains whole cycles of all four frequencies. Verify to ±0.001 without padding or comparing to the nearest FFT bin. Transfer: what happens to the quietest moment if one peak is halved?

## 3. Leakage and the observation interval

Use Home experiment, a 375 Hz sine and peak 0.5. Under Controls → FFT select 4,096 samples, rectangular window and dB. Save a PNG and record the strongest bin. Change to **380.859375 Hz**, halfway between two bins. Compare the rectangular window and Hann, then double N and restore the rectangular window.

| Frequency | N | Cycles in interval | Prediction |
|---:|---:|---:|---|
| 375 Hz | 4,096 | 32 | One positive-frequency bin, −6.0206 dB |
| 380.859375 Hz | 4,096 | 32.5 | Energy spreads across bins |
| 380.859375 Hz | 8,192 | 65 | Concentrated again |

A window smooths the join between repeated copies of the finite interval. Hann reduces distant leakage but widens the central lobe. Doubling observation time collects new information; zero-padding an old capture only samples its existing spectrum more densely.

## 4. Preserve a note while suppressing hum

Open [Lab 11](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=11). A = 50 Hz at 0.2 peak, B = 440 Hz at 0.4 peak. A notch starts at 80 Hz with Q = 10. Move only its centre. The check measures the final second of a three-second synthetic capture after settling.

Target at least 30 dB rejection at 50 Hz and less than 1 dB change at 440 Hz. Compare with Controls → Scope → Filter → Bypass. Change the interference to 51 Hz and compare Q = 2 and Q = 20. The automatic check is scoped to the original 50 Hz scenario. Use a projection at **51 Hz** for the extension. Discuss selectivity versus tolerance to drift.
