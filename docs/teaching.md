# Teaching with the virtual oscilloscope

[Open the learner guide](https://dmoliveira.github.io/spectralab-3d-oscilloscope/guide.html) · [Print the worksheet](https://dmoliveira.github.io/spectralab-3d-oscilloscope/guide.html#worksheet) · [Try a new problem](experiments.md)

**Objective:** a learner can distinguish a generator setting, a measured property of samples and a display setting, then use that distinction in an unfamiliar situation.

## Set up a pair

1. Start with the [phase lab](https://dmoliveira.github.io/spectralab-3d-oscilloscope/#lab=5). Use a supported browser at normal zoom. Open once online before an offline class. Check the link on the actual classroom device.
2. Choose **Front** for a projector. Use **Controls → Display → Clean precision mode** if glow obscures detail. Keep sound off. A missing audio device doesn't affect the experiment.
3. Assign a driver to make one change and an observer to record the prediction, fixed settings and numerical result. Swap roles after each measurement.
4. Ask for a falsifiable prediction. “It gets quieter” is a start. “Moving B to the opposite point leaves both generators active and the sum below 0.005 RMS” is testable.
5. Choose **Capture**, add notes and save a named snapshot before a second trial. If you switch labs first, use **Notebook → Recover last capture** to retrieve the original data. Use **Reset lesson progress** between groups. This clears attempted, skipped and completed marks; manage recordings and snapshots in Notebook.

**Reading progress.** Opening a lab leaves its status alone. Entering a prediction, adjusting the experiment, placing lesson cursors or asking for help marks an attempt. **Skip** moves on without awarding credit. A successful measurement counts once, even if the learner later restarts or skips the exercise.

**From cancellation to beats.** Lab 05’s **Try 442 Hz** opens a worked example. Exploring it leaves progress unchanged. Choose **Try it yourself** to start Lab 06 at 445 Hz. Both 438 and 442 Hz give a measured 0.5 s gap. Ask why 441 Hz gives a 1 s gap but 440.1 Hz only gives a prediction: the fixed three-second check needs two interior peaks.

## Pick a route

| Minutes | Sequence | Evidence to collect |
|---:|---|---|
| 10 | Predict (1), cancellation (3), Try 442 Hz (3), explain (3) | Before/after residual, peak spacing, one sentence about why the sound returns |
| 30 | Period (5), sine vs cosine (8), beats vs mixing (12), peer check (5) | A measurement connecting degrees, seconds and frequency |
| 60 | Orientation (5), amplitude and DC (10), leakage (15), notch (20), transfer challenge (10) | Shared preset, raw CSV + metadata, short conclusion and one alternative explanation |

### Questions that expose common mistakes

- **“The sum is flat. Did we turn it off?”** Inspect both traces and the raw A/B columns. Muting changes only the speaker. Ask for a trial with B disabled, then restore it.
- **“Two zero crossings make one period.”** In Lab 01 compare 0 → 0.25 s with 0 → 0.5 s. Why is Δy zero both times while the reciprocal changes from 4 Hz to 2 Hz? Check the crossing directions. Then mix a 1 kHz sine at 0.4 peak with a 500 Hz sine at 0.08 peak, both at 0°. Why does Inspect skip a rising crossing and mark 2 ms?
- **“The square wave reads 4,000 Hz instead of 4,100 Hz.”** Try Ideal sampled at 48 kHz and 100 µs/div. Count the sample gaps between consecutive rising edges. Why do you get 11 or 12? Compare the cursor reciprocal with the estimate fitted across many edges.
- **“My 20 kHz sine reads 19.48 kHz.”** At 48 kHz and 1 ms/div, use **Mark one period**. Compare `1/Δt` with the multi-cycle `N/Δt`. Ask how 2.4 samples per cycle affects the interpolated crossings. Repeat at 750 Hz, with 64 samples per cycle.
- **“Did Step skip samples?”** Choose **Sample 750 Hz at 1 kHz**. Pause, mark a period and step six times. Repeat by marking while running. Compare the acquisition index, the trigger position and the 4 ms gap. Which one always advances by one?
- **“Why did my 700 Hz prediction miss?”** In Lab 10, draw a line at half the sample rate. Count 200 Hz up from that line to the source and 200 Hz down to the measured alias. Double the sample rate. Which side of the new line is 700 Hz on?
- **“How can 0.1 Hz peak at 5.859375 Hz?”** Compare a ten-second cycle with the 0.171 seconds covered by 8,192 samples at 48 kHz. Change the timebase to 1 s/div. Which display now covers a full cycle?
- **“The reading says 439.45, so the source drifted.”** Ask for the observation duration and bin width. Use a tone that lands on a bin, then change only FFT length.
- **“A 2 Hz pulse means a 2 Hz spectral peak.”** Ask for a direct projection at 2 Hz. Repeat with multiplication. [Worked measurement](experiments.md#2-beat-rate-or-a-new-spectral-line).
- **“Every bigger trace is a louder signal.”** Change Units / div and compare before/after CSV values or RMS. Identify which control is a viewing scale.

## Accessibility and evidence

Use the labelled numeric twins in Controls and the experiment drawer. Every lesson has a route without listening, dragging, or identifying a colour. Time cursors and frequency markers accept keyboard entry. The peak list in Inspect exposes individual bins. **Visual maths → Advance 15°** provides a static alternative to moving projections. For a printed activity, use the last page of the [lab book](https://dmoliveira.github.io/spectralab-3d-oscilloscope/guide.html#worksheet).

Collect the downloaded Markdown notebook and the pair's CSV with Metadata. Learners can submit anonymously. Each can send a **Share** URL to another pair to challenge the explanation without sharing their notes. Keep the original samples for exact comparisons: a URL starts another run.

## Assess reasoning, not speed

Award one point each for an explicit prediction, a controlled change, a labelled measurement with units and interval, and an independent test that could disprove the explanation. A lesson completion mark is evidence of a measurement, not all four points. Worked values and tolerances are in the [facilitator key](https://dmoliveira.github.io/spectralab-3d-oscilloscope/guide.html#teachers).
