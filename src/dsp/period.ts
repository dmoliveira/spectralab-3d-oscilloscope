import { tau } from './engine'

function risingCrossings(x: Float32Array, mean: number, offset = 0, span = x.length) {
  const times: number[] = []
  for (let i = 1; i < x.length; i++) {
    if (x[i - 1] >= mean || x[i] < mean) continue
    const t = i - 1 + (mean - x[i - 1]) / (x[i] - x[i - 1]) - offset
    if (t >= 0 && t <= span) times.push(t)
  }
  return times
}

// Only an actual two-level record gets the step timing model. Between
// successive transitions the levels themselves already match exactly.
function stepFalls(x: Float32Array, lo: number, hi: number) {
  const falls: number[] = []
  for (let i = 0; i < x.length; i++) {
    if (x[i] !== lo && x[i] !== hi) return
    if (i && x[i] < x[i - 1]) falls.push(i)
  }
  return falls
}

// Each edge is somewhere in a one-sample bracket. After subtracting iT,
// all brackets must overlap at a common phase. The two extreme residuals
// give a necessary correction to T, independent of the unknown phase.
function stepCorrection(times: number[], spacing: number) {
  if (times.length < 2) return 0
  let low = 0,
    high = 0
  for (let i = 1; i < times.length; i++) {
    const residual = times[i] - i * spacing
    if (residual < times[low] - low * spacing) low = i
    if (residual > times[high] - high * spacing) high = i
  }
  const excess = times[high] - times[low] - (high - low) * spacing - 1
  return excess > 1e-8 ? excess / (high - low) : 0
}

// Least-squares slope of rising edge position against cycle number.
function fittedSpacing(rises: number[]) {
  const centre = (rises.length - 1) / 2
  let xy = 0,
    xx = 0
  for (let i = 0; i < rises.length; i++) {
    xy += (i - centre) * rises[i]
    xx += (i - centre) ** 2
  }
  return xy / xx
}

function stepPeriod(rises: number[], falls: number[]) {
  // Quantisation bias can put the fit just outside the feasible brackets.
  let spacing = fittedSpacing(rises)
  // Bound the work even for incompatible edges. A steady pulse must fit
  // both polarities with the same spacing, but can have any fixed duty.
  for (let pass = 0; pass < 8; pass++) {
    const correction = stepCorrection(rises, spacing) || stepCorrection(falls, spacing)
    if (!correction) return spacing
    spacing += correction
  }
}

type Levels = { mean: number; ac: number; lo: number; hi: number }

function repeats(x: Float32Array, spacing: number, { mean, ac }: Levels) {
  // Split a fractional delay equally between the two ends. Sine weights
  // keep the phases aligned even when there are only 2–3 samples/cycle.
  // Taking differences first cancels DC without estimating a local mean.
  const lag = Math.round(spacing)
  const direction = Math.sign(spacing - lag)
  const fraction = Math.abs(spacing - lag)
  const angle = tau / spacing
  const weight = fraction ? Math.sin((angle * fraction) / 2) / Math.sin(angle * (1 - fraction / 2)) : 0
  const bend = 2 - 2 * Math.cos(angle)
  let error = 0,
    curvature = 0,
    compared = 0
  const count = x.length - lag - 2
  // A very short view may have just the two crossings. The longer
  // measurement record has already supplied the waveform evidence.
  if (count <= 0) return true
  for (let i = 1; i <= count; i++) {
    const j = i + lag
    // Don't interpolate through a mutually aligned abrupt reset (e.g.
    // a sampled saw). Still require the rest of the waveform to agree.
    if (spacing >= 8 && (x[i + 1] - x[i - 1]) * (x[j + 1] - x[j - 1]) > 4 * ac * ac) continue
    const d = x[i] - x[j] + weight * (x[i - direction] - x[j + direction])
    error += d * d
    // Subtract the curvature explained by a sinusoid at this spacing.
    curvature += (x[i - 1] - 2 * x[i] + x[i + 1] + bend * (x[i] - mean)) ** 2
    compared++
  }
  if (compared < count / 2) return false
  // Normalise by AC RMS. Allow for interpolation of curved samples only
  // at fractional lags, with a cap so rough signals cannot mask a mismatch.
  const allowance = fraction * (1 - fraction) * Math.sqrt(curvature / compared)
  // A half-sample uncertainty spread across the record contributes
  // about π/N radians per cycle, especially on short teaching records.
  const timingError = Math.min(0.02, Math.PI / x.length)
  return Math.sqrt(error / compared) / (1 + weight) <= timingError * ac + Math.min(0.2 * ac, allowance)
}

