import { expect, it } from 'vitest'
import { cursorReadings, cursorWarning, periodMarks } from '../../src/cursors'
import { measure } from '../../src/dsp/analysis'
import { simulate } from '../../src/dsp/engine'
import { Scope } from '../../src/dsp/scope'
import { initial } from '../../src/state'

const fs = 48000
const phases = Array.from({ length: 24 }, (_, i) => 15 * i)

it('pairs corresponding crossings of a two-tone result, including reversed channels and uneven gaps', () => {
  for (const swapped of [false, true]) {
    for (const phase of phases) {
      const p = initial()
      p.time = 0.001
      p.mix = 'A+B'
      p.a.hz = 1000
      p.b = { ...p.a, hz: 500, phase, peak: 0.08 }
      if (swapped) [p.a, p.b] = [p.b, p.a]
      const r = new Scope(p, fs).frame()
      const { stats } = r
      if (!phase) {
        expect(stats.hz).toBeCloseTo(1000, 6)
        expect(stats.intervals).toBe(99)
        expect(stats.cycles).toBe(49)
      }
      expect(stats.period).toBeCloseTo(0.002, 9)
      const marks = periodMarks(r, 0.01)
      if (!marks) throw Error(`No full cycle at phase ${phase}°`)
      expect(cursorReadings(marks, r).reciprocal).toBeCloseTo(500, 6)
      expect(periodMarks(r, 0.0019)).toBeUndefined()
    }
  }
})

it('recognises the shortest repeating waveform with DC, fractional sample delays and multiple lobes', () => {
  for (const [hz, multiple] of [
    [1000, 1],
    [617, 2],
    [250, 4],
  ]) {
    const p = initial()
    p.mix = 'A+B'
    p.time = 0.001
    Object.assign(p.a, { hz: hz * multiple, offset: 1.2 })
    p.b = { ...p.a, hz, offset: 0, peak: 0.04, phase: 37 }
    const r = new Scope(p, fs).frame()
    expect(r.stats.period).toBeCloseTo(1 / hz, 8)
    const marks = periodMarks(r, 0.01)
    if (!marks) throw Error(`Missing marks for ${hz} Hz`)
    expect(cursorReadings(marks, r).reciprocal).toBeCloseTo(hz, 1)
  }
})

it('rejects changing amplitude despite identical crossing times, including on a held trace', () => {
  const p = initial()
  p.a.hz = 1000
  p.time = 0.001
  const r = new Scope(p, fs).frame()
  expect(r.stats.hz).toBeCloseTo(1000, 6)
  expect(r.stats.period).toBeCloseTo(0.001, 9)
  // Each complete sine cycle has zero mean, but its height keeps changing.
  const varying = Float32Array.from(
    { length: 4800 },
    (_, i) => (0.2 + 0.006 * Math.floor(i / 48)) * Math.sin((2 * Math.PI * i) / 48),
  )
  const stats = measure(varying, fs)
  expect(stats.hz).toBeCloseTo(1000, 6)
  expect(stats.period).toBeNull()
  r.data.result.set(varying.subarray(0, r.data.result.length))
  expect(periodMarks(r, 0.01)).toBeUndefined()
  const quiet = varying.map((v) => v * 1e-8)
  expect(measure(quiet, fs).period).toBeNull()
})

it('does not certify neighbouring tones when the record contains only part of a beat', () => {
  const p = initial()
  p.mix = 'A+B'
  p.a.hz = 5000
  p.b = { ...p.a, hz: 5002, peak: 0.08 }
  const r = new Scope(p, fs).frame()
  expect(r.stats.hz).toBeGreaterThan(4999)
  expect(r.stats.period).toBeNull()
  expect(periodMarks(r, 10 * p.time)).toBeUndefined()
})

