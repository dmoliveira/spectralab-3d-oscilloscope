// The worklet is the hardware clock and consumer. Return each raw block to
// the sole producer; the DC blocker and soft limiter only affect playback.
class Monitor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buffers = new Array(4)
    this.read = 0
    this.write = 0
    this.pos = 0
    this.x = 0
    this.y = 0
    this.port.onmessage = ({ data }) => {
      this.link = data
      data.onmessage = (e) => {
        this.buffers[this.write++ % 4] = e.data
      }
    }
  }
  process(_inputs, outputs) {
    const out = outputs[0][0]
    for (let i = 0; i < out.length; i++) {
      const current = this.buffers[this.read % 4]
      const x = current ? current[this.pos++] : 0
      this.y = x - this.x + 0.997 * this.y
      this.x = x
      out[i] = 0.35 * Math.tanh(this.y)
      if (current && this.pos === current.length) {
        this.pos = 0
        this.buffers[this.read++ % 4] = undefined
        this.link.postMessage(current, [current.buffer])
      }
    }
    return true
  }
}
registerProcessor('spectralab-monitor', Monitor)
