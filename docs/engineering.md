# Signal path, conventions and reproducibility

SpectraLab simulates normalised time signals, not calibrated volts or optical spectra. A peak of 1 is the amplitude reference. Arithmetic preserves raw scale, including over-range sums.

```mermaid
flowchart LR
  K[Knob / exact field / lesson] --> P[Validated patch]
  P --> W[Worker: two sources and mixer]
  W --> F[Biquad or bypass]
  F --> R[Raw Float32 ring]
  R --> D[Trigger, measurements and FFT]
  R --> E[Capture: A, B, result]
  D --> C[CRT canvases and 3D textures]
  D --> L[Lesson evidence]
  R --> A[AudioWorklet: DC block and soft limit]
  A --> V[Monitor gain]
```

## Clocks and ownership

- [`engine.ts`](../src/dsp/engine.ts) takes an explicit clock and caller-owned arrays. Phase accumulates in turns. A sine is `peak × sin(2π × (turns + phase/360)) + offset`. The user-facing angle and v1 file angle are **degrees**; 360° and 0° give the same samples. Time is seconds; `duty` is a percentage.
- The silent Worker follows monotonic time. When listening, four 512-sample buffers circulate through a `MessageChannel`. The AudioWorklet returns consumed buffers to request more. This uses **one Worker producer** throughout, so a second oscillator never drifts relative to the display. It trades extra buffering and potential starvation under load for a small worklet. Worklet output is mono with a first-order DC blocker, `0.35 tanh(x)` limiter and smoothed listening gain.
- Acquisition is 48 kHz. A configuration requiring fresh history starts a deterministic epoch and pre-rolls a complete window. Within an epoch, sample indices are monotonic; a source edit is a new run, not sample-continuous automation. Stale UI revisions are rejected. Paused edits recompute a complete frame. A step advances the paused clock by one sample.
- [`scope.ts`](../src/dsp/scope.ts) places the crossing `floor(ceil(10 × time × fs) / 4)` samples from the left. The 10 × 8 graticule maps `10 × time` seconds and `8 × gain` units. Dots indicate sparse samples. The compressed trace preserves extrema in time order. XY uses equal scales.
- Square, pulse and saw use polynomial edge correction by default. Triangle uses corner smoothing. Ideal mode samples the formula directly. Neither correction nor source band limiting guarantees that nonlinear products are alias-free. White noise uses a seeded 32-bit LCG with uniform range [−1, 1). A linear chirp integrates the midpoint frequency per step.
- Both the faceplate and Controls use `waveform()` for shape changes. Each channel’s `hz` remains the active dial value. Crossing into or out of Chirp swaps it with the optional `alternateHz` in one undo step. A v1 source without this field keeps its stored `hz`, `endHz` and `seconds`. Its first new sweep starts at 220 Hz, or its first fixed tone after a legacy Chirp starts at 440 Hz.
- The **teaching sampler** uses ideal samples on both channels, whether selected in FFT, Analysis or a lesson. At 1 or 2 kHz it bypasses edge and corner correction before mixing and filtering. Its one-second rectangular DFT is visual only. The configured `ideal` preference stays in the preset and applies again when the sampler is off. A 750 Hz triangle at 0° and 0.4 peak now reaches 0.4 u at 1 kHz; smoothing those sparse corners used to reduce it to about 0.014815 u.
- Fourier square sums `4 sin(kθ)/(πk)` for odd positive `k` strictly below Nyquist. Biquads use normalised coefficients and transposed direct form II. A and B are pre-filter; result is post-filter.

## Beat spacing in Lab 06

The worker checks a fixed three-second simulation when the settings change, independent of the scope timebase and the acquisition clock. For two active, zero-offset sines in A+B, the generator settings predict a rate `|fA − fB|` and, for a nonzero rate, its reciprocal spacing. Equal frequencies have no periodic beats. A predicted gap of three seconds or longer cannot fit between two interior peaks.

The [envelope detector](../src/dsp/beats.ts) takes only the sampled sum and sample rate. It smooths squared amplitude with a 40 ms Hann window every 10 ms. Lab 06 limits the check to beats up to 20 Hz and tones at least 100 Hz from DC and Nyquist to separate envelope and carrier. A flat record or a power swing below 10% of maximum is insufficient. Each peak must lie in the top tenth of the swing, have neighbours on both sides and be separated from the next peak by a dip below midrange. A parabola through three points refines its time.

Two accepted peaks suffice for one gap. For more peaks, each gap must agree with the mean to within one hop. The measured spacing is `(last time − first time) / (peak count − 1)`. Only an independent attempt with the required settings and a measured interval earns credit. The **Try 442 Hz** example remains a demonstration when autosaved or restored.

