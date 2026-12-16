import type { Patch } from '../state'
import { tau } from './engine'

// Interpolated crossings can wander by a fraction of a sample even for a
// pure sine near Nyquist. Allow 2% of a cycle with a half-sample floor.
export const crossingTolerance = (spacing: number) => Math.max(0.5, spacing * 0.02)

export function measure(x: Float32Array, fs: number) {
  let sum = 0,
    sq = 0,
    lo = Infinity,
    hi = -Infinity,
    first = -1,
    last = 0,
    intervals = 0,
    lower = 0,
    upper = Infinity
  for (let i = 0; i < x.length; i++) {
    const v = x[i]
    if (!Number.isFinite(v)) throw Error('Invalid sample')
    sum += v
    sq += v * v
    if (v > hi) hi = v
    if (v < lo) lo = v
  }
  const mean = sum / x.length
  for (let i = 1; i < x.length; i++) {
    if (x[i - 1] < mean && x[i] >= mean) {
      const at = i - 1 + (mean - x[i - 1]) / (x[i] - x[i - 1])
      if (first < 0) first = at
      else {
        intervals++
        // A single spacing must explain both adjacent gaps and all elapsed
        // times from the first crossing. The latter catches gradual drift.
        // Intersect the allowed ranges without retaining a list of crossings.
        const gap = at - last
        const spacing = (at - first) / intervals
        const tolerance = crossingTolerance(spacing)
        lower = Math.max(lower, gap - tolerance, spacing - tolerance / intervals)
        upper = Math.min(upper, gap + tolerance, spacing + tolerance / intervals)
      }
      last = at
    }
  }
  const hz = intervals && hi - lo > 1e-6 ? (fs * intervals) / (last - first) : null
  const spacing = hz ? fs / hz : 0
  return {
    mean,
    lo,
    hi,
    rms: Math.sqrt(sq / x.length),
    ac: Math.sqrt(Math.max(0, sq / x.length - mean * mean)),
    pp: hi - lo,
    peak: Math.max(Math.abs(lo), Math.abs(hi)),
    hz,
    intervals,
    period: hz && intervals >= 3 && spacing >= lower && spacing <= upper ? 1 / hz : null,
    seconds: x.length / fs,
  }
}
// Each block starts at `next`, the left sample of the next unexamined pair.
// Overlap by one sample, keeping hysteresis and fractional time across blocks.
export class Trigger {
  private armed = false
  last = -1
  constructor(
    public next: number,
    private level: number,
    private falling: boolean,
    private hold: number,
  ) {}
  scan(x: Float32Array, single = false) {
    const sign = this.falling ? -1 : 1
    for (let i = 1; i < x.length; i++) {
      const a = sign * (x[i - 1] - this.level),
        b = sign * (x[i] - this.level)
      if (a < -0.0001) this.armed = true
      if (!this.armed || a >= 0 || b < 0) continue
      this.armed = false
      const t = this.next + i - 1 - a / (b - a)
      // A nominally exact period can differ by a few ulps after interpolation.
      if (this.last >= 0 && t - this.last < this.hold - 1e-7) continue
      this.last = t
      if (single) {
        this.next += i
        return
      }
    }
    this.next += Math.max(0, x.length - 1)
  }
}
export function crossing(x: Float32Array, level: number, falling = false, hold = 0) {
  const trigger = new Trigger(0, level, falling, hold)
  trigger.scan(x)
  return trigger.last
}
export function transform(re: Float64Array, im: Float64Array, inverse = false) {
  const n = re.length
  if (!n || n & (n - 1) || im.length !== n) throw RangeError('FFT length')
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const r = re[i],
        m = im[i]
      re[i] = re[j]
      im[i] = im[j]
      re[j] = r
      im[j] = m
    }
  }
  for (let len = 2; len <= n; len *= 2) {
    const w = ((inverse ? 1 : -1) * tau) / len,
      cr = Math.cos(w),
      ci = Math.sin(w)
    for (let i = 0; i < n; i += len) {
      let a = 1,
        b = 0
      for (let j = i; j < i + len / 2; j++) {
        const k = j + len / 2,
          r = a * re[k] - b * im[k],
          m = b * re[k] + a * im[k]
        re[k] = re[j] - r
        im[k] = im[j] - m
        re[j] += r
        im[j] += m
        const t = a * cr - b * ci
        b = b * cr + a * ci
        a = t
      }
    }
  }
  if (inverse)
    for (let i = 0; i < n; i++) {
      re[i] /= n
      im[i] /= n
    }
}
export function projection(x: Float32Array, f: number, fs: number) {
  let r = 0,
    m = 0
  for (let i = 0; i < x.length; i++) {
    const a = (tau * f * i) / fs
    r += x[i] * Math.cos(a)
    m -= x[i] * Math.sin(a)
  }
  return { r, m, amp: (Math.hypot(r, m) * (f === 0 || f === fs / 2 ? 1 : 2)) / x.length }
}
export const db = (a: number) => 20 * Math.log10(Math.max(a, 1e-6))
export function spectrum(x: Float32Array, fs: number, window: Patch['window'], direct = false) {
  const n = x.length,
    re = new Float64Array(n),
    im = new Float64Array(n)
  let sum = 0,
    energy = 0
  if (direct) {
    if (n > 2000 || window !== 'Rectangular') throw RangeError('Teaching DFT')
    sum = energy = n
    for (let k = 0; k <= n / 2; k++) {
      const z = projection(x, (k * fs) / n, fs)
      re[k] = z.r
      im[k] = z.m
    }
  } else {
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n
      const w =
        window === 'Rectangular'
          ? 1
          : window === 'Hann'
            ? 0.5 - 0.5 * Math.cos(a)
            : window === 'Hamming'
              ? 0.54 - 0.46 * Math.cos(a)
              : 0.42 - 0.5 * Math.cos(a) + 0.08 * Math.cos(2 * a)
      sum += w
      energy += w * w
      re[i] = x[i] * w
    }
    transform(re, im)
  }
  const bins = new Float32Array(Math.floor(n / 2) + 1),
    psd = new Float32Array(bins.length),
    phase = new Float32Array(bins.length)
  let peak = 0
  for (let i = 0; i < bins.length; i++) {
    const mag = Math.hypot(re[i], im[i]),
      factor = i === 0 || i === n / 2 ? 1 : 2
    bins[i] = (factor * mag) / sum
    psd[i] = (factor * mag * mag) / (fs * energy)
    phase[i] = Math.atan2(im[i], re[i])
    if (bins[i] > bins[peak]) peak = i
  }
  const peaks: number[] = []
  for (let i = 0; i < bins.length; i++)
    if (bins[i] > 1e-6 && bins[i] > (bins[i - 1] ?? -1) && bins[i] >= (bins[i + 1] ?? -1)) peaks.push(i)
  return { bins, psd, phase, peak, peaks: peaks.sort((a, b) => bins[b] - bins[a]).slice(0, 16), df: fs / n, n }
}
