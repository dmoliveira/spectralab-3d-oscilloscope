import { expect, it, vi } from 'vitest'
import { initial } from '../../src/state'
import { simulate } from '../../src/dsp/engine'
import type { Reading } from '../../src/lessons'

it('stops Single inside an audio buffer and publishes the identical cutoff to Inspect and Capture', async () => {
  vi.useFakeTimers()
  const worker = { onmessage: (_event: { data: object }) => {} }
  const send = (data: object) => worker.onmessage({ data })
  const posted = vi.fn()
  vi.stubGlobal('self', worker)
  vi.stubGlobal('postMessage', posted)
  try {
    await import('../../src/worker')
    const p = initial()
    p.a.hz = 100
    p.mode = 'Single'
    send({ kind: 'set', p, id: -1, revision: 12, reset: true, running: true })
    const armed: Reading = posted.mock.calls[0][0].frame
    expect(armed.trigger).toBeNull()
    const audio: Float32Array[] = []
    const port = { postMessage: (chunk: Float32Array) => audio.push(chunk) }
    send({ kind: 'audio', fs: 48000, port })
    const completed = posted.mock.calls.filter(([job]) => job.single)
    expect(completed).toHaveLength(1)
    const stopped: Reading = completed[0][0].frame
    expect(stopped.trigger?.sample).toBeCloseTo(Math.ceil(armed.index / 480) * 480, 6)
    const expected = simulate(p, stopped.index).result
    expect(audio.length).toBe(4)
    const monitor = audio.flatMap((chunk) => [...chunk])
    const count = stopped.index - armed.index
    expect(count).toBeGreaterThan(512)
    expect(count).toBeLessThan(1024)
    expect(monitor.slice(0, count)).toEqual([...expected.subarray(armed.index)])
    expect(monitor.slice(count).every((v) => v === 0)).toBe(true)
    vi.advanceTimersByTime(500)
    send({ kind: 'capture' })
    const { capture } = posted.mock.calls[posted.mock.calls.length - 1][0]
    expect(capture.start + capture.count).toBe(stopped.index)
    expect(capture.data.result).toEqual(expected.subarray(capture.start))
  } finally {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})
