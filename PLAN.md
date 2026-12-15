# SpectraLab OS-8800 • engineering log

The shipping target is a local-first, introductory signal processing laboratory. Public project slug: `spectralab-3d-oscilloscope`. Source brief: SpectraLab OS-8800, edition 2.0.

## Delivered

- [x] M0 — typed patches, deterministic block renderer, FFT, inverse transform, numerical and integration fixtures.
- [x] M1–2 — calibrated Canvas and Three.js bench, dial picking, dual generators, cancellation and optional audio.
- [x] M3 introductory curriculum — ten measured experiments, mathematical projections, notebook, CSV/WAV/PNG/JSON/Markdown, accessibility controls, offline shell and deployment checks.
- [x] Selected extensions — four biquad filters, a measured hum-rejection lab, direct DFT sampler, bounded spectrogram and waterfall, printable worksheet and teacher material.

Published [GitHub Pages build](https://dmoliveira.github.io/spectralab-3d-oscilloscope/) at `8ed9ad1`. All five production smoke checks passed. Evidence: [release report](docs/release.md). The introductory product is usable; the full field-guide acceptance contract has outstanding items.

## Next concrete task

Profile the 60 s camera orbit on a hardware-accelerated browser. Run `node scripts/measure.mjs` after `npm run build` and inspect the GPU renderer string. The automated Apple M5 Pro run used SwiftShader and missed the frame-time target despite fewer draw calls. Compare the same path with hardware acceleration and reduced shaders before changing trace quality.

## Backlog

1. M3 quality: real Safari and touch usability, zoom/contrast audit, timed audio and memory soaks, adaptive rendering on software GPUs. Add continuous frequency automation across parameter changes, a labelled FFT-refill transition, holdoff across independent frames and indexed sample replay with checksum. Improve phase projections for non-sine signals. Add precision controls for individual Fourier terms and offline update prompts.
2. M4 analysis studio: editable DFT winding vectors and inverse synthesis, calibrated STFT history and reconstruction, patch cables, stable cascades, Bode views, FIR, padded convolution, correlation, extra analytic/noise sources, bounded expression editor and seeded challenges.
3. M5 extended laboratory: quantisation/dither, standing waves and resonance, analogue/digital communications, wavelets, Hilbert/Laplace/Z transforms, estimation, optional microphone, local audio files, MIDI and presentation mode.
4. M6 research studio: Mel and MFCC inspection, real/complex baselines and documented optional learned models. Require independent numerical fixtures, training data provenance and transparent comparison metrics before exposing controls.
