import { describe, expect, it } from 'vitest'
import { initial, readPreset, type Patch } from '../../src/state'
import { db, measure, spectrum } from '../../src/dsp/analysis'
import { simulate } from '../../src/dsp/engine'
import { Scope } from '../../src/dsp/scope'
import { cancellationFeedback, check, evidence, halfCycleFeedback, preset } from '../../src/lessons'
import { cursorReadings, periodMarks, snapped } from '../../src/cursors'
import {
  advisories,
  autoSet,
  binPosition,
  estimate,
  frequencyAt,
  hiddenPeak,
  spectrumBand,
  spectrumWarning,
  zoomBand,
} from '../../src/ranges'
import { quantity } from '../../src/entry'
import { compatibleSum, matchesSum, phasors } from '../../src/axes'
import ref from './reference.json'

const { fs, inputs: v, tolerance: tol } = ref
function sine(hz: number) {
  const p = initial()
  p.a.hz = hz
  p.a.peak = v.peak
  return p
}
function frame(p: Patch, id = -1) {
  const rate = p.sampler || fs
  return { ...new Scope(p, rate).frame(), extra: evidence(p, rate, id), revision: 1, epoch: 1 }
}
function near(actual: number, expected: number, tolerance = tol.sample) {
  expect(Math.abs(actual - expected), `${actual} vs ${expected}`).toBeLessThan(tolerance)
}
function stats(r: ReturnType<typeof measure>, expected: typeof ref.sine) {
  for (const k of ['mean', 'rms', 'ac', 'peak', 'pp'] as const) near(r[k], expected[k])
}
const unlocked = { time: false, vertical: false, length: false }
describe('independent NumPy/SciPy review fixtures', () => {
  it('preserves samples, interval, spacing, hop and the off-bin Hann reading separately from the estimate', () => {
    const p = sine(v.offBinHz)
    const samples = simulate(p, fs).result
    for (const [i, n] of ref.cycle.entries()) near(samples[i], n)
    const scope = new Scope(p, fs)
    const r = scope.frame(),
      f = r.fft
    stats(r.stats, ref.sine)
    expect([f.n, f.df, scope.hop, p.window, f.n / fs]).toEqual([
      ref.samples,
      ref.spacing,
      ref.hop,
      ref.window,
      ref.seconds,
    ])
    expect(f.peak).toBe(ref.offBin.index)
    expect(f.peak * f.df).toBe(ref.offBin.hz)
    near(f.bins[f.peak], ref.offBin.amplitude, tol.amplitude)
    near(db(f.bins[f.peak]), ref.offBin.db, tol.db)
    // A three-bin fit approximates a lobe, not an exact frequency counter.
    near(estimate(p, r) ?? NaN, v.offBinHz, 0.03 * f.df)
    scope.advance(1)
    expect(scope.frame().index - r.index).toBe(ref.sampleStep)
    const reading = frame(p)
    const cursors = cursorReadings([0, ref.interval], reading)
    expect(cursors.reciprocal).toBe(1000)
    near(cursors.dy, 0)
    const marks = periodMarks(reading, 10 * p.time)
    if (!marks) throw Error('No period detected')
    near(marks[1] - marks[0], ref.interval)
    near(snapped(marks[0] + 0.00002, 10 * p.time, reading, 'Zero crossing'), marks[0])
    expect(cursorReadings([0, 0], reading).reciprocal).toBeUndefined()
  })
  it('keeps a coherent generator distinct from the sampled alias', () => {
    const p = sine(v.coherentHz)
    const { fft } = frame(p)
    expect(fft.peak * fft.df).toBe(v.coherentHz)
    near(fft.bins[fft.peak], ref.coherent)
    p.sampler = v.aliasRate
    const r = frame(p)
    expect(r.fft.peak * r.fft.df).toBe(ref.alias)
    near(r.stats.hz ?? NaN, ref.alias)
    near(db(r.fft.bins[r.fft.peak]), 0, tol.db)
    const fitted = autoSet(p, r, unlocked)
    expect(fitted.a.hz).toBe(v.coherentHz)
    expect(fitted.time * 10 * ref.alias).toBe(5)
    expect(spectrumBand(fitted, r).hi).toBe(500)
    expect(advisories(fitted, r).join()).toMatch(/Nyquist/)
  })
  it('compares cancellation, trigger waiting, product DC, doubled tone, filter gain and XY radius', () => {
    const p = sine(v.coherentHz)
    p.b = { ...p.a }
    p.mix = 'A−B'
    p.mode = 'Normal'
    p.trigger = 'result'
    const cancelled = frame(p)
    stats(cancelled.stats, ref.cancellation)
    expect(cancelled.locked).toBe(false)
    expect(hiddenPeak(p, cancelled)).toBeUndefined()
    expect(estimate(p, cancelled)).toBeUndefined()
    const fitted = autoSet(p, cancelled, unlocked)
    expect(frame(fitted).locked).toBe(true)
    expect(fitted.mix).toBe('A−B')
    p.mix = 'A×B'
    const product = frame(p)
    stats(product.stats, ref.product)
    near(product.fft.bins[0], ref.dc)
    near(product.fft.bins[256], ref.doubled)
    expect(hiddenPeak(p, product)).toBe(1500)
    expect(hiddenPeak({ ...p, lower: 1000, span: 2000 }, product)).toBe(0)
    expect(spectrumBand({ ...p, bandMode: 'Auto' }, product).hi).toBeGreaterThan(1500)
    p.filter = 'High-pass'
    p.cut = v.cutoff
    p.q = v.q
    const filtered = simulate(p, fs).result.subarray(v.settlingSamples)
    stats(measure(filtered, fs), ref.highpass)
    const fft = spectrum(filtered.subarray(0, ref.samples), fs, p.window)
    near(db(fft.bins[256]), ref.highpassDb, tol.db)
    p.b.phase = v.quadrature
    const { a, b } = frame(p).data
    for (let i = 0; i < a.length; i++) near(Math.hypot(a[i], b[i]), ref.radius)
    expect(matchesSum(p)).toBe(false)
    near(phasors(p, 0).magnitude, Math.SQRT2)
    expect(matchesSum(compatibleSum(p))).toBe(true)
    expect(p.filter).toBe('High-pass')
  })
  it('identifies the dominant odd harmonics of a square wave', () => {
    const p = sine(v.squareHz)
    p.a.shape = 'Square'
    p.a.peak = v.squarePeak
    const r = frame(p)
    expect(r.fft.peaks.slice(0, 4).sort((a, b) => a - b)).toEqual(ref.squarePeaks)
    expect(spectrumBand({ ...p, bandMode: 'Auto' }, r).hi).toBeGreaterThan(875)
  })
  it('distinguishes Lab 05 success from numerical silence and rejects muted sources', () => {
    const p = preset(4)
    expect([p.a.hz, p.a.peak]).toEqual([v.labHz, v.labPeak])
    for (const [i, phase] of v.phases.entries()) {
      p.b.phase = phase
      const r = frame(p, 4)
      near(r.stats.rms, ref.residuals[i])
      expect(check(4, p, r, [])).toBe(phase !== 178)
      if (phase === 179) expect(cancellationFeedback(r.stats.rms)).toContain('0.00494 RMS remaining')
      if (phase === 180) expect(cancellationFeedback(r.stats.rms)).toContain('Complete cancellation')
    }
    for (const key of ['a', 'b'] as const) {
      const muted = { ...p, [key]: { ...p[key], enabled: false } }
      expect(check(4, muted, frame(muted, 4), [])).toBe(false)
    }
  })
})

