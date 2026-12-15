import { clamp, round } from './state'
import type { Reading } from './lessons'

export const snaps = ['Free', 'Sample', 'Peak', 'Trough', 'Zero crossing'] as const
export type Snap = (typeof snaps)[number]

export function snapped(t: number, span: number, r: Reading, mode: Snap) {
  if (mode === 'Free') return round(t, 9)
  const x = r.data.result
  const at = t * r.fs + r.offset
  let best = Math.round(at)
  if (mode !== 'Sample') {
    let distance = Infinity
    const radius = Math.max(4, Math.ceil((span * r.fs) / 10))
    for (let i = Math.max(1, best - radius), end = Math.min(x.length - 1, best + radius); i < end; i++) {
      let index = i
      if (mode === 'Peak' && !(x[i] > x[i - 1] && x[i] >= x[i + 1])) continue
      if (mode === 'Trough' && !(x[i] < x[i - 1] && x[i] <= x[i + 1])) continue
      if (mode === 'Zero crossing') {
        if (x[i - 1] * x[i] > 0 || x[i] === x[i - 1]) continue
        index -= x[i] / (x[i] - x[i - 1])
      }
      if (Math.abs(index - at) < distance) {
        best = index
        distance = Math.abs(index - at)
      }
    }
  }
  return clamp((best - r.offset) / r.fs, 0, span)
}
export function cursorReadings(marks: number[], r: Reading) {
  const { result } = r.data
  const [a, b] = marks.map((t) => result[clamp(Math.round(t * r.fs + r.offset), 0, result.length - 1)])
  const dt = marks[1] - marks[0]
  return { dt, reciprocal: dt ? 1 / Math.abs(dt) : undefined, dy: b - a, a, b }
}

// Place both cursors on real crossings inside the visible record. Never
// extrapolate across the display edge from the generator's nominal frequency.
export function periodMarks(r: Pick<Reading, 'data' | 'stats' | 'fs' | 'offset'>, span: number) {
  const x = r.data.result,
    { hz, mean, pp } = r.stats
  if (pp <= 1e-6) return
  let last: number | undefined
  for (let i = 1; i < x.length; i++) {
    if (x[i - 1] >= mean || x[i] < mean) continue
    const t = (i - 1 + (mean - x[i - 1]) / (x[i] - x[i - 1]) - r.offset) / r.fs
    if (t < 0 || t > span) continue
    if (last !== undefined && (!hz || Math.abs((t - last) * hz - 1) < 0.03)) return [last, t]
    last = t
  }
}
