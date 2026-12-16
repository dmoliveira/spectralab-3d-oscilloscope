import { expect, it } from 'vitest'
import { cursorReadings, cursorWarning, periodMarks, snapped } from '../../src/cursors'
import { Scope } from '../../src/dsp/scope'
import { measure } from '../../src/dsp/analysis'
import { initial } from '../../src/state'

const fs = 48000

it('keeps the raw rate but never promotes a coincidental noise or chirp interval to a period', () => {
  for (const seed of [...Array.from({ length: 64 }, (_, i) => i + 1), 123456789, 0xffffffff]) {
    const p = initial()
    p.a.shape = 'White noise'
    p.a.seed = seed
    p.time = 0.001
    const scope = new Scope(p, fs)
    for (const n of [0, 37, 8192]) {
      scope.advance(n)
      const r = scope.frame()
      if (seed === 17 && !n) expect(r.stats.hz).toBeCloseTo(12236.904, 3)
      expect(r.stats.hz).toBeGreaterThan(0)
      expect(r.stats.period).toBeNull()
      expect(periodMarks(r, 0.01)).toBeUndefined()
      expect(cursorReadings([0, 0.001], r).reciprocal).toBe(1000)
    }
  }
  for (const [hz, endHz, seconds, skip] of [
    [220, 880, 2, 24480],
    [15000, 20000, 0.1, 0],
    [15000, 20000, 2, 4800],
    [20000, 15000, 0.1, 701],
  ]) {
    const p = initial()
    Object.assign(p.a, { shape: 'Chirp', hz, endHz, seconds })
    p.time = 0.001
    const scope = new Scope(p, fs)
    scope.advance(skip)
    const r = scope.frame()
    expect(r.stats.hz).toBeGreaterThan(0)
    expect(r.stats.period).toBeNull()
    expect(periodMarks(r, 0.01)).toBeUndefined()
  }
})

it('uses the longer history for a short sweep but rejects a lone interval and an inconsistent held trace', () => {
  const p = initial()
  const r = new Scope(p, fs).frame()
  const span = 10 * p.time
  const pair = periodMarks(r, span)
  if (!pair) throw Error('Missing 440 Hz pair')
  expect(cursorReadings(pair, r).reciprocal).toBeCloseTo(440, 2)
  expect(measure(r.data.result, fs).period).toBeNull()
  expect(r.stats.period).toBeCloseTo(1 / 440, 9)
  // If the screen is older than the measurement record, a good pair
  // followed by a spurious crossing must not validate the whole trace.
  r.data.result[215] = -1
  r.data.result[216] = 1
  expect(periodMarks(r, span)).toBeUndefined()

  p.a.hz = 2
  p.time = 0.1
  const short = new Scope(p, fs).frame()
  expect(short.stats.hz).toBeCloseTo(2, 6)
  expect(short.stats.period).toBeNull()
  expect(periodMarks(short, 1)).toBeUndefined()
})

it('keeps the cursor reciprocal independent of a many-cycle estimate across phases and sample densities', () => {
  for (const hz of [750, 15000, 16000, 17000, 18000, 19000, 20000]) {
    for (const phase of [0, 17, 45, 90, 215, 359]) {
      for (const time of [0.0001, 0.001, 0.002]) {
        const p = initial()
        Object.assign(p.a, { hz, phase })
        p.time = time
        const r = new Scope(p, fs).frame()
        const { stats } = r
        expect(stats.period).not.toBeNull()
        expect((stats.period ?? 0) * fs).toBeCloseTo(fs / hz, 3)
        expect(stats.intervals).toBeGreaterThan(70)
        expect(Math.abs((stats.hz ?? 0) - hz)).toBeLessThan(2)
        if (time * 10 * hz < 2) continue
        const marks = periodMarks(r, time * 10)
        if (!marks) throw Error(`Missing pair at ${hz} Hz, ${phase}°, ${time} s/div`)
        const { reciprocal, dy } = cursorReadings(marks, r)
        expect(reciprocal).toBe(1 / (marks[1] - marks[0]))
        expect(!!cursorWarning(marks[1] - marks[0], r)).toBe(hz >= 15000)
        expect(Math.abs(dy)).toBeLessThan(1e-8)
        if (hz === 750) expect(reciprocal).toBeCloseTo(750, 5)
        if (hz === 20000 && phase === 0 && time === 0.001) {
          expect(stats.hz).toBeCloseTo(20000.43, 2)
          expect(Math.abs((reciprocal ?? 0) - hz)).toBeGreaterThan(500)
        }
      }
    }
  }
})

it('measures the mixed result rather than either source frequency', () => {
  const p = initial()
  p.b = { ...p.a }
  p.mix = 'A×B'
  const r = new Scope(p, fs).frame()
  const marks = periodMarks(r, 10 * p.time)
  if (!marks) throw Error('Missing product cycle')
  expect(r.stats.period).toBeCloseTo(1 / 880, 9)
  expect(cursorReadings(marks, r).reciprocal).toBeCloseTo(880, 2)
})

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
