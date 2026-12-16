import { clamp, round } from './state'
import type { Reading } from './lessons'
import { visibleCrossings } from './dsp/period'

export const snaps = ['Free', 'Sample', 'Peak', 'Trough', 'Zero crossing'] as const
export type Snap = (typeof snaps)[number]
type Trace = Pick<Reading, 'data' | 'fs' | 'offset'>

export function cursorTime(t: number) {
  if (round(Math.abs(t), 7) >= 1) return `${round(t, 7)} s`
  if (round(Math.abs(t), 9) >= 0.001) return `${round(t * 1000, 5)} ms`
  return `${round(t * 1e6, 3)} µs`
}

export function snapped(t: number, span: number, r: Trace, mode: Snap) {
  if (mode === 'Free') return clamp(round(t, 9), 0, span)
  const x = r.data.result
  const at = t * r.fs + r.offset
  const right = r.offset + span * r.fs
  // A guard sample outside the screen is useful for interpolation, but it
  // must not win a snap and then be clamped to a different time.
  const lo = Math.ceil(r.offset - 1e-7),
    hi = Math.min(x.length - 1, Math.floor(right + 1e-7))
  let best = lo <= hi ? clamp(Math.round(at), lo, hi) : at
  if (mode !== 'Sample') {
    let distance = Infinity
    const radius = Math.max(4, Math.ceil((span * r.fs) / 10))
    const end = Math.min(x.length - (mode === 'Zero crossing' ? 1 : 2), Math.ceil(at + radius))
    for (let i = Math.max(1, Math.floor(at - radius)); i <= end; i++) {
      let index = i
      if (mode === 'Peak' && !(x[i] > x[i - 1] && x[i] >= x[i + 1])) continue
      if (mode === 'Trough' && !(x[i] < x[i - 1] && x[i] <= x[i + 1])) continue
      if (mode === 'Zero crossing') {
        if (x[i - 1] * x[i] > 0 || x[i] === x[i - 1]) continue
        index -= x[i] / (x[i] - x[i - 1])
      }
      if (index >= r.offset - 1e-7 && index <= right + 1e-7 && Math.abs(index - at) < distance) {
        best = index
        distance = Math.abs(index - at)
      }
    }
  }
  return clamp((best - r.offset) / r.fs, 0, span)
}
export function cursorReadings(marks: number[], r: Trace) {
  const { result } = r.data
  const [x, y] = marks.map((t) => clamp(t * r.fs + r.offset, 0, result.length - 1))
  const interpolate = (at: number) => {
    const i = Math.floor(at)
    return result[i] + (at - i) * (result[Math.ceil(at)] - result[i])
  }
  const dt = marks[1] - marks[0]
  return {
    dt,
    reciprocal: dt ? 1 / Math.abs(dt) : undefined,
    dy: interpolate(y) - interpolate(x),
    a: result[Math.round(x)],
    b: result[Math.round(y)],
  }
}

export function cursorWarning(dt: number, { fs, stats }: Pick<Reading, 'fs' | 'stats'>) {
  const density = stats.period && stats.period * fs
  if (stats.stepped && density) {
    const sparse = density < 8 ? `Only ${round(density, 2)} samples/cycle. ` : ''
    return `${sparse}Step edges can fall anywhere between samples (${cursorTime(1 / fs)} apart). A single gap can be off by one sample. Prefer the multi-cycle estimate.`
  }
  if (density && density < 8)
    return `Only ${round(density, 2)} samples/cycle. Interpolation can bias a single cycle. Prefer the multi-cycle estimate.`
  const gap = Math.abs(dt) * fs
  if (gap && gap < 8)
    return 'Δt spans fewer than eight sample intervals. Small cursor shifts can change 1/Δt substantially.'
}

// The wider measurement record supplies confidence for short sweeps. The
// displayed trace may be older, so check it too and only use visible points.
export function periodMarks(r: Trace & Pick<Reading, 'stats'>, span: number) {
  const { period, crossingsPerCycle: stride } = r.stats
  if (!period) return
  const spacing = period * r.fs
  const rises = visibleCrossings(r.data.result, r.offset, span * r.fs, spacing, r.stats)
  if (!rises) return
  let best = Infinity,
    end = stride
  for (let i = stride; i < rises.length; i++) {
    const error = Math.abs(rises[i] - rises[i - stride] - spacing)
    if (error < best) {
      best = error
      end = i
    }
  }
  return [rises[end - stride] / r.fs, rises[end] / r.fs]
}