describe('measurement controls', () => {
  it('distinguishes opposite zero crossings from one full rising cycle, including screen edges', () => {
    const p = preset(0)
    for (const phase of [0, 0.01]) {
      p.a.phase = phase
      const r = frame(p, 0)
      for (const marks of [
        [0, 0.25],
        [0.5, 0.25],
        [1.75, 2],
      ]) {
        expect(halfCycleFeedback(p, r, marks)).toContain('4 Hz instead of 2 Hz')
        expect(cursorReadings(marks, r).reciprocal).toBe(4)
        expect(check(0, p, r, marks)).toBe(false)
      }
      for (const marks of [
        [0, 0],
        [0.125, 0.375],
        [0, 0.75],
        [0.25, 0.75],
        [2, 2.25],
      ]) {
        expect(halfCycleFeedback(p, r, marks)).toBeUndefined()
        expect(check(0, p, r, marks)).toBe(false)
      }
      for (const marks of [
        [0, 0.5],
        [1.5, 2],
      ]) {
        expect(halfCycleFeedback(p, r, marks)).toBeUndefined()
        expect(check(0, p, r, marks)).toBe(true)
      }
    }
    p.a.hz = 4
    expect(halfCycleFeedback(p, frame(p), [0, 0.125])).toContain('8 Hz instead of 4 Hz')
    p.a.peak = 0
    expect(halfCycleFeedback(p, frame(p), [0, 0.125])).toBeUndefined()
  })

  it('uses the transform length, not the view span, to explain tones below one bin', () => {
    const p = sine(0.1)
    const r = frame(p)
    expect(r.fft.peak).toBe(1)
    expect(estimate(p, r)).toBeUndefined()
    expect(spectrumWarning(p, r)).toContain('0.1 Hz is below the 5.859375 Hz bin spacing')
    p.a.hz = r.fft.df
    expect(spectrumWarning(p, frame(p))).toBeUndefined()
    p.a.hz = 4
    p.time = 0.3
    expect(spectrumWarning(p, frame(p))).toContain('less than one cycle')
    p.size = 16384
    expect(spectrumWarning(p, frame(p))).toBeUndefined()
    p.a.hz = 0.1
    p.a.shape = 'White noise'
    expect(spectrumWarning(p, frame(p))).toBeUndefined()
  })

  it('respects locks and repairs an off-screen tone without editing the source', () => {
    const p = sine(1132.18)
    p.a.peak = 0.72
    p.bandMode = 'Locked'
    const r = frame(p)
    expect(hiddenPeak(p, r)).toBe(193 * ref.spacing)
    const frozen = autoSet(p, r, { time: true, vertical: true, length: true })
    expect([frozen.span, frozen.time, frozen.gain, frozen.size]).toEqual([1000, p.time, p.gain, p.size])
    const fit = autoSet({ ...p, bandMode: 'Manual' }, r, unlocked)
    expect(fit.a).toEqual(p.a)
    expect(hiddenPeak(fit, r)).toBeUndefined()
    expect(fit.span).toBe(2000)
    const zoomed = { ...fit, ...zoomBand(fit, r, 0.5), log: true }
    const band = spectrumBand(zoomed, r)
    near(frequencyAt(band, binPosition(band, p.a.hz)), p.a.hz)
    const old = JSON.parse(JSON.stringify(p))
    delete old.lower
    delete old.bandMode
    expect(readPreset(JSON.stringify(old))).toEqual({ ...p, bandMode: 'Manual' })
  })
  it('fits DC, silence, noise and close tones without inventing an estimate', () => {
    const p = initial()
    p.a.peak = 0
    for (const offset of [0, 1.25]) {
      p.a.offset = offset
      const r = frame(p)
      expect(autoSet(p, r, unlocked).pan).toBe(offset)
      expect(estimate(p, r)).toBeUndefined()
      expect(hiddenPeak(p, r)).toBeUndefined()
    }
    const noise = initial()
    noise.a.shape = 'White noise'
    noise.bandMode = 'Auto'
    expect(spectrumBand(noise, frame(noise)).hi).toBe(fs / 2)
    const two = preset(5)
    const r = frame(two)
    expect(autoSet(two, r, unlocked).size).toBeGreaterThan(two.size)
    expect(estimate(two, r)).toBeUndefined()
    expect(advisories(two, r).join()).toMatch(/two bins/)
  })
  it('recognises compatible engineering units and rejects unsafe or mismatched values', () => {
    expect(['1k', '2.5k', '440Hz'].map((s) => quantity(s, 'Hz'))).toEqual([1000, 2500, 440])
    expect(['100us', '0.5ms'].map((s) => quantity(s, 's'))).toEqual([0.0001, 0.0005])
    expect(['π/2', '45deg'].map((s) => quantity(s, '°'))).toEqual([90, 45])
    expect(quantity('1/sqrt(2)', '')).toBe(Math.SQRT1_2)
    for (const invalid of ['10Hz', '1ms', 'π/0', '++2', 'alert(1)'])
      expect(Number.isFinite(quantity(invalid, '°'))).toBe(false)
  })
})
