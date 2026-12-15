import type { Patch } from '../state'
import { crossing, measure, spectrum } from './analysis'
import { engine, Ring } from './engine'

// A changed signal starts a new deterministic capture. Pre-roll gives paused edits
// the same complete FFT and trigger history as a live acquisition.
export class Scope {
  ring: Ring
  e
  span: number
  measurementSize: number
  fftSize: number
  hop: number
  margin: number
  lastFFT = -Infinity
  fft!: ReturnType<typeof spectrum>
  constructor(
    public p: Patch,
    public fs: number,
  ) {
    this.span = Math.max(1, Math.ceil(10 * p.time * fs))
    this.measurementSize = Math.max(this.span, Math.round(fs * 0.1))
    this.fftSize = p.sampler || p.size
    this.hop = this.fftSize / 2
    // An unrelated generator must not move the initial result window either.
    const a = p.a.enabled && (p.mix !== 'B' || p.trigger === 'a') ? p.a.hz : Infinity
    const b = p.b.enabled && (p.mix !== 'A' || p.trigger === 'b') ? p.b.hz : Infinity
    this.margin = Math.ceil(fs * Math.min(10, Math.max(0.05, 2 / Math.min(a, b), p.holdoff)))
    const n = Math.max(this.fftSize, this.span + this.margin + 8, this.measurementSize)
    this.ring = new Ring(n + 8192)
    this.e = engine(p, fs)
    this.advance(n)
  }
  advance(n: number) {
    this.ring.write(this.p, this.e, n)
  }
  capture() {
    const count = Math.max(this.fftSize, this.measurementSize)
    return { data: this.ring.capture(this.e.index, count), start: this.e.index - count, fs: this.fs, count }
  }
  frame() {
    const { ring, e, p, span, fs, margin } = this
    const pre = Math.floor(span * 0.25)
    const searchEnd = e.index - (span - pre) - 2
    const trigger = crossing(
      ring.read(p.trigger, searchEnd, margin, e.index),
      p.level,
      p.edge === 'Falling',
      p.holdoff * fs,
    )
    const locked = trigger >= 0
    const left = locked ? searchEnd - margin + trigger - pre : e.index - span - 2
    const start = Math.floor(left),
      offset = left - start
    const data = ring.capture(start + span + 2, span + 2, e.index)
    const stats = measure(ring.read('result', e.index, this.measurementSize), fs)
    if (e.index - this.lastFFT >= this.hop) {
      this.fft = spectrum(
        ring.read('result', e.index, this.fftSize),
        fs,
        p.sampler ? 'Rectangular' : p.window,
        !!p.sampler,
      )
      this.lastFFT = e.index
    }
    return { data, start, index: e.index, locked, offset, fs, fft: this.fft, stats }
  }
}