## Trigger and measurement intervals

The detector scans each new sample pair once, independently of redraws. A rising edge arms below `level − 0.0001 u`; a falling edge mirrors that rule. A crossing is linearly interpolated in absolute sample coordinates. Accepted crossings must be at least `holdoff × fs` samples apart (10⁻⁷ sample rounding allowance). Hysteresis, the next pair and the last accepted time survive block boundaries and ring wrap. A new epoch or a change of mode, source, level, edge or holdoff rearms the detector.

Auto and Normal can use pre-roll. Auto shows a free-running trace without a recent edge. Normal retains a copy of the last triggered sweep while waiting, or shows an untriggered preview if none exists. Inspect distinguishes those states. Single starts at the acquisition head, ignores earlier crossings and stops once the first new edge has enough post-trigger samples to draw the sweep. Run rearms it. If the stop falls inside a monitor buffer, the worker pads the rest with silence without advancing the sample clock.

Inspect and the pocket meter use the last `max(ceil(10 × time × fs), round(0.1 × fs))` **result** samples at the reported acquisition index, independent of generator frequency. The index is the first sample not yet acquired. The measurement and FFT can be newer than a held trace. Crossing rate counts intervals between rising crossings of the interval mean, using fractional positions. It requires at least two crossings and peak-to-peak amplitude above 10⁻⁶ u. It does not infer a fundamental for mixed signals or noise.

**Marked trace.** Pause shows the worker’s final sweep. Marking a period while running pins the displayed sweep and its trigger before asking the worker to pause. The sample index still comes from the stopped worker. Stepping releases the pin, advances once and publishes the latest eligible sweep in a single worker command. The cursor offsets from the left edge stay fixed. In the 750 Hz example at 1 kHz, new rising edges occur every four samples. The trigger can advance by many periods on release, then stay put for several single steps.

**Rate versus period.** `stats.hz` is the raw rate `intervals × fs / (last − first)` using every rising mean crossing in sample units. Its reciprocal is the **Mean interval**. The [period detector](../src/dsp/period.ts) uses only the result samples. It needs AC RMS above 10⁻⁷ u and at least three complete cycles. It tests one to eight rising crossings per cycle, shortest first. Below eight samples per crossing interval it tests only one: a longer delay could line up better solely because of aliasing. Each candidate uses matching endpoints and excludes any trailing partial cycle from `stats.cycles`. The number of passes is bounded and work is linear in the sample count.

**Waveform agreement.** For each corresponding crossing, the candidate spacing must explain both the individual gap and cumulative elapsed time to within 2% of the running cycle length or half a sample, whichever is larger. At eight or more samples per cycle, three groups of complete cycles must also have consistent energy. The detector compares the waveform with a copy delayed by one candidate cycle over the overlapping record. Symmetric sine interpolation handles fractional delays, including sparse sines. The RMS difference is relative to AC RMS, with allowances for timing resolution and curvature. Aligned sharp resets are excluded from interpolation; at least half the comparisons must remain. Ambiguity leaves the raw rate available without automatic marks.

**Two-level steps.** Each transition is known only within a one-sample bracket. Fit a line to rising edge positions versus cycle number. For both rising and falling edges separately, subtract `i × spacing` from edge `i`: a common phase exists only if the residual range is at most one sample. The extreme residuals constrain the spacing. Try at most eight corrections to fit both polarities, otherwise report only the interval. This allows alternating 11- and 12-sample gaps at 4,100 Hz while rejecting changing duty and drift. The fitted duration is `cycles × period`.

**Cursor precision.** The automatic tool checks the visible trace too, allowing twice the timing tolerance for cumulative drift between independently interpolated records. It chooses the pair of matching rising crossings closest to the confirmed spacing, skipping intervening lobes. A short view can rely on the wider measurement record but must show both endpoints. `1/|Δt|` always uses the actual cursor gap. Inspect warns about sparse interpolation and sample-limited step timing. Its separate multi-cycle estimate `N/Δt` counts complete waveform cycles over their measured or fitted duration. Below eight samples per cycle and 500 sample intervals between endpoints, half a sample can bias the duration by more than 0.1%. For these short, sparse records the detector also fits all rising crossings. Both the original and fitted spacing must pass the steadiness checks to use the fit.

## Bench effects

The optional pocket meter reads the same result RMS and interval as Inspect. The analogue scale ends at 1 u; the digital value reports over-range readings. Power changes stop or start acquisition immediately. An exponential charge envelope (780 ms warm-up, 940 ms discharge) drives the LED, readouts, vertical deflection and phosphor afterglow. Reversing the switch mid-fade continues from the current brightness. Reduced motion skips the power transition and holds the grain still. Clean precision mode removes both effects.