// A slow beat can change very little in one cycle. Compare the energy of
// three equal groups of complete cycles, allowing for a sample at each
// rounded boundary. A partial final cycle must not count against the fit.
function steadyEnergy(x: Float32Array, times: number[], stride: number, { mean, lo, hi }: Levels) {
  const group = stride * Math.floor((times.length - 1) / (3 * stride))
  let from = Math.round(times[0])
  let min = Infinity,
    max = 0
  for (let i = 1; i <= 3; i++) {
    const to = Math.round(times[i * group])
    let energy = 0
    for (; from < to; from++) energy += (x[from] - mean) ** 2
    min = Math.min(min, energy)
    max = Math.max(max, energy)
  }
  return max - min <= 2 * Math.max(hi - mean, mean - lo) ** 2
}

function matchesCycle(
  x: Float32Array,
  times: number[],
  stride: number,
  spacing: number,
  levels: Levels,
  visible = false,
) {
  for (let i = stride; i < times.length; i++) {
    // Compare like crossings within each cycle. The intervening lobes
    // of a mixed signal need not have the same height or duration.
    const cycles = Math.floor(i / stride)
    const elapsed = times[i] - times[i % stride]
    const tolerance = Math.max(0.5, 0.02 * (elapsed / cycles))
    if (Math.abs(times[i] - times[i - stride] - spacing) > tolerance) return false
    // A held trace has independently interpolated endpoints.
    if (Math.abs(elapsed - cycles * spacing) > (visible ? 2 : 1) * tolerance) return false
  }
  if (!visible && spacing >= 8 && !steadyEnergy(x, times, stride, levels)) return false
  return repeats(x, spacing, levels)
}

export function periodStats(x: Float32Array, fs: number, levels: Levels) {
  const { mean, ac, lo, hi } = levels
  const rises = risingCrossings(x, mean)
  const intervals = Math.max(0, rises.length - 1)
  const hz = intervals && hi - lo > 1e-6 ? (fs * intervals) / (rises[intervals] - rises[0]) : null
  const falls = hz ? stepFalls(x, lo, hi) : undefined
  const raw = { hz, intervals, stepped: !!falls }
  if (hz && ac > 1e-7 && intervals >= 3) {
    if (falls) {
      const spacing = stepPeriod(rises, falls)
      if (spacing)
        return { ...raw, period: spacing / fs, cycles: intervals, crossingsPerCycle: 1, fitted: true }
    } else {
      // Try shortest first, with at least three complete cycles. Use
      // matching endpoints, discarding a trailing partial cycle only
      // from the estimate, never from the raw crossing statistics.
      // Sparse sampling can make several cycles line up better than one
      // through aliasing alone. Don't infer extra lobes in that case.
      const maxStride = fs / hz < 8 ? 1 : 8
      for (let stride = 1; stride <= maxStride && stride * 3 <= intervals; stride++) {
        const cycles = Math.floor(intervals / stride)
        const spacing = (rises[cycles * stride] - rises[0]) / cycles
        if (!matchesCycle(x, rises, stride, spacing, levels)) continue
        // In a short, sparse record a half-sample endpoint error can
        // exceed 0.1% of the duration. Use all edges after confirming
        // steadiness, and require the fit to pass the same checks.
        const fit = stride === 1 && spacing < 8 && cycles * spacing < 500 ? fittedSpacing(rises) : null
        const fitted = fit !== null && matchesCycle(x, rises, stride, fit, levels)
        return { ...raw, period: (fitted ? fit : spacing) / fs, cycles, crossingsPerCycle: stride, fitted }
      }
    }
  }
  return { ...raw, period: null, cycles: 0, crossingsPerCycle: 0, fitted: false }
}

export function visibleCrossings(
  x: Float32Array,
  offset: number,
  span: number,
  spacing: number,
  stats: Levels & ReturnType<typeof periodStats>,
) {
  const rises = risingCrossings(x, stats.mean, offset, span)
  const stride = stats.crossingsPerCycle
  if (rises.length <= stride) return
  if (stats.stepped) {
    const falls = stepFalls(x, stats.lo, stats.hi)
    if (!falls || stepCorrection(rises, spacing) || stepCorrection(falls, spacing)) return
  } else if (!matchesCycle(x, rises, stride, spacing, stats, true)) return
  return rises
}
