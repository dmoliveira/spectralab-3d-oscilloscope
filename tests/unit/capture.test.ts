import { expect, it } from 'vitest'
import { Scope } from '../../src/dsp/scope'
import { type Capture, csv, metadata, pinCapture, wav } from '../../src/io'
import { initial } from '../../src/state'

it('pins both the 1 Hz triggered screen and the trailing analysis record before ring overwrite', () => {
  const p = initial()
  p.a.hz = 1
  p.time = 1
  p.level = 0.11
  const scope = new Scope(p, 48000)
  const r = scope.frame()
  const capture = pinCapture(scope.capture(), { ...r, epoch: 7, revision: 9 }, p)
  expect(capture.start + capture.count).toBe(r.index)
  expect(capture.count).toBe(480000)
  expect(capture.trace.start).toBe(r.start)
  expect(capture.trace.count).toBe(480002)
  expect(r.offset).toBeGreaterThan(0)
  expect(r.offset).toBeLessThan(1)
  expect(capture.trace.offset).toBe(r.offset)
  const expected = r.data.result.slice()
  const tail = capture.data.result.slice()
  scope.advance(2 * scope.ring.capacity + 103)
  expect(capture.trace.data.result.every((v, i) => v === expected[i])).toBe(true)
  expect(capture.data.result.every((v, i) => v === tail[i])).toBe(true)
  p.gain = 2
  p.time = 0.0001
  expect(metadata(capture, p)).toMatchObject({
    preset: { gain: 0.25, time: 1 },
    epoch: 7,
    revision: 9,
    visibleTrace: {
      file: 'trace.csv',
      firstSample: r.start,
      count: expected.length,
      offset: r.offset,
      locked: true,
      trigger: r.trigger,
    },
    displayRange: [r.start + r.offset, r.start + r.offset + 480000],
    measurementRange: [r.index - 480000, r.index],
    fftRange: [r.index - 8192, r.index],
  })
})

function checkCsv(record: Capture, { start, fs, data }: Pick<Capture, 'start' | 'fs' | 'data'>) {
  const [header, ...lines] = csv(record).split('\n')
  expect(header).toBe('sample_index,time_s,a,b,result')
  expect(lines).toHaveLength(data.result.length)
  return lines.map((line, i) => {
    const row = line.split(',').map(Number)
    expect(row).toEqual([start + i, (start + i) / fs, data.a[i], data.b[i], data.result[i]])
    return row
  })
}

it('reconstructs the fractional trigger and both raw records from CSV and unscaled WAV', () => {
  const p = initial()
  p.a.hz = 5530.62
  p.a.peak = 0.9
  p.b.enabled = true
  p.mix = 'A+B'
  p.level = 0.11
  const fs = 44100
  const scope = new Scope(p, fs)
  const r = scope.frame()
  scope.advance(411)
  const tail = scope.capture()
  const c = pinCapture(tail, { ...r, epoch: 1, revision: 1 }, p)
  const rows = checkCsv(c.trace, r)
  checkCsv(c, tail)
  const meta = metadata(c, p)
  const trigger = meta.visibleTrace?.trigger
  if (!trigger) throw Error('Missing trigger')
  const t = trigger.sample - rows[0][0]
  const i = Math.floor(t)
  expect(t - i).toBeGreaterThan(0)
  expect(rows[i][2] + (t - i) * (rows[i + 1][2] - rows[i][2])).toBeCloseTo(p.level, 7)
  expect(meta).toMatchObject({
    sampleRate: fs,
    firstSample: scope.e.index - 8192,
    count: 8192,
    channels: ['a', 'b', 'result'],
    measurementRange: [scope.e.index - fs / 10, scope.e.index],
    fftRange: [scope.e.index - 8192, scope.e.index],
  })

  const raw = tail.data.result
  expect(raw.some((v) => v > 1)).toBe(true)
  expect(raw.some((v) => v < -1)).toBe(true)
  const audio = Buffer.from(wav(c))
  expect(audio.readUInt16LE(20)).toBe(3) // IEEE float
  expect(audio.readUInt16LE(22)).toBe(1) // mono
  expect(audio.readUInt32LE(24)).toBe(fs)
  expect(audio.readUInt16LE(34)).toBe(32)
  expect(audio.readUInt32LE(44)).toBe(raw.length)
  expect(audio.readUInt32LE(52)).toBe(raw.byteLength)
  expect(audio.length).toBe(56 + raw.byteLength)
  expect(raw.findIndex((v, j) => audio.readFloatLE(56 + 4 * j) !== v)).toBe(-1)
  // Pre-upgrade notebook entries remain exportable without inventing a trace.
  expect(metadata(tail, p)).not.toHaveProperty('visibleTrace')
})