CRT grain is a cached display texture. It can appear in a CRT PNG, but never enters the sample ring. Switches, knobs and capture use a separate, opt-in Web Audio output. Neither this output nor the listening monitor enters the WAV. Bench preferences live in local storage separately from experiment presets; sound permissions are not saved.

## Read a spectrum

The forward transform uses a negative exponent and no scale. The inverse divides by N. Windows are periodic: for Hann, `w[n] = 0.5 − 0.5 cos(2πn/N)`. Default N = 8,192, sample rate = 48,000 Hz, nominal hop = N/2, observation = 170.67 ms. The UI can coalesce updates. The history plots retain the latest 100 displayed slices, not a gap-free STFT recording.

For a real signal, keep k = 0 through N/2. Let `c = 1` for DC and Nyquist, otherwise `c = 2`. Bin frequency is `k fs/N`:

| Quantity | Formula |
|---|---|
| Peak, bin-centred | `c abs(X[k]) / sum(w)` |
| dB, reference 1 u peak | `20 log10(max(peak, 1e−6))` |
| PSD, u²/Hz | `c abs(X[k])² / (fs sum(w²))` |
| Phase | `atan2(Im, Re)` at the window start; hidden below the floor |
| RMS | `sqrt(mean(result²))`; AC RMS removes the interval mean |

Peak-bin frequency is discrete. A value can be accurate for its bin without being an accurate estimate of a continuous tone. The scope statistics use a labelled interval; do not compare a fraction of a cycle with the theoretical full-cycle RMS.

For a single sine or cosine with a tapered window, [the analyser](../src/ranges.ts) fits a parabola to the log magnitudes of the strongest bin and its two neighbours. It reports the vertex separately and leaves the recorded values intact. It skips the fit for silence, multiple active sources, products, edge bins, rectangular windows and the teaching DFT. Below one bin spacing (`f < fs/N`) the transform covers less than one cycle. The analyser explains this limit and omits the estimate even if the scope shows a longer interval.

A sampled frequency folds into the interval [0, fs/2]. In Lab 10 the learner submits a prediction before seeing feedback. The comparison uses the measured direct DFT peak and the same ±1 Hz tolerance as the lesson check. The explanation of the 700 Hz tone folding to 300 Hz applies only to the original 1 kHz experiment.

Auto range considers prominent local maxima above the noise floor, allows headroom and stops at Nyquist. It uses the full band for white noise. Log plots start no lower than the first positive bin; Inspect lists DC separately. Manual and Locked retain their limits as the signal changes. Only Manual allows Auto Set to refit them. Old v1 presets default to Manual from 0 Hz.

Layout, plot, range, gain and vertical centre changes reuse the same acquisition. The two canvases supply both the 3D textures and Notebook PNGs. Their [view annotations](../src/axes.ts) identify the measured path, pre-filter A/B comparison or independent illustration. Cursor times are offsets from the fractional left edge. Δy, zero-crossing snaps and rising mean crossing positions use linear interpolation. Inspect shows nearest raw samples separately. Mark one period freezes the visible sweep; displayed time rounding never moves the cursors.

Lab 01 checks the direction of the displayed sine near each cursor, using a one-sided slope at a screen edge. A rising and a falling crossing half a cycle apart prompt an explanation of `1/|Δt|`. A crest and a trough can have the same gap but do not trigger that hint. Only consecutive rising crossings of the 2 Hz exercise earn credit.

## Files and privacy

**Share** serialises a strict version-1 settings object in a URL fragment (8 KiB limit). JSON imports are bounded to 1 MiB and validated before use. Unknown fields and versions are rejected. Saved sessions use IndexedDB, lesson completion uses local storage, and versioned assets use Cache Storage. The static site has no analytics or server-side recording. Only a deliberate external link opens Stripe or GitHub.

`labs-1` remains the list of completed lesson indices. `lab-activity-1` tracks attempts and explicit skips separately. Completion takes precedence. Viewing a lesson or exploring the beat demonstration leaves activity alone. Reset clears both keys.

**Capture** pins the visible time trace when clicked, stops acquisition and refreshes the trailing statistics and FFT. While that trace is pinned the legend reads **Captured trace**. Editing a generator recomputes a **Paused preview** and keeps both original sample downloads and metadata in Notebook. PNGs reflect the current displays.

Edits, including changing the sample rate in Analysis, retain the attached recording. Loading a different experiment, restarting or reloading detaches it. Notebook keeps one recovery copy in IndexedDB, separate from autosave and named snapshots. A new capture replaces that copy. If browser storage fails, the tab keeps a copy in memory. The worker reply must match the requested sweep’s revision and epoch. A reply that arrives after a lab change goes to recovery without attaching to the new lab.

