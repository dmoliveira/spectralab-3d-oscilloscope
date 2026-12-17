# SpectraLab OS-8800 · introductory release

See the [release notes](../CHANGELOG.md) for a short summary of each version. This log records the measurements and browser checks behind them.

**Initial release revision:** `f1311aa` · tree `0cbdfed`. The project is a static laboratory. The first ten experiments plus the optional notch exercise have working presets, measurement checks and debriefs. See [the backlog](../PLAN.md) for later milestones.

## Verified publication

[Live laboratory](https://dmoliveira.github.io/spectralab-3d-oscilloscope/) · [Lab book](https://dmoliveira.github.io/spectralab-3d-oscilloscope/guide.html) · [Successful verification and deployment](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49484166630)

GitHub Pages deployed `8ed9ad1626d310fefe20c41c9266036ca08e8809` on 15 December 2026. The Linux runner required a virtual PulseAudio output at 48 kHz to exercise Firefox’s real AudioWorklet. The separate no-device test uses an unavailable AudioContext. A clean local checkout passed installation, typechecking, lint, 19 unit/integration cases, build and 9 browser cases. After deployment, all **five** Chromium production checks passed in 34.8 s, including oblique dial input, the full narrow-screen curriculum, audio, shared links, capture, import and offline reload. The guide, both example files, sitemap, logo, service worker and matching hero image returned HTTP 200.

```sh
LAB_URL=https://dmoliveira.github.io/spectralab-3d-oscilloscope/ npm run test:e2e -- --project=chromium
```

## Reproduce the checks

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
node scripts/measure.mjs
node scripts/measure.mjs --software
```

The development machine used macOS on Apple M5 Pro, Node 26.15.0 and npm 11.21.3. CI pins Node 24.17.0. `npm run dev` was used for manual screenshots; Playwright serves the production build at the nested project path. The independent Python check used NumPy 2.5.5.

| Check | Observed evidence |
|---|---|
| Unit and integration | 19 passing tests for oscillator conventions, irregular blocks and ring wrap, FFT endpoints, forward/inverse round trip, independent filters and projections, strict import and all eleven pass/near-miss checks |
| Browser interaction | 9 passing browser cases; six Chromium-specific matrix entries intentionally skipped in Firefox/WebKit. All three engines cover the opening lesson, undo, keyboard entry, audio activation, share/reload, capture and preset import. |
| Chromium specifics | Front, bench and oblique ray picking, cancellation of a gesture, occlusion from behind, no-WebGL fallback, all eleven labs at 320 CSS pixels, clean mode, no sound device and offline reload |
| Independent cancellation capture | 8,192 samples at 48 kHz. First 100 ms: A and B RMS 0.282842713 each; sum RMS 1.42 × 10⁻¹⁶ in the measured run. Spectral residual below −120 dB. |
| Independent beat capture | 144,000 samples. Direct 440 and 442 Hz projections each 0.300000 peak; 2 and 882 Hz both 0.000000 to six decimal places. |

## Customisable bench · local verification

Build `spectralab-a965d69a5b13` passed typechecking, lint, 22 unit/integration cases and 14 browser cases (10 engine-specific skips). All three engines exercised equation presets, phase stepping, view reset, experiment restoration and undo. Chromium also checked camera shortcuts, command search, text entry, reduced-motion power switching, mobile preferences and independent sound activation. A separate motion-enabled check sampled the charge and both CRT canvases through shutdown and restart.

The [customisable bench](images/customise.webp) retained 60.00 FPS on Apple M5 Pro Metal with both lighting variants. Each 60 s orbit submitted 3,601 frames with zero scaled frames and 16.7 ms p95. Standard lighting was ready in 684 ms; Lambert in 554 ms. The comparison below records the preceding build.

## Rendering evidence

**Apple M5 Pro Metal met the 60 FPS target at full resolution in all four runs.** SwiftShader reached 12.76–23.01 FPS despite reducing resolution for over 99% of frames. Diffuse-only lighting showed no speed advantage, so the default remains standard lighting.

Production build `spectralab-c5bc55339ce0` (cache name in `dist/sw.js`). The [profiler](../scripts/measure.mjs) uses full headless Chromium 160.0.8195.19, a 1,440 × 900 viewport, simulated 10 Mbps and 50 ms latency, and no service worker. WebGL reported `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Pro, Unspecified Version)` on hardware and `SwiftShader Device (LLVM 10.0.0)` with `--software`. Both started at 1,354 × 622 with 121 draw calls and 62,238 triangles.

Each command runs two 60 s orbits in fresh browser contexts. Repeat each with `--reverse` to put Lambert first. `?diagnostics=lambert` changes the painted parts from metallic/roughness shading to diffuse lighting. The glass, CRT textures, geometry and drag-resolution policy are the same in both variants.

| Renderer | Lighting · order | Ready | Scaled / total frames | FPS | p50 / p95 |
|---|---|---:|---:|---:|---:|
| Metal | Standard · first | 2,379 ms | 0 / 3,601 | 60.00 | 16.7 / 16.7 ms |
| Metal | Lambert · second | 570 ms | 0 / 3,601 | 60.00 | 16.7 / 16.7 ms |
| Metal | Lambert · first | 544 ms | 0 / 3,601 | 60.00 | 16.7 / 16.7 ms |
| Metal | Standard · second | 549 ms | 0 / 3,601 | 60.00 | 16.7 / 16.7 ms |
| SwiftShader | Standard · first | 4,508 ms | 1,374 / 1,381 | 23.01 | 49.9 / 50.1 ms |
| SwiftShader | Lambert · second | 1,928 ms | 760 / 766 | 12.76 | 66.7 / 133.3 ms |
| SwiftShader | Lambert · first | 10,456 ms | 999 / 1,006 | 16.74 | 50.0 / 66.8 ms |
| SwiftShader | Standard · second | 2,173 ms | 1,046 / 1,053 | 17.55 | 50.0 / 66.7 ms |

Ready means a projected knob, a positive sample index and a submitted draw. Both first-in-pair SwiftShader starts missed the 3 s target. Startup varied substantially; the second context shares a browser process with the first. Each orbit must reach the rear and return six times. Intervals count animation callbacks with a new Three.js render submission, not physical presentation or audio deadlines. Scaled frames use the existing 0.56 drag pixel ratio.

### Earlier headless-shell measurements

The original headless shell used ANGLE Vulkan SwiftShader on the same Mac. These runs timed all animation callbacks and checked readiness at the first available projected knob and sample index. The different browser mode and counting method limit comparisons with the newer profile.

| Run | Resources, encoded | First ready | Draws | Triangles | FPS | p50 / p95 |
|---|---:|---:|---:|---:|---:|---:|
| Initial profile | 349,776 B | 984 ms | 351 | 62,238 | 13.37 | 66.7 / 100.1 ms |
| Static case batches and adaptive drag resolution | 351,137 B | 1,464 ms | 121 | 62,238 | 11.77 | 66.7 / 200.0 ms |

Batching reduced draw calls. These two software-rendered runs did not demonstrate a frame-rate gain.

Screenshots: [bench](images/instrument.webp), [front](images/front.webp), [rear](images/rear.webp), [controls](images/controls.webp), [CRT](images/main-crt.webp), [cancellation](images/cancellation.webp), [beats](images/beats.webp), [helix](images/helix.webp), [notebook](images/notebook.webp), [phone](images/phone.webp).

## Acquisition audit · 16 December 2026 · local verification

Tested `fd8a227` (local build `6211615`) against `d894014`, the build reported by GitHub Pages. The supplied `.mjs` download contained an HTML page. The checks below use native imports and browser controls reconstructed from the written audit.

| 48 kHz case | Before | After |
|---|---|---|
| 100 Hz sine, 100 ms holdoff, read every 480 samples | Accepted 3,360 → 3,840 → 4,320 | 3,360 → 8,160 → 12,960; 4,800 samples apart on both edges |
| Solo B at 2 Hz, peak 0.4, 100 ms/div; A at 440 vs 2 Hz | 100 ms vs 1 s; missing vs 2 Hz; RMS 0.247112 vs 0.282843 | 1 s, 2 Hz and RMS 0.282843 in both cases |
| 1 Hz sine, 1 s/div | No rate or period marks | 1 Hz; marks at 0.5 s and 1.5 s |
| Same sweep, first raw index | Trailing CSV started 24,009 samples after the visible trace | Visible trace CSV starts at the exact display buffer index. Original trailing CSV still available. |
| 5,530.62 Hz, peak 0.72, 100 µs/div; 240 one-sample steps | Maximum nearest-point difference 0.350340 u | Maximum interpolated absolute Δy below 2 × 10⁻¹⁵ u; nearest raw values shown separately |

Normal retained a locked sweep through an unreachable level, gain change and pause. Single ignored pre-roll. A separate audio-clock regression caught a second arm during monitor startup: with a 100 Hz sine and the wall clock held at sample 8,192, the trigger now stays at 8,640 instead of advancing to 9,120. The final audio buffer is zero-padded after the stopped index.

**Checks.** Node 24.17.0: formatting, typecheck, lint, build and `git diff --check` passed. Vitest: 47 passed in eight files, including 18 waveform combinations and 36 FFT/window pairs. Playwright: 41 passed, 22 platform-specific skips across Chromium, Firefox and WebKit. The suite covers all 11 lessons and progress reset, snapshots, invalid import recovery, offline reload, cursor controls, CSV, metadata, raw WAV and both PNGs.

NumPy 2.5.5 reproduced the cancellation, beats and 1 Hz downloads with the existing [script](reproduce.py). The 440 and 442 Hz projections were 0.300000 each. Separately, all 480,002 points of the slow trace matched the expected sine within 10⁻⁶ u. All overlapping CSV rows matched exactly; interpolating the three recorded triggers gave level errors below 10⁻¹² u.

An instrumented headless Chromium spot check at 1 s/div and N = 65,536 saw median/p95 animation callback intervals of 16.7/83.3 ms and worker frame intervals of 94.8/99.0 ms over 31 acquisition intervals. No samples were discarded by the silent clock's catch-up limit; no audio underruns were observed over 106,496 worklet frames after startup. WebGL loss and restore, pause/resume, mute, a simulated hidden-tab event and switching between 1, 2 and 48 kHz also passed. These short checks do not establish long-run performance, device latency or behaviour on physical touch hardware.

**Changed files.** Acquisition: `src/dsp/{analysis,engine,scope}.ts`, `src/worker.ts`, `src/lessons.ts`. Controls and exports: `src/{axes,cursors,io,lab}.ts`, `src/{controls,meter,panels,workspace}.tsx`. Regressions: `tests/unit/{capture,cursors,measurements,trigger,worker}.test.ts`, `tests/browser/{acquisition,lab}.spec.ts`. Guidance: `README.md`, `PLAN.md`, `public/guide.html`, `docs/engineering.md` and this log.

## Post-update review · 16 December 2026

The review of `f68b3bd` confirmed all five acquisition fixes above. The accompanying `.mjs` was an HTML download, so the new regressions use native TypeScript imports and browser controls based on the written cases.

| Case | Observed result |
|---|---|
| White noise, seed 17, 48 kHz, 1 ms/div | The initial raw crossing rate is still 12,236.90 Hz. Inspect shows a mean interval of 81.72 µs and disables automatic marking. Manual cursor entry remains available. |
| 20 kHz sine at the same rate and timebase, phase 0° | 2.4 samples/cycle. The actual cursor gap is 51.335 µs (19,479.72 Hz). The separate estimate over 1,998 intervals is 20,000.43 Hz. Inspect warns about single-cycle interpolation. |
| 750 Hz sine, 48 kHz | 64 samples/cycle. Both methods give 750 Hz. |
| 750 Hz triangle, peak 0.4, phase 0°, 1 kHz teaching sampler | Peak increased from 0.014815 to 0.4 u. Metadata records `configuredIdeal: false` and `effectiveIdeal: true` with the default preference. |
| 750 Hz sine, 1 and 2 kHz teaching sampler | The measured peaks are 250 and 750 Hz. The guided 700 Hz example gives 300 and 700 Hz. |

An additional sweep at 48 kHz and 1 ms/div covered 15–20 kHz in 125 Hz steps, phases every 15° and acquisition offsets of 0, 343 and 1,110 samples. All 2,952 frames showed a sparse-sampling warning. Single-cycle errors reached 7.52%; the largest absolute error over multiple cycles was under 1.41 Hz. These are observations for the tested sines, not general accuracy bounds.

## Waveform periods · v1.0.2 · 16 December 2026

The v1.0.1 review targeted `527dc7c`. The downloaded `.mjs` contained HTML, so the [measurement fixtures](../tests/unit/period.test.ts) and [Inspect checks](../tests/browser/acquisition.spec.ts) reproduce the written cases using the project modules and UI.

| Case at 48 kHz | Observed result |
|---|---|
| A+B: 1,000 Hz at 0.4 peak and 500 Hz at 0.08 peak, 0°, 1 ms/div | 1,000 rising crossings/s; 99 intervals contain 49 complete cycles in 98 ms. Period and cursor gap both 2 ms, estimate and reciprocal both 500 Hz. All 24 phases of the quieter sine in both channel orders gave 2 ms. Solo A returned to 1 ms. |
| Ideal Square at 4,100 Hz, 0.72 peak, 0°, 100 µs/div | The initial raw crossing rate is 4,100.25063 Hz. Fitting 409 cycles gives about 4,100.01 Hz. The selected 12-sample gap is 250 µs, so the cursor reads 4,000 Hz. Inspect explains the 20.833 µs sampling interval. |
| Ideal Pulse at 1,234 Hz, 25% duty | At 100 µs/div the period is confirmed but only one rising crossing is visible. At 200 µs/div both cursors fit. |
| White noise, chirps and slowly changing envelopes | No automatic marks for 64 seeds, 24 default chirp phases, the fast sweep fixtures or the 5,000 + 5,002 Hz partial beat. |

Additional local sweeps used 24 phases (15° steps). At 4,100 and 1,234 Hz, Square and Pulse (10%, 25%, 50%, 75%, 90%) were checked at acquisition offsets 0, 13, 84, 912, 2,393 and 14,394. All 1,728 ideal and 1,728 corrected records gave a period and a visible pair. Maximum multi-cycle errors were below 0.014 and 0.291 Hz respectively. All 456 steady sine cases and the 2,952 sparse frames above retained their period and marks, with maximum error below 1.41 Hz.

At 1 and 2 kHz teaching rates, 240 square-wave records at 100, 410, 750, 1,234 and 4,100 Hz matched the sampled frequency or its alias within 0.39 Hz. Across 288 additional sine records at 100, 220, 410, 440, 700 and 750 Hz, fitting the short, sparse records reduced the worst error from 1.93 to under 0.20 Hz. The raw rate and actual cursor reciprocal remain independent of the fit.

## Beat spacing and guided progress · v1.0.4 · 16 December 2026

[GitHub Actions](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49717260066) verified and deployed `c638f88` with 89 unit passes and 81 browser passes (30 platform skips). All five new browser regressions passed against the live site in Chromium. The production check also confirmed the numerical readings below, the learner guide, all seven cached app routes and the offline touch workflow.

The v1.0.3 review targeted `50db84b`. Lab 06 previously required four interior peaks from a fixed three-second record. At 441 Hz and zero phase, only the 20 ms bins starting at 0.98 and 1.98 s qualified. Waiting could not add data. The [new check](../src/dsp/beats.ts) accepts a single gap when both peaks have neighbours and a clear dip between them.

Accepted peak times in seconds at 48 kHz, A = 440 Hz at 0°, equal 0.4 peaks:

| B phase | B = 441 Hz | B = 441.5 Hz |
|---|---|---|
| 0° | 1.000000, 2.000000 | 0.666678, 1.333322, 2.000000, 2.666678 |
| 90° | 0.750000, 1.750000, 2.750000 | 0.500000, 1.166678, 1.833322, 2.500000 |
| 180° | 0.500000, 1.500000, 2.500000 | 0.333322, 1.000000, 1.666678, 2.333322 |

The [regression table](../tests/unit/beats.test.ts) was also swept through 24 B phases (15° steps) at 44.1, 48 and 96 kHz. All 576 combinations matched the expected outcome. Maximum measured gap error was under 6 µs for those cases. The reported gaps were 0.5 s at 438 and 442 Hz, 1 s at 439 and 441 Hz, 0.667 s at 441.5 Hz and 0.2 s at 445 Hz. Unison had no beats. At 440.1 Hz the 10 s prediction exceeded the measurement window.

The local Chromium retest reproduced the review's RMS, peak-to-peak, FFT and cursor references. At 750 Hz and 48 kHz, the two square-wave transitions at sample instants give zero instead of ±1, yielding RMS `√(62/64) ≈ 0.98425`. The smoothed triangle vertices have magnitude `47/48`, yielding RMS 0.57680. Auto Set removed the scale warning at +0.5 DC while preserving RMS 0.86603. The isolated-tone estimates were 999.91 and 1,132.27 Hz. Show peak, zoom and pan returned to 0–2 kHz.

In Chromium, Firefox and WebKit, fresh-profile progress stayed at 1/11 through the demonstration and its saved snapshot, reached 2/11 after an independent attempt and stayed there on a second solution. The frequency field accepted 0.1 and 20,000 Hz and retained 750 Hz after −5.

The en-AU and pt-BR runs agreed on 999, 1,000, 144,000 analysis samples and 144,002 visible points, including the two edge samples. The 250 Hz alias gave a 4 ms cursor gap and two steps advanced the index from 1,000 to 1,002. After a paused edit from 440 to 445 Hz, the original WAV and metadata were byte-identical both in Notebook and on restoring the named snapshot after a new capture and reload. An offline 360 px touch check restored the autosaved demonstration, measured 441 Hz, labelled the 440.1 Hz prediction and accepted 438 Hz.

## Stepping through a marked trace · v1.0.5 · 16 December 2026

[GitHub Actions](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49725949476) verified and deployed `0ae2193` with 92 unit passes and 84 browser passes (30 platform skips). Six targeted Chromium cases passed on the live site: stepping, capture lifetime, frequency limits, demonstration credit, all eleven labs and alias prediction. Production checks also covered the ten beat settings, downloaded files, seven cached app routes and the offline 360 px touch workflow.

The v1.0.4 review saw the acquisition index advance from 12,143 to 12,144 while the trigger moved from 11,882 to 12,126. The [deterministic replay](../tests/unit/trigger.test.ts) reproduces both numbers: display the sweep at index 11,900, let the worker acquire 243 more samples before it pauses, then step. The stopped worker already has the later trigger. Releasing the marked sweep exposes that trigger, 61 periods later. The visible result samples agree and the cursor gap stays at 4 ms through six steps.

In a separate Chromium run with the 750 Hz example at 1 kHz, Pause followed by marking gave index 1,922 and trigger 1,902. The first step gave 1,923 and 1,906. Marking during acquisition gave 2,307 and 2,222; Step gave 2,308 and 2,290. Both runs stayed in the same epoch, advanced one sample per step and kept the cursors at 1 and 5 ms.

Notebook retained a 48 kHz capture after closing and reopening the panel, choosing Leave lab and switching to the 1 kHz Analysis example. Starting a different lab and restarting the current lab each cleared the temporary copy. The named snapshot restored both CSVs, the WAV, metadata and preset JSON byte for byte after Restart.

For the 440 + 442 Hz solution, an independent NumPy check compared all three columns against analytic sines in both the 144,000-row analysis CSV and the 144,002-row trace CSV. Maximum absolute error was below 3 × 10⁻⁸ u. Only 440 and 442 Hz exceeded 10⁻⁶ u in the three-second transform, each at 0.4 u peak. Sample indices, timestamps, trigger interpolation, measurement and FFT ranges agreed with the JSON. Every float in the mono 48 kHz WAV matched the result column. Both decoded PNGs matched the display pixels (1,072 × 536 and 600 × 536).

The ten Lab 06 review cases passed, including the 100 s prediction at 440.01 Hz and the single interior peak at 440.5 Hz. With B phase at 270° the latter record contains two interior peaks and measures 2 s. At 0.1 Hz, the 8,192-sample transform at 48 kHz covers just 170.667 ms, even when the scope spans a full ten-second cycle. The 5.859375 Hz bin readout stays visible with an explanation of the resolution limit.

On a fresh profile, the 442 Hz demonstration and its snapshot left progress at 1/11. Independent work at 438 or 442 Hz raised it to 2/11 just once. A separate 320 px Chromium run completed all eleven lessons, retained 11/11 after reload and showed 0/11 after resetting and reloading. At 360 px with touch emulation, Lab 10 explained the 700 Hz prediction only after submission and logged the corrected 300 Hz prediction in Notebook.

## Recover your last capture · v1.0.6 · 17 December 2026

[GitHub Actions](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/49995945975) verified and deployed `e316152` with 93 unit passes and 96 browser passes across Chromium, Firefox and WebKit (30 platform-specific skips). The local suite also passed after resuming the timed-out Firefox demonstration and remaining WebKit cases. The deployed scripts, styles, fonts and guide matched the local production build byte for byte.

Nine targeted Chromium cases passed on the live site: stepping, recovery, frequency limits including the 0.1 Hz warning, half-cycle feedback, demonstration credit, 3D controls, the full curriculum, CSV and JSON round trips, and alias prediction. The 320 px curriculum run retained 11/11 after reload and 0/11 after reset and reload. All seven cached app routes matched the deployed build. At 360 px with touch emulation, the offline lab recovered a byte-identical WAV.

On a fresh profile, the eleven intermediate exercises from the v1.0.5 review awarded credit only for cancellation and beats. Closing the tab and reopening the laboratory retained 2/11 and the original WAV. Clearing an older recording from one tab preserved a newer recording made in a second tab. With IndexedDB blocked, restarting a lab before the worker replied still left the samples available in that tab. A separate local ten-second recording recovered all 480,000 analysis samples and 480,002 trace points. An injected quota failure left the new recording in memory and the previous one on disk.

On the live site, switching from the 440 + 442 Hz solution to Lab 07 at 60° and recovering the samples kept the current angle, notes and progress. Both CSVs, metadata and WAV matched the original bytes. A named snapshot restored those files and preset JSON after a different capture and reload. NumPy checked every A, B and result value in 144,000 analysis rows and 144,002 trace rows against the analytical sines (maximum absolute error below 3 × 10⁻⁸ u). Every float in the WAV matched the CSV result. Both PNGs decoded to the exact display pixels.

At 2 Hz, marks at 0 and 0.25 s gave Δy = 0, Δt = 250 ms and a 4 Hz reciprocal. Lab 01 identified the opposite slopes and withheld credit. The tests also cover reversed cursor order, a crest and trough, two falling crossings and full rising cycles at both screen edges. At 60° in Lab 07 the radius error was 0.2929. All 360 points predicted at one-degree intervals along the reference ellipse fell on lit pixels of the scope canvas.

The [orbit profiler](../scripts/measure.mjs) ran two 60 s orbits of local build `spectralab-76613ce6a655` in Chromium 160 on Apple M5 Pro Metal. Standard and Lambert lighting each rendered 3,600 frames at 1,354 × 622, with no resolution reductions and 16.7 ms p95 frame time.

A second AudioWorklet measured the local Lab 02 monitor after its gain control for ten minutes, following a one-second warm-up. At 48 kHz it received 28,800,000 finite samples, with 60,000 rising crossings exactly 480 samples apart and no missing input blocks. This checks continuity for a steady 100 Hz tone. Physical speaker quality and transitions under heavy load still need listening tests.

## Switch between tones and sweeps · v1.0.7 · 17 December 2026

[GitHub Actions](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/50021717834) verified and deployed `a6c722e` after 94 unit passes and 118 browser passes across Chromium, Firefox and WebKit (32 platform-specific skips). Fourteen targeted Chromium cases passed on the live site. The footer showed `v1.0.7 · a6c722e` and all seven app routes matched the deployment. The scripts, stylesheet, fonts and guide matched the local production build `spectralab-04f577c90ce9` byte for byte.

The review was replayed in disposable profiles against [v1.0.6 `e316152`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/tree/e316152) and [the v1.0.7 changes](https://github.com/dmoliveira/spectralab-3d-oscilloscope/compare/v1.0.6...a6c722e). Seven existing capture, export, display and sharing cases passed on v1.0.6 before the additional checks below.

### SL-01 · Tone and sweep settings

On v1.0.6 both 440 and 594.81 Hz came back as 220 Hz after selecting Chirp then Sine. Both FFT estimates were 219.96 Hz. [The waveform fix](https://github.com/dmoliveira/spectralab-3d-oscilloscope/commit/366eed7) changes `src/state.ts`, `src/controls.tsx` and `src/lab.ts`. The exact fields and generator labels now return to 440 and 594.81 Hz. The respective estimates were 440.04 and 594.80 Hz at 48 kHz with an 8,192-point Hann window. The raw bin centres were 439.453125 and 597.65625 Hz.

`tests/browser/analysis.spec.ts` checks both channels, the 220–880 Hz defaults, independent edits, one-step undo/redo and a saved legacy Chirp. `tests/unit/dsp.test.ts` checks shared links, descending sweeps and invalid frequencies. Touch emulation also exercised both 3D waveform buttons. A separate upgrade check loaded the candidate in a profile populated by v1.0.6. The 315.5–1,520 Hz, 3 s sweep, notes, two named snapshots and original Lab 04 recording survived. A new snapshot then retained both that sweep and a 594.81 Hz fixed tone after reload.

### SL-02 · Recovery and reload

Two timing issues reproduced on v1.0.6. A Lab 10 reply held across **Skip** overwrote a later Lab 02 recording from another tab. Reloading the plain lab URL immediately after **Next** could reopen Lab 06 before Lab 07 autosaved. [Capture ordering](https://github.com/dmoliveira/spectralab-3d-oscilloscope/commit/f0ca920) and [immediate transition saves](https://github.com/dmoliveira/spectralab-3d-oscilloscope/commit/a19243e) changed `src/io.ts`, `src/lab.ts` and `src/panels.tsx`.

The [first CI run on `b69623c`](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/runs/50018236046) exposed a narrower race: Chromium could reload before IndexedDB opened. The browser test now deliberately interrupts that operation. [The fix](https://github.com/dmoliveira/spectralab-3d-oscilloscope/commit/a6c722e) temporarily keeps pending settings and notes in the tab. Ten consecutive switches with a reload in the same JavaScript task restored the correct lab and notes, cleared the pending copy and kept the original samples separate. Invalid and stale pending data were ignored.

In `tests/browser/acquisition.spec.ts`, the older reply remained downloadable in its own tab and the newer metadata survived reload. Lab 07 remained active on immediate reload. A second reload after editing to 60° retained radius error 0.2929; recovering Lab 06 left the paused XY pixels unchanged. With IndexedDB blocked, restarting before the worker replied left a tab-only download that disappeared on reload. A stale clear preserved another tab’s newer WAV. An injected quota failure kept a replacement in memory and preserved the previous ten-second capture on disk (480,000 samples, 480,002 visible points).

### SL-03 · Fullscreen

In top-level, headed Chrome 159 and Chromium 160 on macOS, v1.0.6 accepted a trusted automated click with user activation. `fullscreenEnabled` was true and `fullscreenchange` reported the HTML element. The reported entry failure did not reproduce. The label did stay unchanged, an Escape delivered to the page could close the lesson instead of exiting, and a forced `NotAllowedError` went unhandled.

[The fullscreen changes](https://github.com/dmoliveira/spectralab-3d-oscilloscope/commit/67b662a) in `src/main.tsx` and `src/lab.ts` follow browser state. `tests/browser/bench.spec.ts` checks browser, key and button exits, re-entry, denied requests and missing support. In Chrome, a 45 px B phase drag produced 90° and undid to 0° before, during and after fullscreen, including explicit viewport resizes. Firefox 162 and WebKit 27.2 also reported entry, Escape exit, re-entry and button exit in order. A Chromium iframe denied fullscreen by Permissions Policy displayed the unavailable message without an error. These are automated pointer events, not a manual physical click.

### SL-04 · Export integrity

No export defect reproduced. `tests/browser/lab.spec.ts` and `tests/browser/analysis.spec.ts` exercised CSV, preset import and CRT labels. [Additional coverage](https://github.com/dmoliveira/spectralab-3d-oscilloscope/commit/53162cc) in `tests/browser/acquisition.spec.ts` checks Unicode, blank lines and the preset URL in Markdown. JSON and share links reopened muted in separate fresh profiles with the same signal settings and empty notes.

After reload in Lab 07, both CSVs, float WAV and metadata matched the original Lab 06 downloads byte for byte. An independent NumPy check verified indices, timestamps, trigger, ranges and all three signal columns against 440 and 442 Hz analytical sines. Maximum absolute error was below 3 × 10⁻⁸ u over 144,000 analysis samples and 144,002 visible points. Every WAV float matched the result column. The decoded scope and spectrum PNGs matched the complete canvas pixels, including axes, labels and traces. A named snapshot restored the four files and preset after recapturing and reloading.

### P3 · Progress, devices and performance

[Lesson activity](https://github.com/dmoliveira/spectralab-3d-oscilloscope/commit/b9e89df) changes `src/lab.ts`, `src/panels.tsx` and `src/style.css`. `tests/browser/lab.spec.ts` checks attempts, skips, replays, demonstration credit, persistence and reset. Four completions from v1.0.6 stayed at 4/11 after skipping Lab 05. The intermediate eleven-lab replay showed nine skipped and two completed. The 320 px curriculum retained 11/11 across reload, then 0/11 after reset. The offline 360 px touch-emulated workflow recovered a byte-identical WAV.

`node scripts/measure.mjs` ran two 60 s orbits in Chromium 160 on Apple M5 Pro Metal at 1,354 × 622. Both lighting modes rendered 3,601 frames at 60.00 FPS with 16.7 ms median frame time and zero scaled frames. The p95 frame times were 16.8 ms for standard lighting and 16.7 ms for Lambert.

On the live site a post-gain AudioWorklet measured four 594.81 Hz tones and three 220–880 Hz sweeps across six switches. The measured slopes were within 0.01 Hz/s of 330 Hz/s. A separate ten-minute run on `b69623c` at 48 kHz measured 28,800,000 samples from Lab 02’s 100 Hz tone. All 60,000 rising crossings were 480 samples apart. Neither run reported missing input blocks or non-finite samples.

Safari 26.4 declined a WebDriver session because remote automation was disabled. The WebKit check used Playwright. Touch gestures were emulated and audio was measured digitally; physical touchscreen use and speaker listening remain unverified.

## Boundaries

The 3D instrument is procedural. The displays use Canvas textures; the helix and harmonic stack are adjustable projections, and the history views show display slices. Signal edits restart a deterministic acquisition epoch, with a one-buffer listening crossfade for live replacements. WAV is float32 only. Saved captures retain raw samples for export, while reopening a patch starts a new run. The worklet consumes Worker-generated samples rather than taking over synthesis. A stalled Worker can interrupt audio.

Automated browser engines do not replace testing installed Safari, real touch hardware or listening on speakers. Audio stress under changing loads, a 30-minute memory soak, GPU-specific latency study, independent learner trial, full accessibility audit, offline upgrade/rollback and advanced curriculum are outstanding. The [engineering notes](engineering.md) give units, conventions and replay limitations.
