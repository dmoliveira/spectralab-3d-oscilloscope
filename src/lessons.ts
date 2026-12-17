import { hz, initial, type Key, type Patch, round, sampleNumber, time } from './state'
import { projection } from './dsp/analysis'
import { beatSeconds, maxBeatHz, measureBeats } from './dsp/beats'
import { simulate } from './dsp/engine'
import type { Scope } from './dsp/scope'

type Lab = {
  title: string
  question: string
  predict: string
  task: string
  control: Key | 'cursors' | 'bins' | 'terms' | 'alias' | 'cut'
  hints: [string, string]
  why: string
  maths: string
  code: string
  extend: string
}
export const labs: Lab[] = [
  {
    title: 'One cycle',
    question: 'How long is one cycle?',
    predict: 'How many cycles fit into two seconds at 2 Hz?',
    task: 'Place both time cursors on adjacent rising zero crossings. Use seconds from the left edge.',
    control: 'cursors',
    hints: [
      'Find two places where the trace crosses the middle line going up.',
      'Start at 0.5 s. Look one crest further along.',
    ],
    why: 'One cycle returns to the same value and direction. Its length in time is the period.',
    maths: 'T = 1/f = 1/2 Hz = 0.5 s.',
    code: 'Subtract the two sample indices, then divide by the sample rate.',
    extend: 'Double the frequency to 4 Hz. How far apart are the crossings now?',
  },
  {
    title: 'Amplitude',
    question: 'Does louder mean faster?',
    predict: 'Will a taller wave fit more cycles into the same time?',
    task: 'Double the generator peak. Aim for 1.00 peak-to-peak at 100 Hz.',
    control: 'a.peak',
    hints: ['Change the source rather than the screen scale.', 'A sine swings from −peak to +peak.'],
    why: 'Amplitude changes height. Frequency determines the spacing between crests.',
    maths: 'Peak-to-peak = 2A. For a centred sine, RMS = A/√2.',
    code: 'Subtract the smallest sample from the largest. Check frequency using rising crossings.',
    extend: 'Change Units / div. Does the measurement change?',
  },
  {
    title: 'Sine and cosine',
    question: 'Where does cosine come from?',
    predict: 'Can a horizontal shift turn a sine into a cosine?',
    task: 'Shift sine A to match cosine B. Get the A−B residual below 0.01 RMS.',
    control: 'a.phase',
    hints: ['B starts at its highest point.', 'Advance A by a quarter turn.'],
    why: 'Cosine is the same wave one quarter cycle ahead of sine.',
    maths: 'sin(θ + π/2) = cos(θ).',
    code: 'Subtract the two channels sample by sample, square, average and take the square root.',
    extend: 'Open Unit circle. What does the horizontal projection measure?',
  },
  {
    title: 'DC offset',
    question: 'Can a wave move without changing shape?',
    predict: 'What happens to the average when the centre line moves up?',
    task: 'Move the mean to +0.30 while keeping 0.80 peak-to-peak.',
    control: 'a.offset',
    hints: ['Keep the peak fixed.', 'Add a constant to every sample. Look at the bin at 0 Hz.'],
    why: 'A constant offset changes the mean. The range and the AC component stay the same.',
    maths: 'y = A sin(2πft) + D. Over whole cycles, mean(y) = D.',
    code: 'AC RMS subtracts the mean before squaring; total RMS includes it.',
    extend: 'Compare RMS and AC RMS in Inspect. Which one changes?',
  },
  {
    title: 'Phase cancellation',
    question: 'Can you make the wave disappear?',
    predict: 'If both generators stay on, can their sum be silent?',
    task: 'Turn B phase until A+B falls below 0.005 RMS. Keep both generators on.',
    control: 'b.phase',
    hints: ['Watch where the crest of A meets the trough of B.', 'Try half a turn. Keep the two peaks equal.'],
    why: 'Each positive sample meets an equally negative one. Both sources are still running.',
    maths: 'Sum peak = 2A |cos(Δφ/2)|. At 180°, cos(90°) = 0.',
    code: 'Measure √mean((A + B)²) over 100 ms of raw signal, before monitor gain.',
    extend: 'Change B alone to 442 Hz. Why does the sound come back twice a second?',
  },
  {
    title: 'Beats',
    question: 'Why does a steady tone pulse?',
    predict: 'What sets the rate of the slow pulses?',
    task: 'Tune B for two beats per second. Check the spacing of the envelope maxima.',
    control: 'b.hz',
    hints: ['Try bringing the frequencies closer.', 'Aim for a difference of 2 Hz in either direction.'],
    why: 'As the waves drift past each other, they repeatedly reinforce and cancel. The pulse rate is their frequency difference.',
    maths: 'Envelope = 2A |cos(π Δf t + Δφ/2)|. A 2 Hz difference gives 0.5 s between maxima.',
    code: 'Smooth the squared sum over 40 ms at a time. Find peaks with a dip between them in a fixed 3 s recording. Divide the time from the first peak to the last by the number of gaps.',
    extend: 'Compare 438 and 442 Hz. What changes if you multiply instead of adding?',
  },
  {
    title: 'Lissajous figures',
    question: 'Can a sound draw a circle?',
    predict: 'What shape does zero phase difference produce?',
    task: 'In XY mode, make a circle by turning B phase. Keep the two peaks equal.',
    control: 'b.phase',
    hints: [
      'A controls horizontal position; B controls vertical position.',
      'When A is largest, B must pass through zero. Try a quarter turn.',
    ],
    why: 'With a quarter turn between two equal sines, distance from the centre stays fixed.',
    maths: 'sin² θ + cos² θ = 1. Either direction of rotation works.',
    code: 'Measure the largest error in √(A²+B²)/peak over a full cycle.',
    extend: 'Set A to 4 Hz and B to 6 Hz. Count the loops.',
  },
  {
    title: 'Hidden frequencies',
    question: 'What is hiding in a sum?',
    predict: 'How many tones can make a complicated trace?',
    task: 'Mark the two strongest spectral peaks in Hz, in either order.',
    control: 'bins',
    hints: [
      'Use the amber scale. The two peaks are below 1.5 kHz.',
      'Check the peak list in Inspect. The second tone is three times the first.',
    ],
    why: 'Separate spectral peaks reveal the components of the sum.',
    maths: 'Bin frequency = k × sample rate / N. Here the tones are 375 Hz and 1125 Hz.',
    code: 'Find local maxima in the one-sided FFT. Accept one bin of cursor error.',
    extend: 'Switch to multiplication. Where are the new peaks?',
  },
  {
    title: 'Fourier synthesis',
    question: 'Can sines build a square?',
    predict: 'Will adding more terms remove the overshoot?',
    task: 'Add odd harmonics until the RMS error is below 0.16 using at least 10 terms.',
    control: 'terms',
    hints: ['Each new term adds a finer ripple.', 'Try 10 terms, then compare 50 and 100.'],
    why: 'Higher harmonics sharpen the corners. The overshoot gets narrower but its relative height persists. This is the Gibbs phenomenon.',
    maths: 's(t) = (4/π) Σ sin(nωt)/n, for odd n below Nyquist.',
    code: 'Compare the sample sum with a unit square over one 50 Hz period.',
    extend: 'Watch the edge at 100 terms. Why does the ripple stay?',
  },
  {
    title: 'Aliasing',
    question: 'Can sampling create a false tone?',
    predict: 'A 700 Hz wave is sampled 1,000 times a second. What frequency will appear?',
    task: 'Enter a frequency prediction in Hz, then check a one-second direct DFT.',
    control: 'alias',
    hints: [
      'Above half the sampling rate, tones fold back.',
      'Find the distance from 700 Hz to the sampling rate.',
    ],
    why: 'At these sample instants, 700 Hz is indistinguishable from an inverted 300 Hz sine.',
    maths: 'sin(2π × 700n/1000) = −sin(2π × 300n/1000).',
    code: 'Project 1,000 ideal samples onto each integer frequency from 0 to 500 Hz. This sampler is separate from audio.',
    extend: 'Raise the teaching sample rate to 2,000 Hz and compare.',
  },
  {
    title: 'Remove mains hum',
    question: 'Can a filter remove just the hum?',
    predict: 'What happens to a 440 Hz note when you remove 50 Hz?',
    task: 'Tune the notch for ≥30 dB rejection at 50 Hz and <1 dB loss at 440 Hz.',
    control: 'cut',
    hints: [
      'A notch suppresses a narrow band around its centre.',
      'Centre the notch on the interference frequency.',
    ],
    why: 'The notch places a zero at the unwanted frequency. Nearby tones pass with little attenuation.',
    maths: 'Gain (dB) = 20 log₁₀(output peak / input peak).',
    code: 'Use direct projections at both tones over one second after two seconds of settling.',
    extend: 'Change the hum to 51 Hz and compare several Q values.',
  },
]
export function preset(id: number) {
  const p = initial()
  if ([2, 4, 5, 6, 7, 10].includes(id)) {
    p.b.enabled = true
    p.mix = 'A+B'
  }
  switch (id) {
    case 0:
      p.a.hz = 2
      p.time = 0.2
      break
    case 1:
      p.a.hz = 100
      p.a.peak = 0.25
      p.time = 0.002
      break
    case 2:
      p.a.hz = p.b.hz = 2
      p.b.shape = 'Cosine'
      p.mix = 'A−B'
      p.time = 0.1
      break
    case 3:
      p.a.hz = 10
      p.time = 0.02
      break
    case 5:
      p.b.hz = 445
      p.time = 0.3
      break
    case 6:
      p.a.hz = p.b.hz = 5
      p.time = 0.02
      p.plot = 'XY'
      break
    case 7:
      p.a.hz = 375
      p.b.hz = 1125
      p.size = 4096
      p.span = 2000
      p.scale = 'Peak'
      break
    case 8:
      p.a.shape = 'Fourier square'
      p.a.peak = 1
      p.a.hz = 50
      p.gain = 0.5
      p.time = 0.005
      p.span = 2000
      break
    case 9:
      p.a.hz = 700
      p.sampler = 1000
      p.time = 0.002
      p.span = 500
      p.ideal = true
      p.scale = 'Peak'
      p.window = 'Rectangular'
      break
    case 10:
      p.a.hz = 50
      p.a.peak = 0.2
      p.filter = 'Notch'
      p.q = 10
      p.cut = 80
      p.time = 0.005
      break
  }
  return p
}