The capture time is `performance.timeOrigin + performance.now()` at the request, in epoch milliseconds across tabs. Each write compares that time with the stored recording inside the same read/write transaction. A late result with an older or equal timestamp stays in its own tab. Clearing checks the stored timestamp in the same way so a stale tab cannot delete a newer recording.

Changing experiments starts an autosave immediately. Consecutive setting and note edits within the experiment autosave after 500 ms without edits. While an autosave is writing to IndexedDB, a temporary `sessionStorage` copy holds the settings and notes in that tab. A reload can interrupt the write even before the database opens. The plain URL resumes a validated interrupted save if it is newer than the stored one, then retries the write. Lesson and preset links take precedence. Named snapshots and samples never enter this temporary copy.

**Recover last capture** attaches the original records for export without loading a patch, changing notes or evaluating a lesson. **Save snapshot** pairs the current patch and notes with the attached records. Reopening starts the patch muted; its attached samples remain available independently. Clearing recovery leaves named snapshots intact. Older snapshots still export their original trailing record. Autosave omits sample data.

- Both CSVs use `sample_index,time_s,a,b,result`. Time is relative to the start of the capture epoch. Values round-trip Float32.
- **CSV** (`capture.csv`) ends at the stopped acquisition index and covers at least the visible duration, transform length and 100 ms. Metadata's top-level `firstSample` and `count` refer to this file. `measurementRange` and `fftRange` are absolute, end-exclusive sample intervals. The final N samples reproduce the transform at capture.
- **Visible trace CSV** (`trace.csv`) includes the raw points bracketing the display edges, `ceil(10 × time × fs) + 2` in total. In Metadata, `visibleTrace` contains the first sample, count, fractional offset, lock state and original trigger (`null` for a free run or preview). A held trigger can differ from the current preset. Plot `(sample_index − displayRange[0]) / sampleRate` and clip at ten divisions. Interpolate the indicated source at `visibleTrace.trigger.sample` to recover its level.
- **Metadata** pins the epoch, revision, sample rate, preset, ranges and transform convention at capture. `sampling.configuredIdeal` records the preset preference; `sampling.effectiveIdeal` records whether edge correction was bypassed. For older snapshots the preset flag describes both. Changing a display setting or reopening the snapshot does not rewrite these values.
- WAV: little-endian, mono, IEEE float32, unscaled result at the capture rate. Some players clip values above unity.
- Markdown: local annotations and a preset URL. PNG exports the selected CRT canvas. Clean mode reduces display effects.

## Independent check

Open the solved [opposite sines](../public/examples/opposite-sines.json) through Notebook → Import preset. Capture and export CSV plus Metadata into one directory. With NumPy installed, run:

```sh
python3 docs/reproduce.py /path/to/capture.csv /path/to/metadata.json
```

Or with `uv`:

```sh
uv run --no-project --with numpy python docs/reproduce.py capture.csv metadata.json
```

At 48 kHz, the first 4,800 samples cover 44 cycles. Expect RMS(A) and RMS(B) ≈ 0.2828427, RMS(result) below 0.000001. Try the [beat capture](experiments.md#2-beat-rate-or-a-new-spectral-line) next. The same script uses direct complex projections over three seconds.

## Reference fixtures

[`scripts/reference.py`](../scripts/reference.py) uses NumPy and SciPy independently of the browser engine. To regenerate the committed [reference values](../tests/unit/reference.json) and run the comparisons:

```sh
uv run --no-project --with numpy --with scipy python scripts/reference.py
node_modules/.bin/biome format --write tests/unit/reference.json
npm test
```

The fixture records inputs, samples, expected statistics and absolute tolerances with their rationale. It uses a periodic Hann window and a second-order Butterworth high-pass, discarding half a second for filter settling. For the square wave the comparison is of dominant bin indices, since the default generator smooths edges. [Unit tests](../tests/unit/review.test.ts) compare unrounded values; [browser tests](../tests/browser/analysis.spec.ts) check what learners see.

The [measurement matrix](../tests/unit/measurements.test.ts) also checks all nine FFT sizes across four windows, integrated power, both teaching rates and all waveform modes. [Acquisition tests](../tests/browser/acquisition.spec.ts) exercise the trigger controls, sample magnifier, meter and downloaded files through the UI.

Lab 05 requires two active 440 Hz sines at peak 0.4 and a residual strictly below 0.005 RMS. The complete-cancellation explanation uses ≤ 10⁻⁷ RMS to allow for floating-point rounding. At 179° the remaining 0.00494 RMS earns a pass; at 180° the samples cancel within that floor.
