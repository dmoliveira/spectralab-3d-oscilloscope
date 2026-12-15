// Body resonance (Hz), decay (ms), contact cutoff (Hz), body mix.
const parts = {
  stop: [192, 7.5, 1450, 0.36],
  latch: [376, 4.6, 3200, 0.29],
  key: [718, 2.8, 4300, 0.24],
  spring: [1320, 1.9, 5900, 0.19],
  slide: [630, 12, 3400, 0],
}
type Impact = [ms: number, part: keyof typeof parts, strength: number]

// Bake the rebounds and relay delay into the waveform, so a whole action
// costs one voice and can be silenced without leaving any timers behind.
function render(context: AudioContext) {
  const fs = 48000
  function clip(peak: number, ...hits: Impact[]) {
    const ms = Math.max(...hits.map(([at, part]) => at + 7 * parts[part][1]))
    const buffer = context.createBuffer(1, Math.ceil((ms * fs) / 1000), fs)
    const samples = buffer.getChannelData(0)
    for (const [at, part, strength] of hits) {
      const [hz, decay, cutoff, mix] = parts[part]
      const start = Math.round((at * fs) / 1000)
      const step = (2 * Math.PI * hz) / fs
      const fast = 1 - Math.exp((-2 * Math.PI * cutoff) / fs)
      const slow = 1 - Math.exp(-step)
      let edge = 0,
        base = 0
      for (let i = 0; i < (7 * decay * fs) / 1000 && start + i < samples.length; i++) {
        // Band-limited contact noise dies away faster than the two inharmonic modes.
        edge += fast * (2 * Math.random() - 1 - edge)
        base += slow * (edge - base)
        const d = Math.exp((-1000 * i) / (fs * decay))
        const body = Math.sin(step * i) + 0.52 * d * Math.sin(2.67 * step * i)
        samples[start + i] += strength * Math.min(1, i / 6) * d * (mix * body + d * (edge - base))
      }
    }
    let max = 0,
      dc = 0
    for (let i = 0; i < samples.length; i++) {
      dc += 0.008 * (samples[i] - dc)
      samples[i] -= dc
      max = Math.max(max, Math.abs(samples[i]))
    }
    for (let i = 0; i < samples.length; i++) samples[i] *= peak / max
    return buffer
  }

  return {
    on: clip(
      0.18,
      [0, 'key', 0.36],
      [9, 'latch', 1],
      [11, 'stop', 1.18],
      [16, 'spring', 0.19],
      [85, 'spring', 0.48],
      [88, 'latch', 0.36],
    ),
    off: clip(
      0.16,
      [0, 'latch', 0.85],
      [4, 'spring', 0.34],
      [16, 'stop', 1],
      [20, 'key', 0.29],
      [52, 'spring', 0.29],
      [54, 'latch', 0.23],
    ),
    button: clip(0.1, [0, 'key', 1], [5, 'latch', 0.52], [29, 'key', 0.32]),
    tick: clip(0.061, [0, 'spring', 0.77], [2.4, 'key', 0.56]),
    capture: clip(
      0.15,
      [0, 'spring', 0.73],
      [4, 'slide', 0.63],
      [12, 'key', 0.91],
      [61, 'slide', 0.72],
      [70, 'latch', 1],
      [73, 'stop', 0.74],
      [80, 'spring', 0.32],
    ),
  }
}
type Clips = ReturnType<typeof render>

export class Foley {
  private context?: AudioContext
  private output?: GainNode
  private clips?: Clips
  private volume = 0.4
  private voices = new Set<AudioBufferSourceNode>()
  private nextTick = 0

  get enabled() {
    return !!this.clips && this.context?.state === 'running'
  }
  private visibility = () => {
    if (document.hidden) this.disable()
  }
  async enable() {
    if (this.enabled) return
    if (typeof AudioContext === 'undefined' || document.hidden || navigator.userActivation?.isActive === false)
      throw Error('Mechanical audio unavailable')
    this.context ??= new AudioContext()
    const context = this.context
    document.addEventListener('visibilitychange', this.visibility)
    try {
      await context.resume()
      if (this.context !== context || document.hidden || context.state !== 'running')
        throw Error('Mechanical audio interrupted')
      if (this.clips) return
      this.clips = render(context)
      this.output = context.createGain()
      this.output.gain.value = this.volume
      this.output.connect(context.destination)
      context.onstatechange = () => {
        if (context.state !== 'running') this.disable()
      }
    } catch (error) {
      if (this.context === context) this.disable()
      throw error
    }
  }
  private stop() {
    for (const voice of this.voices) voice.stop()
    this.voices.clear()
    this.nextTick = 0
  }
  disable() {
    const context = this.context
    if (!context) return
    document.removeEventListener('visibilitychange', this.visibility)
    context.onstatechange = null
    this.stop()
    this.output?.disconnect()
    this.output = undefined
    this.clips = undefined
    this.context = undefined
    if (context.state !== 'closed') void context.close().catch(() => {})
  }
  level(volume: number) {
    this.volume = Number.isFinite(volume) ? Math.min(100, Math.max(0, volume)) / 100 : 0
    if (!this.volume) this.stop()
    if (!this.output) return
    const { gain, context } = this.output
    if (this.voices.size) gain.setTargetAtTime(this.volume, context.currentTime, 0.004)
    else gain.setValueAtTime(this.volume, context.currentTime)
  }
  play(cue: keyof Clips) {
    const { context, output, clips } = this
    if (!context || !output || !clips || !this.volume || document.hidden || context.state !== 'running') return
    if (this.voices.size >= 3) return
    if (cue === 'tick') {
      if (context.currentTime < this.nextTick) return
      this.nextTick = context.currentTime + 0.045
    }
    try {
      const voice = context.createBufferSource()
      voice.buffer = clips[cue]
      voice.playbackRate.value = 0.97 + 0.06 * Math.random()
      voice.connect(output)
      voice.onended = () => this.voices.delete(voice)
      voice.start()
      this.voices.add(voice)
    } catch {
      this.disable()
    }
  }
}
