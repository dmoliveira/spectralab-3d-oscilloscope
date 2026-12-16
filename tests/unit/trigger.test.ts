import { expect, it } from 'vitest'
import { Trigger } from '../../src/dsp/analysis'
import { Scope } from '../../src/dsp/scope'
import { cursorReadings, periodMarks } from '../../src/cursors'
import { initial } from '../../src/state'

const fs = 48000

it('reproduces the 244-sample trigger change with one acquired sample and the same 4 ms gap', () => {
  const p = initial()
  p.a.hz = 750
  p.a.peak = 1
  p.time = 0.002
  p.sampler = 1000
  const scope = new Scope(p, p.sampler)
  scope.advance(10900)
  const displayed = scope.frame()
  const marks = periodMarks(displayed, 0.02)
  if (!marks) throw Error('No period on screen')
  expect(displayed.trigger?.sample).toBe(11882)
  // Acquisition continues between the displayed frame and processing Pause.
  scope.advance(243)
  const stopped = scope.frame()
  expect(stopped.index).toBe(12143)
  expect(stopped.trigger?.sample).toBe(12126)
  for (const [i, trigger] of [12126, 12126, 12126, 12130, 12130, 12130].entries()) {
    expect(scope.advance(1)).toBe(1)
    const next = scope.frame()
    expect(next.index).toBe(12144 + i)
    expect(next.trigger?.sample).toBe(trigger)
    expect(next.data.result).toEqual(displayed.data.result)
    expect(cursorReadings(marks, next).dt).toBeCloseTo(0.004, 9)
  }
})

function setup() {
  const p = initial()
  p.a.hz = 100
  p.holdoff = 0.1
  return p
}

for (const edge of ['Rising', 'Falling'] as const) {
  it(`respects 100 ms holdoff across frames, irregular writes and ring wrap (${edge})`, () => {
    const p = setup()
    p.edge = edge
    const s = new Scope(p, fs)
    const accepted: number[] = []
    for (let i = 0; i < 90; i++) {
      const r = s.frame()
      expect(r.locked).toBe(true)
      const t = r.start + r.offset + 60
      const again = s.frame()
      expect(again.start + again.offset + 60).toBe(t)
      if (t !== accepted.at(-1)) {
        const cycles = t / 480 - (edge === 'Rising' ? 0 : 0.5)
        expect(cycles).toBeCloseTo(Math.round(cycles), 6)
        const last = accepted.at(-1)
        if (last !== undefined) expect(t - last).toBeCloseTo(4800, 5)
        accepted.push(t)
      }
      s.advance(i < 10 ? 480 : [1, 511, 479, 1013, 32][i % 5])
    }
    expect(accepted.length).toBeGreaterThan(6)
  })
}

it('carries hysteresis across a block seam without retriggering on chatter', () => {
  const t = new Trigger(100, 0, false, 0)
  t.scan(Float32Array.of(-1, -0.00002))
  t.scan(Float32Array.of(-0.00002, 0.00002, -0.00002, 0.00002))
  expect(t.last).toBeCloseTo(101.5, 6)
  expect(t.next).toBe(104)
})

it('keeps a locked Normal trace while waiting for a new level, including after overwrite', () => {
  const p = setup()
  p.mode = 'Normal'
  p.holdoff = 0
  const s = new Scope(p, fs)
  const first = s.frame()
  s.advance(480)
  const locked = s.frame()
  expect(locked.start - first.start).toBe(480)
  s.configure({ ...p, level: 2 })
  s.advance(3 * s.ring.capacity)
  const held = s.frame()
  expect(held.locked).toBe(false)
  expect(held.trigger).toEqual(locked.trigger)
  expect(held.start).toBe(locked.start)
  expect(held.data).toEqual(locked.data)
  s.configure({ ...p, edge: 'Falling' })
  const next = s.frame()
  expect(next.locked).toBe(true)
  expect(next.start).toBeGreaterThan(held.start)
  expect(next.data.a[59]).toBeGreaterThan(next.data.a[61])
})

it('arms Single after pre-roll and stops on the first new edge even in a long block', () => {
  const p = setup()
  p.mode = 'Single'
  const s = new Scope(p, fs)
  const armed = s.frame()
  expect(armed.locked).toBe(false)
  const first = Math.ceil(armed.index / 480) * 480
  s.advance(30000)
  const stopped = s.frame()
  expect(stopped.locked).toBe(true)
  expect(stopped.start + stopped.offset + 60).toBeCloseTo(first, 6)
  expect(stopped.index).toBeGreaterThanOrEqual(stopped.start + stopped.data.a.length)
  expect(stopped.index).toBeLessThanOrEqual(stopped.start + stopped.data.a.length + 1)
  s.advance(512)
  const c = s.capture()
  expect(c.start + c.count).toBe(stopped.index)
  for (let cycle = 1; cycle <= 3; cycle++) {
    s.arm()
    expect(s.frame().locked).toBe(false)
    for (let n = 0; n < 20; n++) s.advance(77)
    const next = s.frame()
    expect(next.locked).toBe(true)
    expect(next.trigger?.sample).toBeCloseTo(first + cycle * 480, 6)
  }
})
