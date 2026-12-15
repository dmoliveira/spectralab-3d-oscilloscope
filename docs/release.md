# SpectraLab OS-8800 · introductory release

**Application revision:** `f1311aa` · tree `0cbdfed`. The project is a static laboratory. The first ten experiments plus the optional notch exercise have working presets, measurement checks and debriefs. See [the backlog](../PLAN.md) for later milestones.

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
```

The development machine used macOS on Apple M5 Pro, Node 26.15.0 and npm 11.21.3. CI pins Node 24.17.0. `npm run dev` was used for manual screenshots; Playwright serves the production build at the nested project path. The independent Python check used NumPy 2.5.5.

| Check | Observed evidence |
|---|---|
| Unit and integration | 19 passing tests for oscillator conventions, irregular blocks and ring wrap, FFT endpoints, forward/inverse round trip, independent filters and projections, strict import and all eleven pass/near-miss checks |
| Browser interaction | 9 passing browser cases; six Chromium-specific matrix entries intentionally skipped in Firefox/WebKit. All three engines cover the opening lesson, undo, keyboard entry, audio activation, share/reload, capture and preset import. |
| Chromium specifics | Front, bench and oblique ray picking, cancellation of a gesture, occlusion from behind, no-WebGL fallback, all eleven labs at 320 CSS pixels, clean mode, no sound device and offline reload |
| Independent cancellation capture | 8,192 samples at 48 kHz. First 100 ms: A and B RMS 0.282842713 each; sum RMS 1.42 × 10⁻¹⁶ in the measured run. Spectral residual below −120 dB. |
| Independent beat capture | 144,000 samples. Direct 440 and 442 Hz projections each 0.300000 peak; 2 and 882 Hz both 0.000000 to six decimal places. |

## Rendering evidence

Chromium 160.0.8195.19 headless, 1,440 × 900, ANGLE Vulkan SwiftShader. Simulated 10 Mbps and 50 ms latency, service worker disabled. Timing is to the first available projected knob and sample index. The 60 s scripted case orbit measures animation-frame intervals, not audio deadlines.

| Run | Resources, encoded | First ready | Draws | Triangles | FPS | p50 / p95 |
|---|---:|---:|---:|---:|---:|---:|
| Initial profile | 349,776 B | 984 ms | 351 | 62,238 | 13.37 | 66.7 / 100.1 ms |
| Static case batches and adaptive drag resolution | 351,137 B | 1,464 ms | 121 | 62,238 | 11.77 | 66.7 / 200.0 ms |

Startup met the 3 s target in these runs. Batching reduced draw calls; these software-rendered results **miss the 60 FPS target** and do not demonstrate a frame-rate gain. The two local runs were not isolated hardware benchmarks. Static, locked sine traces avoid redundant scene draws. No smoothness claim is made for physical devices.

Screenshots: [bench](images/instrument.webp), [front](images/front.webp), [rear](images/rear.webp), [controls](images/controls.webp), [CRT](images/main-crt.webp), [cancellation](images/cancellation.webp), [beats](images/beats.webp), [helix](images/helix.webp), [notebook](images/notebook.webp), [phone](images/phone.webp).

## Boundaries

The 3D instrument is procedural. The displays use Canvas textures; the helix and harmonic stack are adjustable projections, and the history views show display slices. Signal edits restart a deterministic acquisition epoch, with a one-buffer listening crossfade for live replacements. WAV is float32 only. Saved captures retain raw samples for export, while reopening a patch starts a new run. The worklet consumes Worker-generated samples rather than taking over synthesis. A stalled Worker can interrupt audio.

Automated browser engines do not replace testing installed Safari, real touch hardware or listening on speakers. The 10-minute audio stress test, 30-minute memory soak, GPU-specific latency study, independent learner trial, full accessibility audit, offline upgrade/rollback and advanced curriculum are outstanding. The [engineering notes](engineering.md) give units, conventions and replay limitations.
