import worklet from './monitor.js?url&no-inline'

export class AudioMonitor {
  context?: AudioContext
  gain?: GainNode
  async enable(worker: Worker, interrupt: () => void) {
    if (this.context && this.gain) {
      await this.context.resume()
      return
    }
    const context = new AudioContext({ sampleRate: 48000 })
    this.context = context
    try {
      await context.resume()
      await context.audioWorklet.addModule(worklet)
      const node = new AudioWorkletNode(context, 'spectralab-monitor', {
        numberOfInputs: 0,
        outputChannelCount: [1],
      })
      this.gain = context.createGain()
      this.gain.gain.value = 0
      node.connect(this.gain).connect(context.destination)
      const { port1, port2 } = new MessageChannel()
      node.port.postMessage(port1, [port1])
      worker.postMessage({ kind: 'audio', port: port2, fs: context.sampleRate }, [port2])
      const disconnect = () => {
        context.onstatechange = null
        worker.postMessage({ kind: 'silent' })
        this.gain = undefined
        this.context = undefined
        void context.close()
        interrupt()
      }
      node.onprocessorerror = disconnect
      context.onstatechange = () => {
        if (context.state !== 'running') disconnect()
      }
    } catch (e) {
      void context.close()
      this.context = undefined
      this.gain = undefined
      throw e
    }
  }
  level(volume: number) {
    if (this.gain && this.context) this.gain.gain.setTargetAtTime(volume / 100, this.context.currentTime, 0.008)
  }
}
