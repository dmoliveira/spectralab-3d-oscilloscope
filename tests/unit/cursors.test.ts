import { expect, it } from 'vitest'
import { cursorReadings, periodMarks, snapped } from '../../src/cursors'
import { Scope } from '../../src/dsp/scope'
import { initial } from '../../src/state'

const fs = 48000

it('interpolates both amplitudes at the fractional times of a high-frequency period', () => {
  const p = initial()
  p.a.hz = 5530.62
  p.a.peak = 0.72
  p.time = 0.0001
  const scope = new Scope(p, fs)
  for (const n of [0, 1, 36, 71, 125]) {
    scope.advance(n)
    const r = scope.frame()
    const marks = periodMarks(r, 0.001)
    if (!marks) throw Error('Missing visible period')
    const { dy, a, b } = cursorReadings(marks, r)
    expect(Math.abs(dy)).toBeLessThan(1e-8)
    for (const [i, raw] of [a, b].entries()) {
      expect(raw).toBe(r.data.result[Math.round(marks[i] * fs + r.offset)])
    }
  }
})

it('uses the interpolated trace for arbitrary times, including the last guarded segment', () => {
  const x = Float32Array.of(-1, 1, 0, -1, 3, -1)
  const r = { data: { a: x, b: x, result: x }, fs: 4, offset: 0.25 }
  const reading = cursorReadings([0, 1], r)
  expect(reading).toMatchObject({ dy: 2.5, a: -1, b: 3 })
  expect(snapped(0, 1, r, 'Sample')).toBe(0.1875)
  expect(snapped(1, 1, r, 'Sample')).toBe(0.9375)
  expect(snapped(0, 1, r, 'Zero crossing')).toBe(0.0625)
  r.offset = 0.75
  expect(snapped(1, 1, r, 'Zero crossing')).toBe(1)
  expect(snapped(1, 1, r, 'Sample')).toBe(0.8125)
})
