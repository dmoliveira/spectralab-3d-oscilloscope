import { expect, it } from 'vitest'
import { simulate } from '../../src/dsp/engine'
import { Scope } from '../../src/dsp/scope'
import { metadata, pinCapture } from '../../src/io'
import { preset } from '../../src/lessons'
import { initial } from '../../src/state'

it('samples the full 750 Hz triangle before the 1 kHz teaching DFT', () => {
  const p = initial()
  p.a.shape = 'Triangle'
  p.a.hz = 750
  p.sampler = 1000
  const scope = new Scope(p, p.sampler)
  const { stats, fft } = scope.frame()
  expect(stats.peak).toBeCloseTo(0.4, 7)
  expect(fft.peak * fft.df).toBe(250)
  expect(fft.bins[fft.peak]).toBeCloseTo(0.4, 7)
  expect(scope.capture().data.result.slice(0, 4)).toEqual(Float32Array.of(-0.4, 0, 0.4, 0))
  expect(p.ideal).toBe(false)
})

// Values at 0°, 90°, 180° and 270°. At 3/4 of the sample rate the
// same phases are visited in reverse order, starting at 0°.
for (const [shape, quarters] of [
  ['Square', [1, 1, -1, -1]],
  ['Pulse', [1, -1, -1, -1]],
  ['Saw', [-1, -0.5, 0, 0.5]],
  ['Triangle', [-1, 0, 1, 0]],
] as const) {
  it(`uses ideal ${shape} samples below and above Nyquist on A and B before mixing`, () => {
    for (const sampler of [1000, 2000]) {
      const p = initial()
      p.sampler = sampler
      p.a = { ...p.a, shape, duty: 25, hz: sampler / 4, peak: 1 }
      p.b = { ...p.a, hz: (3 * sampler) / 4, peak: 0.5 }
      p.mix = 'A+B'
      const data = simulate(p, 4, sampler)
      const reversed = quarters.map((_, i) => quarters[(4 - i) % 4] / 2)
      expect([...data.a]).toEqual(quarters)
      expect([...data.b]).toEqual(reversed)
      expect([...data.result]).toEqual(quarters.map((v, i) => v + reversed[i]))
    }
  })
}

it.each([false, true])('returns to the configured 48 kHz mode (ideal: %s) after teaching', (ideal) => {
  const p = initial()
  p.a.shape = 'Triangle'
  p.a.hz = 750
  p.ideal = ideal
  const before = new Scope(p, 48000).frame()
  expect(before.stats.peak).toBeCloseTo(ideal ? 0.4 : 0.39166667, 7)
  p.sampler = 1000
  expect(simulate(p, 1, p.sampler).a[0]).toBeCloseTo(-0.4, 7)
  p.sampler = 0
  expect(p.ideal).toBe(ideal)
  const after = new Scope(p, 48000).frame()
  expect(after.data.result).toEqual(before.data.result)
  expect(after.fft.bins).toEqual(before.fft.bins)
})

it.each([
  [1000, 250, 300],
  [2000, 750, 700],
])('measures the manual and guided sine peaks at %i samples/s', (sampler, manualHz, guidedHz) => {
  const manual = initial()
  manual.a.hz = 750
  for (const [p, hz] of [
    [manual, manualHz],
    [preset(9), guidedHz],
  ] as const) {
    p.sampler = sampler
    const { fft } = new Scope(p, sampler).frame()
    expect(fft.n).toBe(sampler)
    expect(fft.peak * fft.df).toBe(hz)
    expect(fft.bins[fft.peak]).toBeCloseTo(0.4, 7)
  }
})

it('exports the captured sampling preference and actual preprocessing after the preset changes', () => {
  const p = initial()
  p.sampler = 1000
  const scope = new Scope(p, p.sampler)
  const record = scope.capture()
  const capture = pinCapture(record, { ...scope.frame(), epoch: 3, revision: 4 }, p)
  expect(metadata(record, p).sampling).toEqual({ configuredIdeal: false, effectiveIdeal: true })
  p.sampler = 0
  p.ideal = true
  expect(metadata(structuredClone(capture), p)).toMatchObject({
    preset: { sampler: 1000, ideal: false },
    sampling: { configuredIdeal: false, effectiveIdeal: true },
    transform: 'Rectangular DFT',
  })
})

it('keeps pre-override snapshots labelled with their original sampling mode', () => {
  const p = initial()
  p.sampler = 1000
  const scope = new Scope(p, p.sampler)
  const { data, start, fs, count, trace } = pinCapture(
    scope.capture(),
    { ...scope.frame(), epoch: 1, revision: 1 },
    p,
  )
  const tail = { data, start, fs, count }
  const original = { configuredIdeal: false, effectiveIdeal: false }
  expect(metadata(tail, p).sampling).toEqual(original)
  expect(metadata({ ...tail, trace }, { ...p, ideal: true }).sampling).toEqual(original)
})