export function evidence(p: Patch, fs: number, id: number) {
  let error = Infinity,
    spacing = 0,
    peakCount = 0,
    hum = 0,
    note = 0
  let predictedBeatHz: number | undefined
  let beatLimit: 'window' | 'rate' | 'carrier' | undefined
  if (
    id === 5 &&
    !p.sampler &&
    p.filter === 'Bypass' &&
    p.mix === 'A+B' &&
    [p.a, p.b].every((s) => s.enabled && s.shape === 'Sine' && !s.offset && s.peak > 0)
  ) {
    predictedBeatHz = Math.abs(p.a.hz - p.b.hz)
    // Allow at least four carrier cycles per smoothing window. Near DC or
    // Nyquist, carrier ripple in the squared signal can mimic a slow beat.
    const inBand = [p.a, p.b].every((s) => s.hz >= 100 && s.hz <= fs / 2 - 100)
    if (predictedBeatHz > maxBeatHz) beatLimit = 'rate'
    else if (predictedBeatHz && predictedBeatHz * beatSeconds <= 1) beatLimit = 'window'
    else if (!inBand) beatLimit = 'carrier'
    else if (predictedBeatHz) {
      const measured = measureBeats(simulate(p, beatSeconds * fs, fs).result, fs)
      spacing = measured.spacing
      peakCount = measured.peaks.length
    }
  }
  if (id === 10) {
    const x = simulate(p, 3 * fs, fs).result.subarray(2 * fs)
    hum = 20 * Math.log10(Math.max(1e-9, projection(x, 50, fs).amp / 0.2))
    note = 20 * Math.log10(Math.max(1e-9, projection(x, 440, fs).amp / 0.4))
  }
  if (id === 6 || id === 8) {
    const n = Math.round(fs / (id === 6 ? 5 : 50)),
      data = simulate(p, n, fs)
    error = 0
    for (let i = 0; i < n; i++) {
      if (id === 6) error = Math.max(error, Math.abs(Math.hypot(data.a[i], data.b[i]) / p.a.peak - 1))
      else error += (data.result[i] - (i < n / 2 ? 1 : -1)) ** 2
    }
    if (id === 8) error = Math.sqrt(error / n)
  }
  return { error, spacing, predictedBeatHz, peakCount, beatLimit, hum, note }
}
export type Reading = ReturnType<Scope['frame']> & {
  extra: ReturnType<typeof evidence>
  revision: number
  epoch: number
}
// A Float32 sample can have a few parts in 10^8 of rounding error at peak 0.4.
// The success threshold is deliberately much wider than numerical silence.
export const cancellationFloor = 1e-7
export function cancellationFeedback(rms: number) {
  if (rms <= cancellationFloor)
    return 'Complete cancellation. Each positive sample meets an equally negative one. Both sources are still running.'
  const residual = rms < 0.00001 ? rms.toPrecision(3) : rms.toFixed(5)
  return `You met the target with ${residual} RMS remaining. Can you find the angle that cancels the signal completely?`
}
// Judge the direction on the displayed sweep, including a crossing right at
// either edge. A half-period gap alone could also join a crest to a trough.
function crossingDirection(p: Patch, r: Reading, t: number) {
  if (t < 0 || t > 10 * p.time) return 0
  const x = r.data.result
  const i = Math.round(t * r.fs + r.offset)
  if (Math.abs(x[i]) >= 0.04 * p.a.peak) return 0
  return Math.sign(x[Math.min(i + 1, x.length - 1)] - x[Math.max(0, i - 1)])
}
export function halfCycleFeedback(p: Patch, r: Reading, marks: number[]) {
  const { a } = p
  const gap = Math.abs(marks[1] - marks[0])
  if (
    !a.enabled ||
    a.shape !== 'Sine' ||
    a.offset ||
    p.mix !== 'A' ||
    p.filter !== 'Bypass' ||
    p.sampler ||
    Math.abs(gap * a.hz - 0.5) > 0.02 ||
    crossingDirection(p, r, marks[0]) * crossingDirection(p, r, marks[1]) !== -1
  )
    return
  return `One zero crossing rises and the other falls. That’s half a cycle. Halving the time doubles the reciprocal: ${hz(1 / gap)} instead of ${hz(a.hz)}. Choose two consecutive rising crossings.`
}
// Only explain the original alias experiment. At 2 kHz the same tone is
// below Nyquist, and an edited mix can have a different strongest bin.
function aliasExperiment(p: Patch, r: Reading) {
  return (
    p.a.enabled &&
    p.a.shape === 'Sine' &&
    p.a.offset === 0 &&
    p.a.hz === 700 &&
    p.mix === 'A' &&
    p.filter === 'Bypass' &&
    p.sampler === 1000 &&
    r.fft.n === 1000 &&
    r.fft.peak === 300
  )
}
const aliasTolerance = 1
export function aliasFeedback(p: Patch, r: Reading, prediction: number) {
  const measured = r.fft.peak * r.fft.df
  if (!aliasExperiment(p, r) || Math.abs(prediction - measured) <= aliasTolerance) return
  const limit = r.fs / 2
  return `You predicted ${prediction} Hz. The ${p.a.hz} Hz tone is ${p.a.hz - limit} Hz above the ${limit} Hz Nyquist limit. It folds to ${measured} Hz, the same distance below the limit.`
}
export function check(id: number, p: Patch, r: Reading, marks: number[]) {
  const { a, b } = p,
    { stats: s, extra: e, fft: f } = r
  const sine = a.enabled && a.shape === 'Sine' && a.offset === 0
  const both =
    sine &&
    b.enabled &&
    b.shape === 'Sine' &&
    b.offset === 0 &&
    a.peak === b.peak &&
    a.peak > 0 &&
    p.mix === 'A+B'
  const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol
  if ((id !== 10 && p.filter !== 'Bypass') || (id !== 9 && p.sampler)) return false
  switch (id) {
    case 0:
      return (
        sine &&
        a.hz === 2 &&
        p.mix === 'A' &&
        near(Math.abs(marks[1] - marks[0]), 0.5, 0.02) &&
        marks.every((t) => crossingDirection(p, r, t) === 1)
      )
    case 1:
      return sine && p.mix === 'A' && near(s.pp, 1, 0.02) && near(s.hz ?? 0, 100, 1)
    case 2:
      return (
        sine &&
        b.enabled &&
        b.shape === 'Cosine' &&
        a.hz === 2 &&
        b.hz === 2 &&
        a.peak === 0.4 &&
        b.peak === 0.4 &&
        p.mix === 'A−B' &&
        s.rms < 0.01
      )
    case 3:
      return (
        a.enabled &&
        a.shape === 'Sine' &&
        a.hz === 10 &&
        p.mix === 'A' &&
        near(s.mean, 0.3, 0.01) &&
        near(s.pp, 0.8, 0.01)
      )
    case 4:
      return both && a.peak === 0.4 && a.hz === 440 && b.hz === 440 && s.rms < 0.005
    case 5:
      return both && a.hz === 440 && near(Math.abs(a.hz - b.hz), 2, 0.05) && near(e.spacing, 0.5, 0.04)
    case 6:
      return both && a.hz === 5 && b.hz === 5 && p.plot === 'XY' && e.error < 0.02
    case 7:
      return (
        both &&
        a.hz === 375 &&
        b.hz === 1125 &&
        p.size === 4096 &&
        [375, 1125].every(
          (v) =>
            f.peaks.slice(0, 2).some((i) => near(f.df * i, v, f.df)) && marks.some((m) => near(m, v, f.df)),
        )
      )
    case 8:
      return (
        a.enabled &&
        p.mix === 'A' &&
        a.shape === 'Fourier square' &&
        a.hz === 50 &&
        a.terms >= 10 &&
        e.error < 0.16
      )
    case 9:
      return aliasExperiment(p, r) && near(marks[0], f.peak * f.df, aliasTolerance)
    case 10:
      return bothHum(p) && p.filter === 'Notch' && e.hum <= -30 && Math.abs(e.note) < 1
    default:
      return false
  }
}
function bothHum(p: Patch) {
  return (
    p.a.enabled &&
    p.b.enabled &&
    p.mix === 'A+B' &&
    p.a.hz === 50 &&
    p.b.hz === 440 &&
    p.a.peak === 0.2 &&
    p.b.peak === 0.4 &&
    p.a.shape === 'Sine' &&
    p.b.shape === 'Sine'
  )
}
export function observation(id: number, r: Reading) {
  const { stats: s, extra: e } = r
  if (id === 10) return `Hum ${round(e.hum, 1)} dB · Note ${round(e.note, 2)} dB`
  if (id === 5) {
    const rate = e.predictedBeatHz
    if (rate === undefined) return 'Use two active sine waves in A+B. Restart to restore the lab settings.'
    if (!rate) return 'No beats. Both generators have the same frequency.'
    const gap = e.beatLimit === 'rate' ? time(1 / rate) : `${round(1 / rate)} s`
    const prediction = `Predicted spacing: ${gap} · ${round(rate, 6) || rate.toExponential(2)} Hz`
    if (e.beatLimit === 'rate')
      return `${prediction}\nThe lab measures slow beats up to ${maxBeatHz} Hz. Bring the tones closer.`
    if (e.beatLimit === 'window')
      return `${prediction}\nNo measurement. The fixed ${beatSeconds} s recording is too short for two peaks.`
    if (e.beatLimit === 'carrier')
      return `${prediction}\nNo measurement. Keep both tones at least 100 Hz from zero and Nyquist.`
    if (!e.spacing)
      return `${prediction}\nNo measurement. The ${beatSeconds} s check needs at least two clear, regularly spaced peaks.`
    return `Peak spacing: ${round(e.spacing)} s (measured)\n${prediction}\n${e.peakCount} interior peaks · ${beatSeconds} s record`
  }
  if (id === 6 || id === 8) return `${id === 6 ? 'Radius' : 'RMS'} error: ${round(e.error, 4)}`
  if (id === 1 || id === 3)
    return `${round(s.pp)} p-p · ${id === 3 ? `Mean ${round(s.mean)}` : `${round(s.hz ?? 0)} Hz`}`
  if (id === 0) return `View: ${round(r.data.a.length / r.fs, 2)} s`
  if (id === 7 || id === 9) return `Spacing: ${round(r.fft.df)} Hz · ${sampleNumber(r.fft.n)} samples`
  return `Residual: ${round(s.rms, 5)} RMS · ${Math.round(s.seconds * 1000)} ms`
}
