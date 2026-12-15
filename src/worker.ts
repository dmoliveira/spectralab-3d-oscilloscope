import { Scope } from './dsp/scope'
import { buffers, renderBlock } from './dsp/engine'
import { evidence } from './lessons'
import type { Patch } from './state'

type Job =
  | { kind: 'set'; p: Patch; revision: number; id: number; reset: boolean }
  | { kind: 'audio'; port: MessagePort; fs: number }
  | { kind: 'silent' }
  | { kind: 'run'; running: boolean }
  | { kind: 'step' | 'capture' | 'ready' }
let scope: Scope, extra: ReturnType<typeof evidence>, port: MessagePort | undefined
let rate = 48000,
  revision = 0,
  epoch = 0,
  lesson = -1
let running = true,
  waiting = false,
  last = performance.now(),
  sent = 0
const bridge = buffers(512)
let crossfade = false
function publish(force = false) {
  if (!scope || (!force && waiting)) return
  if (!running) scope.lastFFT = -Infinity
  const frame = scope.frame()
  if (!frame.locked && scope.p.mode !== 'Auto' && !force) return
  const single = frame.locked && scope.p.mode === 'Single'
  if (single) running = false
  postMessage({ kind: 'frame', frame: { ...frame, revision, extra, epoch }, single })
  waiting = true
  sent = performance.now()
}
function configure(p: Patch, reset = false) {
  const fs = p.sampler || rate
  const same = scope && scope.fs === fs && !reset
  if (
    same &&
    JSON.stringify([
      scope.p.a,
      scope.p.b,
      scope.p.mix,
      scope.p.ideal,
      scope.p.filter,
      scope.p.cut,
      scope.p.q,
      scope.p.time,
      scope.p.size,
      scope.p.holdoff,
    ]) === JSON.stringify([p.a, p.b, p.mix, p.ideal, p.filter, p.cut, p.q, p.time, p.size, p.holdoff])
  ) {
    if (scope.p.window !== p.window) scope.lastFFT = -Infinity
    scope.p = p
  } else {
    // Smooth over one monitor buffer when replacing a live deterministic
    // capture. The transition never enters the ring or the lesson scores.
    if (port && running && same && !crossfade) {
      renderBlock(scope.p, scope.e, bridge, 512)
      crossfade = true
    }
    scope = new Scope(p, fs)
    epoch++
  }
  extra = evidence(p, fs, lesson)
  last = performance.now()
  publish(true)
}
function feed(chunk: Float32Array) {
  if (!port) return
  if (scope && running && !scope.p.sampler) {
    scope.advance(chunk.length)
    chunk.set(scope.ring.read('result', scope.e.index, chunk.length))
    if (crossfade) {
      for (let i = 0; i < chunk.length; i++) {
        const t = i / (chunk.length - 1)
        chunk[i] = bridge.result[i] * (1 - t) + chunk[i] * t
      }
    }
  } else chunk.fill(0)
  crossfade = false
  port.postMessage(chunk, [chunk.buffer])
}
self.onmessage = ({ data: j }: MessageEvent<Job>) => {
  switch (j.kind) {
    case 'set':
      revision = j.revision
      lesson = j.id
      configure(j.p, j.reset)
      break
    case 'ready':
      waiting = false
      break
    case 'capture':
      postMessage({ kind: 'capture', capture: scope.capture(), revision, epoch })
      break
    case 'step':
      running = false
      scope.advance(1)
      publish(true)
      break
    case 'run':
      running = j.running
      last = performance.now()
      if (!running) publish(true)
      break
    case 'audio':
      port = j.port
      rate = j.fs
      if (scope) configure(scope.p)
      port.onmessage = (e) => feed(e.data)
      for (let i = 0; i < 4; i++) feed(new Float32Array(512))
      break
    case 'silent':
      port?.close()
      port = undefined
      rate = 48000
      if (scope) configure(scope.p)
      break
  }
}
setInterval(() => {
  if (!scope || !running) return
  const now = performance.now()
  if (!port || scope.p.sampler) {
    const count = Math.floor(((now - last) * scope.fs) / 1000)
    scope.advance(Math.min(count, Math.floor(scope.fs * 0.15)))
    last += (count * 1000) / scope.fs
  }
  if (now - sent > (scope.p.sampler ? 180 : scope.span > 40000 ? 90 : 32)) publish()
}, 16)
