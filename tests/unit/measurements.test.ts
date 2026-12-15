import { describe, expect, it } from 'vitest'
import { periodMarks } from '../../src/cursors'
import { measure, spectrum } from '../../src/dsp/analysis'
import { simulate } from '../../src/dsp/engine'
import { Scope } from '../../src/dsp/scope'
import { initial, shapes, sizes, windows } from '../../src/state'

const fs = 48000

describe('result measurements', () => {
  for (const channel of ['b', 'a'] as const) {
    it(`uses the same one-second interval for solo ${channel} regardless of the other oscillator`, () => {
      const p = initial()
      p.mix = channel === 'b' ? 'B' : 'A'
      p.trigger = channel
      p.time = 0.1
      p[channel].enabled = true
      p[channel].hz = 2
      const other = p[channel === 'b' ? 'a' : 'b']
      for (const hz of [440, 2, 0.3]) {
        other.hz = hz
        other.enabled = hz !== 2
        const { stats } = new Scope(p, fs).frame()
        expect(stats.seconds).toBe(1)
        expect(stats.hz).toBeCloseTo(2, 6)
        expect(stats.rms).toBeCloseTo(0.4 / Math.SQRT2, 6)
      }
      p[channel].enabled = false
      expect(new Scope(p, fs).frame().stats).toMatchObject({ rms: 0, hz: null })
      Object.assign(p[channel], { enabled: true, peak: 0, offset: 0.25 })
      expect(new Scope(p, fs).frame().stats).toMatchObject({ rms: 0.25, hz: null })
    })
  }

  it('measures the actual filtered product over the labelled interval', () => {
    const p = initial()
    p.a.hz = 200
    p.b = { ...p.a }
    p.mix = 'A×B'
    p.filter = 'High-pass'
    p.time = 0.2
    const scope = new Scope(p, fs)
    const { stats } = scope.frame()
    expect(stats.seconds).toBe(2)
    expect(stats.hz).toBeCloseTo(400, 4)
    expect(stats).toEqual(measure(scope.capture().data.result, fs))
  })

  it('finds 1 Hz and adjacent marks across ten visible cycles, with no invented short-record rate', () => {
    const p = initial()
    p.a.hz = 1
    p.time = 1
    const r = new Scope(p, fs).frame()
    expect(r.stats.hz).toBeCloseTo(1, 3)
    const marks = periodMarks(r, 10)
    expect(marks).toBeDefined()
    if (marks) expect(marks[1] - marks[0]).toBeCloseTo(1, 6)
    p.time = 0.005
    const short = new Scope(p, fs).frame()
    expect(short.stats.hz).toBeNull()
    expect(periodMarks(short, 0.05)).toBeUndefined()
  })
})

describe('audit signal and transform matrix', () => {
  it('repeats finite samples for all waveforms with and without edge correction', () => {
    const p = initial()
    for (const shape of shapes) {
      p.a.shape = shape
      for (const ideal of [false, true]) {
        p.ideal = ideal
        const x = simulate(p, 2048).result
        expect(x.every(Number.isFinite)).toBe(true)
        expect(x).toEqual(simulate(p, x.length).result)
      }
    }
  })

  it('preserves coherent peak and integrated power for every FFT size and window and measures aliases', () => {
    const p = initial()
    p.a.hz = 750
    p.a.peak = 1
    const x = simulate(p, Math.max(...sizes)).result
    for (const size of sizes) {
      for (const window of windows) {
        const f = spectrum(x.subarray(0, size), fs, window)
        expect(f.peak * f.df).toBe(750)
        expect(f.bins[f.peak]).toBeCloseTo(1, 5)
        expect(f.psd.reduce((sum, v) => sum + v * f.df, 0)).toBeCloseTo(0.5, 5)
      }
    }
    for (const sampler of [1000, 2000]) {
      p.sampler = sampler
      const { fft, stats } = new Scope(p, sampler).frame()
      expect(fft.peak * fft.df).toBe(sampler === 1000 ? 250 : 750)
      // At 2 kHz the 75 rising crossings span 74 cycles from sample 0
      // to 197 + sin(π/4)/(1 + sin(π/4)). This is not the DFT bin.
      const crossingRate = sampler === 1000 ? 250 : (74 * sampler) / (196 + Math.SQRT2)
      expect(stats.hz).toBeCloseTo(crossingRate, 5)
    }
  })

  it('preserves opposite-sine arithmetic and settled biquad gains at cutoff', () => {
    const p = initial()
    p.b = { ...p.a, phase: 180 }
    for (const [mix, rms] of [
      ['A+B', 0],
      ['A−B', 0.56568542],
      ['A×B', 0.09797959],
    ] as const) {
      p.mix = mix
      const actual = measure(simulate(p, fs).result, fs).rms
      expect(Math.abs(actual - rms)).toBeLessThan(rms ? 1e-7 : 1e-15)
    }
    p.mix = 'A'
    p.a.hz = p.cut
    for (const [filter, rms] of [
      ['Bypass', 0.28284271],
      ['Band-pass', 0.28284271],
      ['Low-pass', 0.2],
      ['High-pass', 0.2],
      ['Notch', 0],
    ] as const) {
      p.filter = filter
      const x = simulate(p, fs).result.subarray(fs / 2)
      expect(Math.abs(measure(x, fs).rms - rms)).toBeLessThan(rms ? 1e-7 : 1e-12)
    }
  })
})
