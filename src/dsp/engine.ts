import type { Patch, Source } from '../state'

export const tau = 2 * Math.PI
export const wrap = (x: number) => x - Math.floor(x)
export type Samples = { a: Float32Array; b: Float32Array; result: Float32Array }
export const buffers = (n: number): Samples => ({
  a: new Float32Array(n),
  b: new Float32Array(n),
  result: new Float32Array(n),
})
export function clock(seed: number) {
  return { turns: 0, seed, sweep: 0 }
}
type Clock = ReturnType<typeof clock>

function blep(u: number, dt: number) {
  if (u < dt) return -((u / dt - 1) ** 2)
  if (u > 1 - dt) return ((u - 1) / dt + 1) ** 2
  return 0
}
export function terms(s: Source, fs: number) {
  return Math.min(s.terms, Math.max(0, Math.ceil((fs / (2 * s.hz) - 1) / 2)))
}
export function idealSampling(p: Pick<Patch, 'sampler' | 'ideal'>) {
  return p.sampler !== 0 || p.ideal
}
export function sample(s: Source, c: Clock, fs: number, ideal: boolean) {
  const u = wrap(c.turns + s.phase / 360)
  let dt = s.hz / fs
  let v = 0
  switch (s.shape) {
    case 'Sine':
      v = Math.sin(tau * u)
      break
    case 'Cosine':
      v = Math.cos(tau * u)
      break
    case 'Saw':
      v = 2 * u - 1 - (ideal ? 0 : blep(u, dt))
      break
    case 'Triangle': {
      v = 1 - 4 * Math.abs(u - 0.5)
      if (!ideal) {
        const corner = (d: number) => Math.max(0, 1 - d / dt) ** 3
        v += ((4 * dt) / 3) * (corner(Math.min(u, 1 - u)) - corner(Math.abs(u - 0.5)))
      }
      break
    }
    case 'Square':
    case 'Pulse': {
      const duty = s.shape === 'Square' ? 0.5 : s.duty / 100
      v = (u < duty ? 1 : -1) + (ideal ? 0 : blep(u, dt) - blep(wrap(u - duty), dt))
      break
    }
    case 'White noise':
      c.seed = (Math.imul(c.seed, 1664525) + 1013904223) >>> 0
      v = c.seed / 2147483648 - 1
      break
    case 'Chirp': {
      const duration = Math.round(s.seconds * fs)
      dt = (s.hz + ((s.endHz - s.hz) * (c.sweep + 0.5)) / duration) / fs
      c.sweep = (c.sweep + 1) % duration
      v = Math.sin(tau * u)
      break
    }
    case 'Fourier square': {
      const n = terms(s, fs)
      for (let m = 1; m < 2 * n; m += 2) v += Math.sin(tau * m * u) / m
      v *= 4 / Math.PI
      break
    }
  }
  c.turns = wrap(c.turns + dt)
  return s.enabled ? s.offset + s.peak * v : 0
}
export function biquad(p: Patch, fs: number) {
  const w = (tau * Math.min(fs * 0.499, p.cut)) / fs,
    cs = Math.cos(w),
    alpha = Math.sin(w) / (2 * p.q)
  let b0 = 1,
    b1 = -2 * cs,
    b2 = 1
  switch (p.filter) {
    case 'Low-pass':
      b0 = b2 = (1 - cs) / 2
      b1 = 1 - cs
      break
    case 'High-pass':
      b0 = b2 = (1 + cs) / 2
      b1 = -1 - cs
      break
    case 'Band-pass':
      b0 = alpha
      b1 = 0
      b2 = -alpha
      break
  }
  const a0 = 1 + alpha
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: (-2 * cs) / a0, a2: (1 - alpha) / a0, z1: 0, z2: 0 }
}
export function engine(p: Patch, fs: number) {
  return { a: clock(p.a.seed), b: clock(p.b.seed), filter: biquad(p, fs), index: 0, fs }
}
export type Engine = ReturnType<typeof engine>
export function renderBlock(p: Patch, e: Engine, buf: Samples, count: number, start = 0) {
  const f = e.filter
  const ideal = idealSampling(p)
  for (let i = start; i < start + count; i++) {
    const a = sample(p.a, e.a, e.fs, ideal),
      b = sample(p.b, e.b, e.fs, ideal)
    buf.a[i] = a
    buf.b[i] = b
    let y = p.mix === 'A' ? a : p.mix === 'B' ? b : p.mix === 'A+B' ? a + b : p.mix === 'A−B' ? a - b : a * b
    if (p.filter !== 'Bypass') {
      const v = f.b0 * y + f.z1
      f.z1 = f.b1 * y - f.a1 * v + f.z2
      f.z2 = f.b2 * y - f.a2 * v
      y = v
    }
    buf.result[i] = y
  }
  e.index += count
}
export function simulate(p: Patch, count: number, fs = 48000) {
  const data = buffers(count)
  renderBlock(p, engine(p, fs), data, count)
  return data
}
export function convolve(x: number[], h: number[]) {
  const y = new Float64Array(x.length + h.length - 1)
  for (let i = 0; i < x.length; i++) for (let j = 0; j < h.length; j++) y[i + j] += x[i] * h[j]
  return y
}

export class Ring {
  data: Samples
  constructor(public capacity: number) {
    this.data = buffers(capacity)
  }
  write(p: Patch, e: Engine, n: number) {
    while (n > 0) {
      const i = e.index % this.capacity,
        count = Math.min(n, this.capacity - i)
      renderBlock(p, e, this.data, count, i)
      n -= count
    }
  }
  read(channel: keyof Samples, end: number, n: number, next = end, copy = false) {
    if (n > this.capacity || end - n < Math.max(0, next - this.capacity) || end > next)
      throw RangeError('Outside retained interval')
    const i = (end - n) % this.capacity,
      src = this.data[channel]
    if (i + n <= this.capacity) return copy ? src.slice(i, i + n) : src.subarray(i, i + n)
    const out = new Float32Array(n)
    out.set(src.subarray(i))
    out.set(src.subarray(0, n - (this.capacity - i)), this.capacity - i)
    return out
  }
  capture(end: number, n: number, next = end): Samples {
    // Published traces and saved records can outlive many turns of the ring.
    return {
      a: this.read('a', end, n, next, true),
      b: this.read('b', end, n, next, true),
      result: this.read('result', end, n, next, true),
    }
  }
}
