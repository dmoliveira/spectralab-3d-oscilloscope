# 🎛️ SpectraLab release notes

[Open the lab](https://dmoliveira.github.io/spectralab-3d-oscilloscope/) · [GitHub Releases](https://github.com/dmoliveira/spectralab-3d-oscilloscope/releases) · [Verification notes](docs/release.md)

Dates refer to the original GitHub Pages deployments (UTC). Each tag points to the last published build of that version.

## [v1.0.7](https://github.com/dmoliveira/spectralab-3d-oscilloscope/releases/tag/v1.0.7) · Switch between tones and sweeps

In [Analysis](https://dmoliveira.github.io/spectralab-3d-oscilloscope/analysis.html), set a 440 Hz sine, switch to **Chirp** and try a 300–900 Hz sweep. Switch back to **Sine** for 440 Hz, then reopen **Chirp** to repeat your sweep.

- ✨ **Added:** **Guided labs** shows **Attempted**, **Skipped** or **Completed** beside each exercise you try. Only completed labs count towards the total.
- 🔄 **Changed:** Switching labs starts an autosave immediately. The fullscreen button shows **Exit fullscreen** while active and explains when the browser blocks a request.
- 🗑️ **Removed:** The automatic reset to 220 Hz each time you select Chirp. A new sweep still starts at 220 Hz and ends at 880 Hz.
- 🐛 **Fixed:** A and B remember their own fixed tones and sweep settings, including through undo, snapshots and shared links. A delayed capture can no longer replace a newer recording from another tab.

*17 December 2026 · [Build `a6c722e`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/50021717834) · [Compare with v1.0.6](https://github.com/dmoliveira/spectralab-3d-oscilloscope/compare/v1.0.6...v1.0.7)*

## [v1.0.6](https://github.com/dmoliveira/spectralab-3d-oscilloscope/releases/tag/v1.0.6) · Recover your last capture

Capture the beats in [Lab 06](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=6), then move on to Lab 07. Choose **Notebook → Recover last capture** to download the original samples while you keep working on the new signal.

- ✨ **Added:** Notebook keeps one recording in this browser across lab changes, restarts and reloads. Save a named snapshot to keep it beyond the next capture.
- 🔄 **Changed:** [Lab 01](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=1) explains why a rising and a falling zero crossing half a cycle apart give a 4 Hz reading for a 2 Hz sine.
- 🗑️ **Removed:** The warning to save before switching labs. Notebook now tells you when the recording is saved or only available in the current tab.
- 🐛 **Fixed:** Switching labs while a capture finishes keeps the recording available for recovery. Lab 01 also recognises valid rising crossings at either edge of the screen.

*17 December 2026 · [Build `e316152`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49995945975) · [Compare with v1.0.5](https://github.com/dmoliveira/spectralab-3d-oscilloscope/compare/v1.0.5...v1.0.6)*

## [v1.0.5](https://github.com/dmoliveira/spectralab-3d-oscilloscope/releases/tag/v1.0.5) · Stepping through a marked trace

In [Analysis](https://dmoliveira.github.io/spectralab-3d-oscilloscope/analysis.html), choose **Sample 750 Hz at 1 kHz**. Open **Inspect**, mark one period and step. The sample index advances by one and the cursors stay 4 ms apart, even when the trigger moves to a newer crossing.

- ✨ **Added:** [Lab 10](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=10) explains how a tone folds across the Nyquist limit after an incorrect prediction. The spectrum explains when a recording covers less than one cycle.
- 🔄 **Changed:** **Marked trace** identifies the sweep pinned when you mark a running signal. Step announces when it releases a marked or captured sweep. Notebook explains when to save a snapshot to keep your samples.
- 🗑️ **Removed:** The default zero in Lab 10’s prediction field. Enter your own prediction before checking the measured peak.
- 🐛 **Fixed:** Stepping from a pinned trace now shows the one-sample advance without briefly showing an intermediate sweep.

*16 December 2026 · [Build `0ae2193`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49725949476) · [Compare with v1.0.4](https://github.com/dmoliveira/spectralab-3d-oscilloscope/compare/v1.0.4...v1.0.5)*

## [v1.0.4](https://github.com/dmoliveira/spectralab-3d-oscilloscope/releases/tag/v1.0.4) · Measuring slow beats

In [Lab 06](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=6), set B to 441 Hz and look for peaks one second apart. Try 440.1 Hz to see why a three-second recording can’t confirm a ten-second gap.

- ✨ **Added:** Separate predicted and measured beat spacing, plus **Try it yourself** after the 442 Hz demonstration.
- 🔄 **Changed:** **Paused preview** and **Captured trace** distinguish recalculated signals from saved samples. Notebook and Inspect now group counts consistently, such as 144,000 samples.
- 🗑️ **Removed:** Automatic Lab 06 credit for viewing the demonstration. Tuning B to 438 or 442 Hz in your own attempt earns credit.
- 🐛 **Fixed:** Lab 06 measures one-second gaps at 439 and 441 Hz and reports no beats at unison. Editing a paused signal keeps the original capture available for download.

*16 December 2026 · [Build `c638f88`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49717260066) · [Compare with v1.0.3](https://github.com/dmoliveira/spectralab-3d-oscilloscope/compare/v1.0.3...v1.0.4)*

## [v1.0.3](https://github.com/dmoliveira/spectralab-3d-oscilloscope/releases/tag/v1.0.3) · Meet the maker

Press `6` for the [rear view](https://github.com/dmoliveira/spectralab-3d-oscilloscope/blob/v1.0.3/docs/images/rear.webp). Look for the gold signature below the serial number.

- ✨ **Added:** Click or tap **[by DMOliveira ↗](https://github.com/dmoliveira)** to open the maker’s GitHub profile in a new tab. Keyboard users can follow the same link in **Guide**.
- 🔄 **Changed:** The rear plate now uses the maker’s GitHub handle. The link stays inactive during camera drags and in **Learn** or **Customise**.
- 🗑️ **Removed:** None.
- 🐛 **Fixed:** None.

*16 December 2026 · [Build `50db84b`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49705790355) · [Compare with v1.0.2](https://github.com/dmoliveira/spectralab-3d-oscilloscope/compare/v1.0.2...v1.0.3)*

## [v1.0.2](https://github.com/dmoliveira/spectralab-3d-oscilloscope/releases/tag/v1.0.2) · Measuring a full cycle

A waveform can rise through its mean twice in one cycle. **Inspect** now checks when the whole pattern repeats.

- ✨ **Added:** Labels for fitted estimates and a warning that step edges can fall between samples.
- 🔄 **Changed:** Frequency estimates use complete cycles, even on short teaching recordings. Cursors still report the exact gap between marks.
- 🗑️ **Removed:** The requirement to place automatic cursors on consecutive rising crossings.
- 🐛 **Fixed:** Mixing a 1,000 Hz sine with a quieter 500 Hz sine now gives **2 ms (500 Hz)**. Inspect also recognises steady square and pulse waves despite one-sample differences in edge timing.

*16 December 2026 · [Build `f3df11c`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49700168013) · [Compare with v1.0.1](https://github.com/dmoliveira/spectralab-3d-oscilloscope/compare/v1.0.1...v1.0.2)*

## [v1.0.1](https://github.com/dmoliveira/spectralab-3d-oscilloscope/releases/tag/v1.0.1) · Stickers stay put

You can turn a dial or rotate the case without accidentally moving a sticker.

- ✨ **Added:** Instructions in the learner guide for locking stickers and using the controls beneath them.
- 🔄 **Changed:** Open **Customise** (`T`) to move, resize, rotate or delete stickers. Close it to lock them.
- 🗑️ **Removed:** Sticker handles and editing hints outside **Customise**.
- 🐛 **Fixed:** Closing the panel mid-drag now cancels the edit and restores the last saved position.

*16 December 2026 · [Build `527dc7c`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49689546842) · [Compare with v1.0.0](https://github.com/dmoliveira/spectralab-3d-oscilloscope/compare/v1.0.0...v1.0.1)*

## [v1.0.0](https://github.com/dmoliveira/spectralab-3d-oscilloscope/releases/tag/v1.0.0) · A signal lab in your browser

Start with [two 440 Hz tones](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=5). Turn one phase dial and watch the waves cancel. Change one tone to 442 Hz to see two beats per second.

- ✨ **Added:** A 3D dual-channel oscilloscope, signal generators, an FFT spectrum analyser, 11 guided labs and an offline notebook for captures and exports.
- 🔄 **Changed:** Double-click a screen to expand it in **Analysis**. Press `W` to return to the same camera angle.
- 🗑️ **Removed:** The two-sticker limit. You can place up to 24 stickers across all six faces.
- 🐛 **Fixed:** **Single** stops after one new sweep, **Normal** holds the last triggered trace, and cursor readings match the frozen trace.

<details>
<summary>All eight v1.0.0 deployments</summary>

| Date (UTC) | Build | What shipped |
|---|---|---|
| 15 Dec | [`8ed9ad1`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49484166630) | First public bench, guided labs, notebook and offline access. |
| 15 Dec | [`5e19df6`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49515376606) | Ten Visual maths presets, bench themes, a pocket RMS meter and keyboard shortcuts. |
| 15 Dec | [`3a24cd8`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49521701236) | Nine illustrated stickers and an option to postpone updates during an experiment. |
| 15 Dec | [`5eb8835`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49531880881) | Learn mode with explanations for 28 parts and practice controls. |
| 15 Dec | [`9419023`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49536757537) | Reliable power switching while the screens fade. |
| 15 Dec | [`d894014`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49540205330) | Analysis workspace, Auto Set, cursor snapping and hidden peak navigation. |
| 16 Dec | [`f68b3bd`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49678260153) | Trigger and capture fixes, visible trace CSV, six-sided stickers and a version footer. |
| 16 Dec | [`6e857b0`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49685673635) | Sticker handles, period checks, sparse-sampling warnings and ideal teaching samples. |

</details>

*15–16 December 2026 · [Build `6e857b0`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49685673635) · [First public build](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49484166630)*
