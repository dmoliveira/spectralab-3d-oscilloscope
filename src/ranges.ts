import { clamp, gains, hz, round, sizes, spans, time, timeSteps, type Patch, type Source } from './state'
import type { Reading } from './lessons'

type Frame = Pick<Reading, 'fft' | 'stats' | 'fs' | 'locked'>
export type Band = { lo: number; hi: number; log: boolean }
export const sources = (p: Patch) => (p.mix === 'A' ? [p.a] : p.mix === 'B' ? [p.b] : [p.a, p.b])
const active = (s: Source) => s.enabled && s.peak > 0
export const fold = (f: number, fs: number) => Math.abs(((f + fs / 2) % fs) - fs / 2)
export const outside = ({ lo, hi }: Band, f: number) => f < lo || f > hi

// Ignore leakage sidelobes and broadband fluctuations. DC and the first
// positive bin can share a window lobe, so don't count that lobe twice.
export function prominent(p: Patch, r: Frame) {
  const { fft: f, stats } = r
  const max = f.bins[f.peak]
  if (max <= 1e-6 || stats.ac < 1e-7) return []
  const noisy = sources(p).some((s) => active(s) && s.shape === 'White noise')
  const floor = Math.max(1e-6, max * 0.08, noisy ? (8 * stats.ac) / Math.sqrt(f.n) : 0)
  return f.peaks
    .slice(0, 16)
    .filter((k) => k > 0 && f.bins[k] >= floor && !(k === 1 && f.bins[0] >= f.bins[1] * 0.95))
    .map((k) => k * f.df)
}

export function fitUpper(top: number, nyquist: number) {
  return Math.min(nyquist, spans.find((n) => n >= top * 1.12) ?? nyquist)
}
function autoUpper(p: Patch, r: Frame) {
  const nyquist = r.fs / 2
  const input = sources(p).filter(active)
  if (input.some((s) => s.shape === 'White noise')) return nyquist
  const sweeps = input.filter((s) => s.shape === 'Chirp').map((s) => Math.max(s.hz, s.endHz))
  return fitUpper(Math.max(0, ...sweeps, ...prominent(p, r)), nyquist)
}
export function spectrumBand(p: Patch, r: Frame): Band {
  const auto = p.bandMode === 'Auto'
  const hi = auto ? autoUpper(p, r) : Math.min(p.span, r.fs / 2)
  const lo = !auto && p.lower < hi ? p.lower : 0
  const log = p.log && hi > r.fft.df
  return { lo: log ? Math.max(lo, r.fft.df) : lo, hi, log }
}
export function binPosition({ lo, hi, log }: Band, f: number) {
  return log ? Math.log(Math.max(f, Number.MIN_VALUE) / lo) / Math.log(hi / lo) : (f - lo) / (hi - lo)
}
export function frequencyAt({ lo, hi, log }: Band, fraction: number) {
  return log ? lo * (hi / lo) ** fraction : lo + (hi - lo) * fraction
}
export function hiddenPeak(p: Patch, r: Frame, band = spectrumBand(p, r)) {
  const tone = prominent(p, r).find((f) => outside(band, f))
  if (tone !== undefined) return tone
  if (band.lo > 0 && !band.log && r.fft.bins[0] > Math.max(1e-6, r.fft.bins[r.fft.peak] * 0.08)) return 0
}
export function zoomBand(p: Patch, r: Frame, factor: number, shift = 0) {
  const { lo, hi } = spectrumBand(p, r)
  const width = clamp((hi - lo) * factor, Math.max(1, 4 * r.fft.df), r.fs / 2)
  const lower = clamp((hi + lo - width) / 2 + shift * width, 0, r.fs / 2 - width)
  return { lower: round(lower), span: round(lower + width) }
}

export function spectrumWarning(p: Patch, r: Frame) {
  if (p.mix === 'A×B') return
  const tone = sources(p).find(
    (s) => active(s) && s.shape !== 'White noise' && s.shape !== 'Chirp' && s.hz < r.fft.df,
  )
  if (!tone) return
  const record = `${time(r.fft.n / r.fs)} ${p.sampler ? 'DFT' : 'FFT'}`
  return `${tone.hz} Hz is below the ${round(r.fft.df, 6)} Hz bin spacing. The ${record} covers less than one cycle, so the strongest bin cannot reliably estimate this tone.`
}

// Interpolate only an isolated stationary tone. A parabola through the
// log-magnitudes estimates frequency; it never replaces an acquired bin.
export function estimate(p: Patch, r: Frame) {
  const { bins, peak: k, df } = r.fft
  const input = sources(p).filter(active)
  if (
    input.length !== 1 ||
    !['Sine', 'Cosine'].includes(input[0].shape) ||
    input[0].hz < df ||
    p.mix === 'A×B' ||
    r.stats.ac < 1e-6 ||
    k < 2 ||
    k >= bins.length - 2 ||
    bins[k] < 1e-6 ||
    p.window === 'Rectangular' ||
    p.sampler
  )
    return
  const [a, b, c] = [k - 1, k, k + 1].map((i) => Math.log(Math.max(1e-15, bins[i])))
  const d = (0.5 * (a - c)) / (a - 2 * b + c)
  if (Math.abs(d) <= 0.5) return (k + d) * df
}

