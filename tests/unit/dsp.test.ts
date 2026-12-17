import { describe, expect, it } from 'vitest'
import { initial, fromLink, readPreset, waveform } from '../../src/state'
import { crossing, db, measure, projection, spectrum, transform } from '../../src/dsp/analysis'
import { buffers, convolve, engine, renderBlock, Ring, simulate, tau } from '../../src/dsp/engine'
import { Scope } from '../../src/dsp/scope'
import { check, evidence, preset } from '../../src/lessons'

describe('raw sample contracts', () => {
  it('quarter turns, cosine, complete cycles and cancellation', () => {
    const p = initial()
    p.a.hz = 12000
    p.a.peak = 1
    const x = simulate(p, 4).result
    for (const [i, v] of [0, 1, 0, -1].entries()) expect(x[i]).toBeCloseTo(v, 6)
    p.a.phase = 90
    p.b = { ...p.a, phase: 0, shape: 'Cosine' }
    p.mix = 'A−B'
    expect(measure(simulate(p, 1024).result, 48000).peak).toBeLessThan(1e-6)
    const q = preset(4)
    q.b.phase = 180
    const y = simulate(q, 4800)
    expect(measure(y.a, 48000).rms).toBeCloseTo(0.2828427, 6)
    expect(measure(y.result, 48000).peak).toBeLessThan(1e-6)
    expect(measure(y.result, 48000).hz).toBeNull()
  })
  it('is continuous over irregular, 128-frame and wrapped blocks', () => {
    const p = preset(4)
    p.a.shape = 'White noise'
    p.b.shape = 'Chirp'
    p.filter = 'Low-pass'
    const x = simulate(p, 4096),
      e = engine(p, 48000),
      y = buffers(4096)
    for (let i = 0; i < 4096; i += 128) renderBlock(p, e, y, 128, i)
    expect(x.result).toEqual(y.result)
    const ring = new Ring(113),
      r = engine(p, 48000)
    for (const n of [1, 112, 173, 2048, 1762]) ring.write(p, r, n)
    expect(ring.read('result', 4096, 113)).toEqual(x.result.slice(-113))
    expect(() => ring.read('a', 4096, 114)).toThrow()
    expect(crossing(new Float32Array([-1, -0.25, 0.75, 1]), 0)).toBeCloseTo(1.25)
  })
  it('calibrates periods independently of rendering', () => {
    const p = initial()
    p.time = 0.001
    for (const f of [1000, 500]) {
      p.a.hz = f
      const r = new Scope(p, 48000).frame()
      expect(r.stats.hz).toBeCloseTo(f, 5)
      expect(r.data.a.length).toBe(482)
      expect(r.stats.peak).toBeCloseTo(0.4, 5)
    }
  })
  it('FIR, settled biquad and independently projected beat frequencies', () => {
    expect([...convolve([1, 2, 3], [1, 1])]).toEqual([1, 3, 5, 3])
    const p = initial()
    p.filter = 'Low-pass'
    p.a.hz = 1000
    p.a.peak = 1
    p.q = Math.SQRT1_2
    expect(db(projection(simulate(p, 96000).result.subarray(48000), 1000, 48000).amp)).toBeCloseTo(-3.0103, 2)
    const q = preset(5)
    q.a.peak = q.b.peak = 0.3
    q.b.hz = 442
    for (const mix of ['A+B', 'A×B'] as const) {
      q.mix = mix
      const data = simulate(q, 144000).result
      for (const f of [2, 440, 442, 882]) {
        const original = f === 440 || f === 442
        expect(projection(data, f, 48000).amp).toBeCloseTo(
          mix === 'A+B' ? (original ? 0.3 : 0) : original ? 0 : 0.045,
          4,
        )
      }
    }
  })
})
describe('Fourier conventions', () => {
  it('scales DC, interior, Nyquist and multiplication', () => {
    const p = initial()
    p.a.hz = 1500
    p.a.peak = 0.5
    for (const w of ['Hann', 'Rectangular'] as const) {
      const f = spectrum(simulate(p, 4096).a, 48000, w)
      expect(f.peak).toBe(128)
      expect(f.bins[128]).toBeCloseTo(0.5, 5)
      expect(db(f.bins[128])).toBeCloseTo(-6.0206, 3)
    }
    const x = Float32Array.from({ length: 256 }, (_, i) => 0.25 + (i % 2 ? -0.5 : 0.5))
    const { bins } = spectrum(x, 48000, 'Rectangular')
    expect(bins[0]).toBe(0.25)
    expect(bins[128]).toBe(0.5)
    p.a.peak = 1
    p.b = { ...p.a }
    p.mix = 'A×B'
    const f = spectrum(simulate(p, 4096).result, 48000, 'Rectangular')
    expect(f.bins[0]).toBeCloseTo(0.5, 5)
    expect(f.bins[256]).toBeCloseTo(0.5, 5)
  })
  it('matches direct complex projections and reconstructs seeded noise', () => {
    const p = initial()
    p.a.shape = 'White noise'
    const x = simulate(p, 256).a,
      re = Float64Array.from(x),
      im = new Float64Array(x.length)
    transform(re, im)
    for (let i = 0; i <= 128; i++) {
      const ref = projection(x, i, 256)
      expect(re[i]).toBeCloseTo(ref.r, 7)
      expect(im[i]).toBeCloseTo(ref.m, 7)
    }
    transform(re, im, true)
    expect(Float32Array.from(re)).toEqual(x)
    expect(() => measure(new Float32Array([NaN]), 48000)).toThrow()
  })
  it('deliberately aliases 700 Hz at 1 kHz', () => {
    const x = simulate(preset(9), 1000, 1000).a
    expect(Math.max(...x.map((v, i) => Math.abs(v + 0.4 * Math.sin(tau * 0.3 * i))))).toBeLessThan(1e-6)
  })
})
describe('learner evidence', () => {
  for (let id = 0; id < 11; id++)
    it(`requires a measured solution in lab ${id + 1}`, () => {
      const p = preset(id),
        fs = p.sampler || 48000
      let marks = [0, 0]
      const pass = () =>
        check(id, p, { ...new Scope(p, fs).frame(), revision: 1, epoch: 1, extra: evidence(p, fs, id) }, marks)
      expect(pass()).toBe(false)
      switch (id) {
        case 0:
          marks = [0.5, 1]
          break
        case 1:
          p.a.peak = 0.5
          break
        case 2:
          p.a.phase = 90
          break
        case 3:
          p.a.offset = 0.3
          break
        case 4:
          p.b.phase = 180
          break
        case 5:
          p.b.hz = 438
          break
        case 6:
          p.b.phase = 270
          break
        case 7:
          marks = [1125, 375]
          break
        case 8:
          p.a.terms = 10
          break
        case 9:
          marks = [300, 0]
          break
        case 10:
          p.cut = 50
          break
      }
      expect(pass()).toBe(true)
      p.a.enabled = false
      expect(pass()).toBe(false)
    })
  it('round-trips a fixed tone and sweep through a v1 link, including a legacy descending chirp', () => {
    const p = initial()
    p.a = { ...p.a, shape: 'Chirp', hz: 1800, endHz: 200 }
    p.b.hz = 594.81
    p.b = { ...waveform(p.b, 'Chirp'), hz: 325, endHz: 1200 }
    const restored = fromLink(`#p=${encodeURIComponent(JSON.stringify(p))}`)
    expect(restored.a).toMatchObject({ shape: 'Chirp', hz: 1800, endHz: 200 })
    const a = waveform(restored.a, 'Sine')
    expect(a.hz).toBe(440)
    expect(waveform(a, 'Chirp')).toMatchObject({ hz: 1800, endHz: 200 })
    const b = waveform(waveform(restored.b, 'White noise'), 'Triangle')
    expect(b.hz).toBe(594.81)
    expect(waveform(b, 'Chirp')).toMatchObject({ hz: 325, endHz: 1200 })
    for (const alternateHz of [0, 20001, '440', null])
      expect(() => readPreset(JSON.stringify({ ...p, a: { ...p.a, alternateHz } }))).toThrow()
  })
  it('rejects unrecognised, non-finite and unsafe preset data', () => {
    expect(readPreset(JSON.stringify(initial()))).toEqual(initial())
    for (const v of [{ version: 2 }, { a: { hz: Infinity } }, { mix: 'other' }, { audio: true }])
      expect(() => readPreset(JSON.stringify({ ...initial(), ...v }))).toThrow()
    expect(() => fromLink(`#p=${'x'.repeat(8193)}`)).toThrow()
  })
})
