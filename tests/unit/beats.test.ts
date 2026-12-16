import { describe, expect, it } from 'vitest'
import { measureBeats } from '../../src/dsp/beats'
import { simulate } from '../../src/dsp/engine'
import { Scope } from '../../src/dsp/scope'
import { check, evidence, observation, preset } from '../../src/lessons'
import { sampleNumber } from '../../src/state'

const fs = 48000
const beats = 5

describe('Lab 06 · three-second envelope check', () => {
  it.each([
    [438, 2, 0.5],
    [439, 1, 1],
    [440, 0, 0],
    [440.1, 0.1, 0],
    [441, 1, 1],
    [441.5, 1.5, 2 / 3],
    [442, 2, 0.5],
    [445, 5, 0.2],
  ])('separates predicted rate, measured spacing and credit at B = %s Hz', (hz, rate, spacing) => {
    const p = preset(beats)
    p.b.hz = hz
    for (const phase of [0, 9, 90, 180, 351]) {
      p.b.phase = phase
      const extra = evidence(p, fs, beats)
      expect(extra.predictedBeatHz).toBeCloseTo(rate, 9)
      expect(extra.spacing).toBeCloseTo(spacing, 4)
      if (spacing) expect(extra.peakCount).toBeGreaterThanOrEqual(2)
      if (phase) continue
      const r = { ...new Scope(p, fs).frame(), extra, revision: 1, epoch: 1 }
      expect(check(beats, p, r, [])).toBe(hz === 438 || hz === 442)
      if (rate === 2) {
        // A correct setting with no measured evidence cannot pass.
        expect(check(beats, p, { ...r, extra: { ...extra, spacing: 0 } }, [])).toBe(false)
      }
      const text = observation(beats, r)
      if (!rate) expect(text).toBe('No beats. Both generators have the same frequency.')
      else if (!spacing) expect(text).toMatch(/Predicted spacing: 10 s · 0\.1 Hz\nNo measurement.*3 s/)
      else expect(text).toContain(`Peak spacing: ${Number(spacing.toFixed(3))} s (measured)`)
    }
  })

  it('keeps a 100 s prediction separate and measures a 2 s gap only when both peaks fit', () => {
    const p = preset(beats)
    p.b.hz = 440.01
    const r = { ...new Scope(p, fs).frame(), extra: evidence(p, fs, beats), revision: 1, epoch: 1 }
    expect(observation(beats, r)).toContain('Predicted spacing: 100 s · 0.01 Hz')
    expect(r.extra.spacing).toBe(0)
    p.b.hz = 440.5
    expect(evidence(p, fs, beats)).toMatchObject({ predictedBeatHz: 0.5, spacing: 0, peakCount: 1 })
    p.b.phase = 270
    const shifted = evidence(p, fs, beats)
    expect(shifted.peakCount).toBe(2)
    expect(shifted.spacing).toBeCloseTo(2, 4)
  })

  it('accepts two interior peaks, excludes cut-off edges and rejects one peak or a steady tone', () => {
    const p = preset(beats)
    p.b.hz = 441
    for (const rate of [44100, fs, 96000]) {
      const { a, result } = simulate(p, 3 * rate, rate)
      const { peaks } = measureBeats(result, rate)
      expect(peaks).toHaveLength(2)
      expect(peaks[0]).toBeCloseTo(1, 4)
      expect(peaks[1]).toBeCloseTo(2, 4)
      expect(measureBeats(result.subarray(0, 2 * rate), rate).spacing).toBe(0)
      expect(measureBeats(a, rate).spacing).toBe(0)
    }
    p.b.hz = 441.5
    const { peaks } = measureBeats(simulate(p, 3 * fs).result, fs)
    expect(peaks).toHaveLength(4)
    for (const [i, t] of peaks.entries()) expect(t).toBeCloseTo((2 * (i + 1)) / 3, 4)
  })

  it('rejects carrier ripple, missing generators and an unrelated mixer output', () => {
    const p = preset(beats)
    p.a.hz = 5
    p.b.hz = 15
    expect(evidence(p, fs, beats)).toMatchObject({ spacing: 0, predictedBeatHz: 10, beatLimit: 'carrier' })
    const q = preset(beats)
    q.b.hz = 490
    expect(evidence(q, fs, beats)).toMatchObject({ spacing: 0, predictedBeatHz: 50, beatLimit: 'rate' })
    q.b.hz = 442
    expect(evidence({ ...q, mix: 'A×B' }, fs, beats).spacing).toBe(0)
    q.a.enabled = false
    expect(evidence(q, fs, beats).predictedBeatHz).toBeUndefined()
  })
})

it('groups sample counts and preserves fractional trigger positions', () => {
  expect([999, 1000, 144000, 144002, 144001.125].map(sampleNumber)).toEqual([
    '999',
    '1,000',
    '144,000',
    '144,002',
    '144,001.125',
  ])
})