for (const hz of [4100, 1234]) {
  for (const ideal of [true, false]) {
    it(`confirms ${hz} Hz ${ideal ? 'ideal' : 'corrected'} square and pulse timing across phases and duties`, () => {
      for (const [shape, duty] of [
        ['Square', 50],
        ['Pulse', 10],
        ['Pulse', 25],
        ['Pulse', 50],
        ['Pulse', 75],
        ['Pulse', 90],
      ] as const) {
        for (const phase of phases) {
          const p = initial()
          p.ideal = ideal
          p.time = hz === 4100 ? 0.0001 : 0.0002
          Object.assign(p.a, { shape, hz, phase, duty })
          const r = new Scope(p, fs).frame()
          const { stats } = r
          const id = `${shape} ${duty}% ${phase}°`
          expect(Math.abs(1 / (stats.period ?? Infinity) - hz), id).toBeLessThan(0.5)
          const marks = periodMarks(r, 10 * p.time)
          if (!marks) throw Error(`No marks for ${id}`)
          const { dt, reciprocal } = cursorReadings(marks, r)
          expect(reciprocal).toBe(1 / dt)
          if (ideal) {
            expect(dt * fs).toBeCloseTo(Math.round(dt * fs), 8)
            expect(Math.abs(dt * fs - fs / hz)).toBeLessThan(1)
            expect(cursorWarning(dt, r)).toContain('Step edges')
          } else expect(cursorWarning(dt, r)).toBeUndefined()
        }
      }
    })
  }
}

it('keeps the raw crossing rate and the actual cursor separation independent of the step fit', () => {
  const p = initial()
  p.ideal = true
  p.time = 0.0001
  Object.assign(p.a, { shape: 'Square', hz: 4100, peak: 0.72 })
  const r = new Scope(p, fs).frame()
  expect(r.stats.hz).toBeCloseTo(4100.25063, 5)
  expect(r.stats.cycles).toBe(409)
  expect(1 / (r.stats.period ?? Infinity)).toBeCloseTo(4100, 1)
  const marks = periodMarks(r, 0.001)
  if (!marks) throw Error('Missing square wave marks')
  expect(cursorReadings(marks, r).reciprocal).toBeCloseTo(4000, 6)
  expect(cursorWarning(marks[1] - marks[0], r)).toContain('20.833 µs')
})

it('uses the sampled step sequence in teaching mode, including aliases', () => {
  for (const [sampler, hz, observed] of [
    [1000, 4100, 100],
    [1000, 1234, 234],
    [2000, 1234, 766],
    [2000, 750, 750],
  ]) {
    const p = initial()
    p.sampler = sampler
    p.time = 0.005
    Object.assign(p.a, { shape: 'Pulse', hz, offset: 0.75 })
    const r = new Scope(p, sampler).frame()
    expect(Math.abs(1 / (r.stats.period ?? Infinity) - observed)).toBeLessThan(0.5)
    expect(periodMarks(r, 0.05)).toBeDefined()
    expect(cursorWarning(1 / observed, r)).toContain('Step edges')
  }
})

it('keeps sparse sine aliases measurable on short teaching records', () => {
  for (const sampler of [1000, 2000]) {
    for (const hz of [440, 750]) {
      for (const phase of phases) {
        const p = initial()
        p.sampler = sampler
        Object.assign(p.a, { hz, phase })
        // Use just the 100 ms measurement record. The teaching DFT is a
        // separate one-second measurement and cannot supply the answer.
        const data = simulate(p, sampler / 10, sampler)
        const stats = measure(data.result, sampler)
        const observed = sampler === 1000 && hz === 750 ? 250 : hz
        expect(Math.abs(1 / (stats.period ?? Infinity) - observed)).toBeLessThan(0.2)
        expect(periodMarks({ data, stats, fs: sampler, offset: 0 }, 0.1)).toBeDefined()
        if (sampler === 1000 && hz === 440 && phase === 180) {
          expect(Math.abs((stats.hz ?? 0) - hz)).toBeGreaterThan(1.9)
          expect(stats.fitted).toBe(true)
        }
      }
    }
  }
})

it('requires one steady timing model for both edges of a two-level signal', () => {
  // The rising edges alone look perfect. The falling edges drift by ten samples.
  const changingDuty = Float32Array.from({ length: 4800 }, (_, i) =>
    i % 48 < 10 + Math.floor(i / 480) ? 1 : -1,
  )
  const stats = measure(changingDuty, fs)
  expect(stats.hz).toBeCloseTo(1000, 6)
  expect(stats.period).toBeNull()
  const drift = Float32Array.from({ length: 4800 }, (_, i) =>
    Math.sin(2 * Math.PI * (i / 12 + (i / 4800) ** 2)) > 0 ? 1 : -1,
  )
  expect(measure(drift, fs).period).toBeNull()
})
