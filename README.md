<div align="center">

[![SpectraLab OS-8800 — operate the 3D oscilloscope and FFT spectrum analyser](public/hero.webp)](https://dmoliveira.github.io/spectralab-3d-oscilloscope/)

# 🎛️ SpectraLab · 3D Oscilloscope Simulator

[![Verify and deploy](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/workflows/pages.yml/badge.svg)](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/workflows/pages.yml)
[![Open the lab](https://img.shields.io/badge/GitHub_Pages-Open_lab-75e7b1?logo=github&logoColor=white)](https://dmoliveira.github.io/spectralab-3d-oscilloscope/)
[![Guided labs](https://img.shields.io/badge/Guided_labs-11-ff9657)](https://dmoliveira.github.io/spectralab-3d-oscilloscope/guide.html#lessons)
[![MIT](https://img.shields.io/badge/Licence-MIT-66c6e3)](LICENSE)
[![Donate via Stripe](https://img.shields.io/badge/Stripe-Support_this_lab-635bff?logo=stripe&logoColor=white)](https://buy.stripe.com/8x200i8bSgVe3Vl3g8bfO00)

**[Launch SpectraLab](https://dmoliveira.github.io/spectralab-3d-oscilloscope/) · [Analysis workspace](https://dmoliveira.github.io/spectralab-3d-oscilloscope/analysis.html) · [First experiment](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=5) · [Lab book](https://dmoliveira.github.io/spectralab-3d-oscilloscope/guide.html) · [Teacher guide](docs/teaching.md)**

</div>

Can two speakers playing the same note add up to silence? Turn a physical dial on a virtual bench, watch the waves meet and check the result in the samples.

SpectraLab runs a **dual-channel oscilloscope**, **FFT spectrum analyser** and **signal generator** in your browser. Use it to learn waves, sound, Fourier analysis and digital signal processing (DSP). No account, microphone or installation required. Sound starts muted.

**New to oscilloscopes?** Open [Learn](https://dmoliveira.github.io/spectralab-3d-oscilloscope/learn.html) (`E`). Point to a part or tab through the list for a hint. Select a screen, button or knob for an explanation and an example. Try the practice sliders for frequency, peak, phase and offset without changing your experiment. Press `Esc` to return.

## 🧪 Try a one-minute experiment

1. [Start phase cancellation](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=5). Both generators produce a 440 Hz sine with peak 0.4. Predict what changing only the timing will do.
2. Drag **B Phase** upwards, or enter a value in the guided panel. Watch the solid mint sum, the two component traces and the amber frequency peak.
3. Find the smallest **RMS** reading you can. Are both generators still active? Open **Show the maths** to connect the measurement to the angle.
4. Choose **Try 442 Hz**. Count the pulses over three seconds. Then choose **Try it yourself** and find a lower pitch that gives the same spacing.

| Two active sources cancel | A small tuning change creates beats |
|:--:|:--:|
| [![Live phase cancellation with component traces and a zero sum](docs/images/cancellation.webp)](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=5) | [![Six envelope maxima over three seconds](docs/images/beats.webp)](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=6) |

## Where did the peak go?

1. Open [Analysis](https://dmoliveira.github.io/spectralab-3d-oscilloscope/analysis.html) or press `W` at the bench. If a guided experiment resumed, choose **Leave lab** to keep its signal and explore freely.
2. Choose **Try a signal… → Hidden peak**. The generator is at 1,132.18 Hz, but the spectrum is locked at 1 kHz. Choose **Show peak**, then expand the amber display. Compare the generator, measured bin 193 at 1,130.859375 Hz and interpolated estimate.
3. Compare **Between bins** with **On a bin**. Both have unit peak. Why does only the 750 Hz tone read 0 dB? Open **FFT → Why does the bin differ?**
4. Predict what happens if you **Sample 750 Hz at 1 kHz**. Open **Inspect → Mark one period** and look for a 4 ms gap (250 Hz). **Step one sample** releases the marked sweep. The trigger can move to a newer crossing while the cursor times stay fixed.

## 📚 Learn by measuring

Each link opens the instrument with a reproducible starting patch. Predict, adjust one variable, inspect numerical feedback, then try a related problem. **Guided labs** shows which exercises you attempted, skipped or completed. Only completed labs count towards the total.

| Lab | What to measure | Transfer the idea |
|---|---|---|
| [01 · Period](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=1) | Time between rising crossings | Time a pendulum |
| [02 · Amplitude](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=2) | Peak-to-peak versus frequency | Separate gain from pitch |
| [03 · Sine and cosine](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=3) | RMS of a difference | Convert phase to delay |
| [04 · DC offset](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=4) | Mean and AC RMS | Measure supply ripple |
| [05 · Phase cancellation](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=5) | Residual of two active sources | Explain destructive interference |
| [06 · Beats](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=6) | Envelope peak spacing | Tune two strings |
| [07 · Lissajous figures](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=7) | Radius on an XY plot | Compare two sensor channels |
| [08 · Hidden tones](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=8) | FFT bin frequencies | Identify a harmonic |
| [09 · Fourier synthesis](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=9) | Error versus odd terms | Inspect ringing at an edge |
| [10 · Aliasing](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=10) | Direct DFT of ideal samples | Explain a backwards-spinning wheel on film |
| [11 · Notch filter](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=11) | Rejection and passband loss | Remove 50 Hz hum |

**For classes:** [print a worksheet](https://dmoliveira.github.io/spectralab-3d-oscilloscope/guide.html#worksheet), use a [10, 30 or 60 minute run sheet](docs/teaching.md), or set an independent [measurement challenge](docs/experiments.md).

## 🔭 Explore the bench

- **Rotate and zoom.** Drag the case, scroll, or use the camera menu. Double-click a CRT to expand it. Press `W` to return to the same camera or `R` to recentre. Shift-drag a knob for fine changes, double-click to reset or click for exact entry such as `2.5k` or `π/2`.
- **Generate and combine.** Sine, cosine, square, triangle, saw, pulse, seeded white noise, linear chirp and Fourier square. Each channel remembers its fixed frequency and chirp endpoints separately. Add, subtract or multiply. Apply a low-pass, high-pass, band-pass or notch biquad.
- **Fit and measure.** Use **Auto Set** (`U`) to fit the scales, trigger and spectrum. **Inspect** (`I`) measures ten divisions of time (at least 100 ms). It counts rising crossings separately from complete repetitions of the waveform. Compare interpolated Δy with the nearest raw samples. For sharp steps or sparse samples, compare the actual cursor reading `1/Δt` with the multi-cycle estimate `N/Δt`.
- **Analyse.** Select 256–65,536 samples, four windows, log or linear frequency, dB, peak or power density. Drag a frequency band to zoom. Auto follows prominent peaks; Locked keeps the range through Auto Set. For aliasing experiments, the **Teaching sampler** takes ideal samples at 1 or 2 kHz. Switch it off to restore your usual sampling preference.
- **Visualise.** Open [ƒ(x) Visual maths](https://dmoliveira.github.io/spectralab-3d-oscilloscope/maths.html) (`X`) for ten equation presets and live formulae. Step the illustration by 15° without changing pitch. **Restore experiment** returns to your original settings; **Reset to defaults** loads the starting lab or instrument.
- **Save and share.** Choose **Visible trace CSV** for the captured sweep or **CSV** for the trailing analysis record. Metadata describes both. After switching labs or reloading, choose **Notebook → Recover last capture**. Save a named snapshot to keep the samples beyond the next capture. Notebook also exports float WAV, PNG, Markdown and JSON. Shared URLs carry settings only.
- **Use the keyboard.** Press `?` or `Ctrl/⌘ K` to find and run a command. `0`–`6` recall camera views, `A` and `B` jump to channel controls, `Space` pauses, `.` steps one sample and `K` captures. See the [shortcut guide](https://dmoliveira.github.io/spectralab-3d-oscilloscope/guide.html#shortcuts). A Canvas 2D view works without WebGL.

[![SpectraLab's rotatable OS-8800 and the mathematical helix view](docs/images/helix.webp)](https://dmoliveira.github.io/spectralab-3d-oscilloscope/)

## 🎨 Make the bench yours

Open [Customise](https://dmoliveira.github.io/spectralab-3d-oscilloscope/customise.html) (`T`) to mix six instrument skins with six backgrounds. Press `V` for a moving-needle RMS meter. Your choices stay in this browser.

Close Customise and choose **Camera view → Rear** (`6`) to see the [rear plate](docs/images/rear.webp). Click or tap **[by DMOliveira ↗](https://github.com/dmoliveira)** to open the maker’s GitHub profile in a new tab.

In [Stickers](https://dmoliveira.github.io/spectralab-3d-oscilloscope/stickers.html), choose a face and tap a design to add it. Mix up to 24 copies of four classics and [nine illustrated designs](public/stickers.webp) across all six faces. Drag the bare case to orbit.

**Stickers are editable only while Customise is open** (`T`). Click a sticker on the bench to show its controls. Drag the artwork to move it or wrap it over an edge. Drag the **round arrow** to rotate or the **diagonal arrow** to resize. Click the **red bin** to remove that copy or the **green check** to finish. Scroll over the selected sticker to resize, or hold `Shift` and scroll to rotate. For precise placement, open **Position**. Close Customise to use the controls underneath.

Click the power rocker or press `P` to watch the tubes warm up and fade. Switch back on during discharge to reverse the fade. Reduced motion and clean precision mode (`H`) skip the transition. Mechanical sounds (`Shift M`) and the signal monitor (`M`) start off and operate independently.

[![Rotate, remove, finish and resize controls around a sticker folded over the top edge](docs/images/customise.webp)](https://dmoliveira.github.io/spectralab-3d-oscilloscope/stickers.html)

**Updates:** Check the version in the footer and [read the release notes](CHANGELOG.md). The build ID appears on wider screens and in Guide. If **Update ready** appears, choose **Reload** to switch versions or **Later** to finish your experiment. Your saved snapshots and bench preferences stay on this device.

## 📐 Reproduce the analysis

Download a solved [phase preset](public/examples/opposite-sines.json) or [three-second beat preset](public/examples/beat-spectrum.json). Use **Notebook → Import preset**, press **Capture**, then download **CSV** and **Metadata**. The [engineering guide](docs/engineering.md) explains the sample clock, FFT scaling and independent [NumPy check](docs/reproduce.py).

At 48 kHz, an 8,192-sample FFT has 5.859375 Hz spacing. A 440 Hz generator peaks near bin 75 at 439.453125 Hz. Try changing the FFT size before deciding that the generator is out of tune.

`npm test` compares the engine with [independent NumPy/SciPy values](tests/unit/reference.json). See [regenerating the fixtures](docs/engineering.md#reference-fixtures) for the inputs, tolerances and command.

## 🛠️ Run locally

Use the Node version in [`.nvmrc`](.nvmrc) and npm.

```sh
git clone https://github.com/dmoliveira/spectralab-3d-oscilloscope.git
cd spectralab-3d-oscilloscope
npm ci
npm run dev
```

Open [localhost:5173/spectralab-3d-oscilloscope/](http://localhost:5173/spectralab-3d-oscilloscope/). The site is static. AudioWorklet and offline installation require localhost or HTTPS.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

Playwright starts its own preview server on port 4173. For manual testing use `npm run preview` separately. The [Pages workflow](.github/workflows/pages.yml) checks pull requests and deploys verified `main` builds. See [contributing](CONTRIBUTING.md), [release evidence](docs/release.md), [roadmap](PLAN.md) and [asset provenance](docs/assets.md).

## 💛 Support the laboratory

If these experiments helped you learn or teach, [donate via Stripe](https://buy.stripe.com/8x200i8bSgVe3Vl3g8bfO00), share an experiment or contribute a measurement fixture. SpectraLab is [MIT licensed](LICENSE).
