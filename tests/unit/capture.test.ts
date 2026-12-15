import { expect, it } from 'vitest'
import { Scope } from '../../src/dsp/scope'
import { csv, metadata, pinCapture } from '../../src/io'
import { initial } from '../../src/state'

it('pins both the 1 Hz triggered screen and the trailing analysis record before ring overwrite', () => {
  const p = initial()
  p.a.hz = 1
  p.time = 1
  const scope = new Scope(p, 48000)
  const r = scope.frame()
  const capture = pinCapture(scope.capture(), { ...r, epoch: 7, revision: 9 }, p)
  expect(capture.start + capture.count).toBe(r.index)
  expect(capture.count).toBe(480000)
  expect(capture.trace.start).toBe(r.start)
  expect(capture.trace.offset).toBe(r.offset)
  const expected = r.data.result.slice()
  const tail = capture.data.result.slice()
  scope.advance(2 * scope.ring.capacity + 103)
  expect(capture.trace.data.result.every((v, i) => v === expected[i])).toBe(true)
  expect(capture.data.result.every((v, i) => v === tail[i])).toBe(true)
  p.gain = 2
  expect(metadata(capture, p)).toMatchObject({
    preset: { gain: 0.25 },
    epoch: 7,
    revision: 9,
    visibleTrace: { firstSample: r.start, count: expected.length, trigger: r.trigger },
    displayRange: [r.start + r.offset, r.start + r.offset + 480000],
    measurementRange: [r.index - 480000, r.index],
    fftRange: [r.index - 8192, r.index],
  })
})

it('reconstructs the fractional trigger and every sample of a displayed sweep from CSV', () => {
  const p = initial()
  p.a.hz = 5530.62
  p.level = 0.11
  const scope = new Scope(p, 48000)
  const r = scope.frame()
  scope.advance(411)
  const c = pinCapture(scope.capture(), { ...r, epoch: 1, revision: 1 }, p)
  const rows = csv(c.trace)
    .split('\n')
    .slice(1)
    .map((row) => row.split(',').map(Number))
  expect(rows).toHaveLength(r.data.result.length)
  for (const [i, row] of rows.entries()) {
    expect(row).toEqual([r.start + i, (r.start + i) / r.fs, r.data.a[i], r.data.b[i], r.data.result[i]])
  }
  const meta = metadata(c, p)
  const trigger = meta.visibleTrace?.trigger
  if (!trigger) throw Error('Missing trigger')
  const t = trigger.sample - rows[0][0]
  const i = Math.floor(t)
  expect(t - i).toBeGreaterThan(0)
  expect(rows[i][2] + (t - i) * (rows[i + 1][2] - rows[i][2])).toBeCloseTo(p.level, 7)
  expect(meta.measurementRange).toEqual([scope.e.index - 4800, scope.e.index])
  expect(meta.fftRange).toEqual([scope.e.index - 8192, scope.e.index])
  // Pre-upgrade notebook entries remain exportable without inventing a trace.
  expect(metadata(scope.capture(), p)).not.toHaveProperty('visibleTrace')
})