export type Locks = { time: boolean; vertical: boolean; length: boolean }
export function autoSet(p: Patch, r: Frame, locks: Locks): Patch {
  const { stats: s, fs } = r
  const input = sources(p).filter(active)
  const noise = input.some((x) => x.shape === 'White noise')
  const tones = input.map((x) => fold(x.hz, fs)).filter((x) => x > 0)
  const constant = s.ac < 1e-7
  const fundamental =
    constant || noise || !tones.length
      ? 0
      : p.mix === 'A×B'
        ? s.hz || prominent(p, r)[0] || 0
        : Math.min(...tones)
  const target = fundamental && Number.isFinite(fundamental) ? 0.4 / fundamental : 0.001
  const time = timeSteps.reduce((best, t) =>
    Math.abs(Math.log(t / target)) < Math.abs(Math.log(best / target)) ? t : best,
  )
  const single = input.length === 1 && p.mix.length === 1 && p.filter === 'Bypass'
  const pan = round(clamp(single ? input[0].offset : (s.hi + s.lo) / 2, -4, 4), 5)
  let amplitude = Math.max(Math.abs(s.hi - pan), Math.abs(s.lo - pan))
  if (single && !constant) amplitude = Math.max(amplitude, input[0].peak)
  if (p.mix.length > 1)
    for (const source of sources(p)) {
      const height = source.enabled ? Math.abs(source.offset - pan) + source.peak : Math.abs(pan)
      amplitude = Math.max(amplitude, height)
    }
  const gain = amplitude < 1e-6 ? 0.25 : (gains.find((g) => g * 3.5 >= amplitude) ?? 5)
  const separation = tones.length === 2 ? Math.abs(tones[0] - tones[1]) : 0
  const detail = separation > 0 && p.mix !== 'A×B' ? (4 * fs) / separation : 0
  const required = Math.max(4096, detail, fundamental ? (8 * fs) / fundamental : 0)
  const size = sizes.find((n) => n >= required) ?? sizes[sizes.length - 1]
  // With a cancelled sum there is no result edge. Trigger on a visible
  // component instead so that the two opposing traces stay still.
  const reference = constant && p.mix.length > 1 ? (['a', 'b'] as const).find((ch) => active(p[ch])) : undefined
  return {
    ...p,
    ...(!locks.time && { time }),
    ...(!locks.vertical && { pan, gain }),
    ...(!locks.length && !p.sampler && { size: Math.max(size, p.size) }),
    ...(p.bandMode !== 'Locked' && { lower: 0, span: autoUpper(p, r) }),
    trigger: reference ?? 'result',
    mode: 'Auto',
    level: reference ? p[reference].offset : clamp(s.mean, -4, 4),
    holdoff: 0,
  }
}

export function advisories(p: Patch, r: Frame) {
  const notes: string[] = []
  const { stats: s, fs } = r
  const input = sources(p)
  if (input.some((x) => !x.enabled)) notes.push('An input in the mix is off. Enable it or choose Solo.')
  if (
    input.some(
      (x) =>
        active(x) &&
        x.shape !== 'White noise' &&
        (x.hz >= fs / 2 || (x.shape === 'Chirp' && x.endHz >= fs / 2)),
    )
  )
    notes.push(`At or above Nyquist (${hz(fs / 2)}). Compare with a higher sample rate to check for aliasing.`)
  if (!r.locked)
    notes.push(
      s.ac < 1e-7 && p.trigger === 'result'
        ? 'A constant result has no trigger edge. Use Auto mode or trigger on a varying input.'
        : 'No trigger crossing. Check the source and level, or use Auto Set.',
    )
  if (p.time * 10 * fs < 8) notes.push('Fewer than eight samples on screen. Increase Time / div.')
  const warning = spectrumWarning(p, r)
  if (warning) notes.push(warning)
  if (s.hi - p.pan > 4 * p.gain || p.pan - s.lo > 4 * p.gain)
    notes.push('Trace clipped by the scale. Raise Units / div or use Auto Set.')
  if (
    input.length === 2 &&
    p.mix !== 'A×B' &&
    input.every((s) => active(s) && s.shape !== 'White noise' && s.shape !== 'Chirp') &&
    p.a.hz !== p.b.hz &&
    Math.abs(p.a.hz - p.b.hz) < r.fft.df * 2
  )
    notes.push('Tones are less than two bins apart. Increase FFT length to separate them.')
  if (
    input.some(
      (x) =>
        active(x) &&
        x.shape !== 'White noise' &&
        Math.abs(x.hz * s.seconds - Math.round(x.hz * s.seconds)) > 0.01,
    )
  )
    notes.push('Partial cycles in the measurement interval can bias mean and RMS. Compare whole cycles.')
  return notes
}
