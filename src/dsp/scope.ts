import type { Patch } from '../state'
import { measure, spectrum, Trigger } from './analysis'
import { engine, idealSampling, Ring, type Samples } from './engine'

export type Trace = {
  data: Samples
  start: number
  offset: number
  trigger: {
    sample: number
    source: Patch['trigger']
    edge: Patch['edge']
    level: number
    holdoff: number
  } | null
}

const block = 8192
function history(fs: number, hz: number) {
  return Math.ceil(fs * Math.min(10, Math.max(0.05, 2 / hz)))
}

// A changed signal starts a new deterministic capture. Pre-roll gives paused edits
// the same complete FFT and trigger history as a live acquisition.
export class Scope {
  ring: Ring
  e
  span: number
  measurementSize: number
  fftSize: number
  hop: number
  private pre: number
  private delay: number
  private history = 0
  private detector!: Trigger
  private record?: Trace
  lastFFT = -Infinity
  fft!: ReturnType<typeof spectrum>
  constructor(
    public p: Patch,
    public fs: number,
  ) {
    this.span = Math.max(1, Math.ceil(10 * p.time * fs))
    this.pre = Math.floor(this.span * 0.25)
    this.delay = this.span - this.pre + 1
    this.measurementSize = Math.max(this.span, Math.round(fs * 0.1))
    this.fftSize = p.sampler || p.size
    this.hop = this.fftSize / 2
    this.history = this.lookback()
    const n = Math.max(this.fftSize, this.span + this.margin + 8, this.measurementSize)
    // Allow switching sources and up to one second of holdoff without a new epoch.
    const reserve = history(fs, Math.min(p.a.enabled ? p.a.hz : Infinity, p.b.enabled ? p.b.hz : Infinity))
    this.ring = new Ring(Math.max(n, this.span + reserve + fs + 8) + block)
    this.e = engine(p, fs)
    this.ring.write(p, this.e, n)
    this.arm()
  }
  private lookback() {
    // An unrelated generator must not move the initial result window either.
    const { p } = this
    const a = p.a.enabled && (p.mix !== 'B' || p.trigger === 'a') ? p.a.hz : Infinity
    const b = p.b.enabled && (p.mix !== 'A' || p.trigger === 'b') ? p.b.hz : Infinity
    return history(this.fs, Math.min(a, b))
  }
  private get margin() {
    return Math.max(this.history, Math.ceil(this.fs * this.p.holdoff))
  }
  configure(p: Patch) {
    const old = this.p
    this.p = p
    if (p.window !== old.window) this.lastFFT = -Infinity
    if (
      p.mode !== old.mode ||
      p.trigger !== old.trigger ||
      p.edge !== old.edge ||
      p.level !== old.level ||
      p.holdoff !== old.holdoff
    )
      this.arm()
  }
  arm() {
    const { p, e, delay } = this
    this.history = this.lookback()
    const end = e.index - delay
    const start = p.mode === 'Single' ? e.index - 1 : Math.max(this.pre, end - this.margin)
    this.detector = new Trigger(start, p.level, p.edge === 'Falling', p.holdoff * this.fs)
    this.scan(end)
  }
  private scan(end: number) {
    const { detector, p } = this
    if (end <= detector.next + 1) return
    detector.scan(this.ring.read(p.trigger, end, end - detector.next, this.e.index), p.mode === 'Single')
  }
  get singleDone() {
    return this.p.mode === 'Single' && this.detector.last >= 0
  }
  get triggerSample() {
    const t = this.detector.last
    const oldest = this.e.index - this.delay - this.history - this.p.holdoff * this.fs
    return t >= 0 && t >= oldest ? t : undefined
  }
  advance(n: number) {
    const { p, e, delay, ring } = this
    const before = e.index
    while (n > 0 && !this.singleDone) {
      let count = Math.min(n, block)
      if (p.mode === 'Single') {
        // Only scan edges with enough post-trigger samples for a complete trace.
        // Looking one delay ahead lets us stop *inside* an audio or timer block.
        count = Math.min(count, delay)
        this.scan(e.index + count - delay)
        if (this.singleDone) count = this.detector.next + 1 + delay - e.index
      }
      ring.write(p, e, count)
      if (p.mode !== 'Single') this.scan(e.index - delay)
      n -= count
    }
    return e.index - before
  }
  capture() {
    const count = Math.max(this.fftSize, this.measurementSize)
    const end = this.e.index
    return {
      data: this.ring.capture(end, count),
      start: end - count,
      fs: this.fs,
      effectiveIdeal: idealSampling(this.p),
      count,
      measurementRange: [end - this.measurementSize, end],
      fftRange: [end - this.fftSize, end],
    }
  }
  private trace(): Trace {
    const { ring, e, p, span, triggerSample: sample } = this
    if (sample === undefined && p.mode !== 'Auto' && this.record) return this.record
    const left = sample === undefined ? e.index - span - 2 : sample - this.pre
    const start = Math.floor(left),
      offset = left - start
    const data = ring.capture(start + span + 2, span + 2, e.index)
    const trigger =
      sample === undefined
        ? null
        : {
            sample,
            source: p.trigger,
            edge: p.edge,
            level: p.level,
            holdoff: p.holdoff,
          }
    const trace = { data, start, offset, trigger }
    if (trigger) this.record = trace
    return trace
  }
  frame() {
    const { ring, e, p, fs } = this
    const trace = this.trace()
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
    return { ...trace, index: e.index, locked: this.triggerSample !== undefined, fs, fft: this.fft, stats }
  }
}
