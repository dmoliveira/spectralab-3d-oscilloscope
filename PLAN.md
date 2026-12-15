# SpectraLab OS-8800 • engineering log

The shipping target is a local-first, introductory signal processing laboratory. Public project slug: `spectralab-3d-oscilloscope`. Source brief: SpectraLab OS-8800, edition 2.0.

## Delivered

- [x] M0 — typed patches, deterministic block renderer, FFT, inverse transform, numerical and integration fixtures.
- [x] M1–2 — calibrated Canvas and Three.js bench, dial picking, dual generators, cancellation and optional audio.
- [x] M3 introductory curriculum — ten measured experiments, mathematical projections, notebook, CSV/WAV/PNG/JSON/Markdown, accessibility controls, offline shell and deployment checks.
- [x] Selected extensions — four biquad filters, a measured hum-rejection lab, direct DFT sampler, bounded spectrogram and waterfall, printable worksheet and teacher material.
- [x] M3 orbit profile — both standard and diffuse-only lighting sustained 60 FPS at full resolution on Apple M5 Pro Metal. SwiftShader missed the target in both run orders. See the [renderer comparison](docs/release.md#rendering-evidence).
- [x] Bench customisation — six finishes, six rooms, two sticker positions, signed rear plate, pocket RMS meter, CRT power and grain effects, optional mechanical sounds, searchable commands and ten reversible Visual maths examples.
- [x] Offline updates — check for new pages on navigation, notify open tabs when a release is ready and keep the installed laboratory available offline.

[Live laboratory](https://dmoliveira.github.io/spectralab-3d-oscilloscope/) · [Pages deployments](https://github.com/dmoliveira/spectralab-3d-oscilloscope/actions/workflows/pages.yml) · [Release evidence](docs/release.md). The introductory product is usable; the full field-guide acceptance contract has outstanding items.

## Next concrete task

Isolate the SwiftShader bottleneck during a drag. Compare fewer triangles on the case and knobs with the current geometry at the same drawing-buffer size. Use the 60 s orbit in `node scripts/measure.mjs --software`, record p95 and scaled frames, and check that release and cancellation restore full detail. Keep trace precision and dial picking intact.

## Backlog

1. M3 quality: real Safari and touch usability, zoom/contrast audit, timed audio and memory soaks, adaptive rendering on software GPUs. Add continuous frequency automation across parameter changes, a labelled FFT-refill transition, holdoff across independent frames and indexed sample replay with checksum. Improve phase projections for non-sine signals. Add precision controls for individual Fourier terms.
2. M4 analysis studio: editable DFT winding vectors and inverse synthesis, calibrated STFT history and reconstruction, patch cables, stable cascades, Bode views, FIR, padded convolution, correlation, extra analytic/noise sources, bounded expression editor and seeded challenges.
3. M5 extended laboratory: quantisation/dither, standing waves and resonance, analogue/digital communications, wavelets, Hilbert/Laplace/Z transforms, estimation, optional microphone, local audio files, MIDI and presentation mode.
4. M6 research studio: Mel and MFCC inspection, real/complex baselines and documented optional learned models. Require independent numerical fixtures, training data provenance and transparent comparison metrics before exposing controls.
