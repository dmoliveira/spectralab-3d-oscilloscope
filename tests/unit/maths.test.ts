import { describe, expect, it } from 'vitest'
import { simulate } from '../../src/dsp/engine'
import { Scope } from '../../src/dsp/scope'
import { equations, sourceEquation } from '../../src/maths'
import { initial, readPreset } from '../../src/state'

describe('Visual maths', () => {
  it('provides shareable examples with a visible, unclipped time trace', () => {
    for (const { name, patch } of equations) {
      const p = readPreset(JSON.stringify(patch))
      const { stats } = new Scope(p, p.sampler || 48000).frame()
      expect(stats.pp, name).toBeGreaterThan(0)
      expect(stats.peak, name).toBeLessThan(4 * p.gain)
    }
  })

  it('shows only the odd harmonics actually sampled, including the Nyquist boundary', () => {
    const p = initial()
    p.sampler = 1000
    p.a = { ...p.a, shape: 'Fourier square', hz: 100, terms: 5, phase: 90, peak: 1, offset: -0.2 }
    const formula = () => sourceEquation(p, 'a', p.sampler).join(' ')
    expect(formula()).toContain('2 of 5 below Nyquist')
    expect(formula()).toContain('π/2')
    expect(formula()).toContain('− 0.2')
    expect(simulate(p, 1, p.sampler).a[0]).toBeCloseTo((4 / Math.PI) * (1 - 1 / 3) - 0.2)

    p.a.hz = 500
    expect(formula()).toContain('no terms below Nyquist')
    expect(simulate(p, 1, p.sampler).a[0]).toBeCloseTo(-0.2)
  })

  it('describes the effective teaching waveform and restores the regular correction label on exit', () => {
    const p = initial()
    p.a.shape = 'Triangle'
    p.a.hz = 750
    const formula = () => sourceEquation(p, 'a', p.sampler || 48000).join(' ')
    expect(formula()).toContain('Edge correction')
    p.sampler = 1000
    expect(formula()).not.toContain('Edge correction')
    expect(formula()).toContain('A = 0.4')
    p.sampler = 0
    expect(formula()).toContain('Edge correction')
  })

  it('distinguishes a sweep, noise and an inactive channel from fixed-frequency waves', () => {
    const p = initial()
    p.a.shape = 'Chirp'
    p.b.shape = 'White noise'
    expect(sourceEquation(p, 'a', 48000).join(' ')).toContain('440 → 880 Hz')
    expect(sourceEquation(p, 'b', 48000).join(' ')).toContain('off')
    p.b.enabled = true
    for (const ch of ['a', 'b'] as const) {
      expect(sourceEquation(p, ch, 48000).join(' ')).not.toMatch(/T =|rad\/s/)
    }
  })
})
