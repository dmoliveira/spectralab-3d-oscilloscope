import { clamp, hz, round, time, type Display, type Patch, type Key, type Sensitivity } from './state'
import { axes, pathName, phasors } from './axes'
import { binPosition, frequencyAt, hiddenPeak, spectrumBand } from './ranges'
import type { Reading } from './lessons'
import { db } from './dsp/analysis'
import { tau, terms } from './dsp/engine'
import { afterglow, deflection, Grain, unlit } from './phosphor'
import type { Part } from './parts'

export type View = {
  p: Patch
  fx: Display
  power: boolean
  charge: number
  run: boolean
  tracePin?: 'capture' | 'period'
  volume: number
  muted: boolean
  learning: boolean
  customising: boolean
  highlight?: Key | Part
  marks: number[]
  markMode: 'time' | 'amplitude' | 'bins' | 'off'
  sensitivity: Sensitivity
  snapHz: number
  rotary: boolean
  brush?: [number, number]
  angle: number
  speed: number
  bin?: number
  rotation: number
}
export const dimensions = { scope: [268, 134], spectrum: [150, 134] }
const mint = '#77ffb2',
  amber = '#ffb951',
  cyan = '#6ddefa'
type C = CanvasRenderingContext2D
export function label(
  c: C,
  str: string,
  x: number,
  y: number,
  size: number,
  colour: string,
  align: CanvasTextAlign = 'left',
  width = 268,
) {
  c.font = `600 ${size}px "IBM Plex Mono",monospace`
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = colour
  c.fillText(str, x, y, width)
}
function line(c: C, x: number, y: number, u: number, v: number, colour: string, width = 0.35) {
  c.strokeStyle = colour
  c.lineWidth = width
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.stroke()
}
function dot(c: C, x: number, y: number, r: number, colour: string) {
  c.fillStyle = colour
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}
function grid(c: C, w: number, colour: string, n = 10) {
  c.save()
  for (let i = 0; i <= n; i++) line(c, 0 + (i * w) / n, 0, (i * w) / n, 100, `${colour}44`, 0.32)
  for (let j = 0; j <= 8; j++) line(c, 0, j * 12.5, w, j * 12.5, `${colour}44`, 0.32)
  if (n === 10) {
    line(c, 0, 50, w, 50, `${colour}99`)
    line(c, w / 2, 0, w / 2, 100, `${colour}99`)
    for (let i = 0; i <= 50; i++) line(c, (w * i) / 50, 48.9, (w * i) / 50, 51.1, `${colour}99`)
    for (let i = 0; i <= 40; i++) line(c, w / 2 - 1, i * 2.5, w / 2 + 1, i * 2.5, `${colour}99`)
  }
  c.restore()
}
function glow(c: C, colour: string, fx: Display, width = 1.05) {
  c.save()
  c.strokeStyle = colour
  c.lineWidth = width
  c.lineJoin = 'round'
  if (!fx.clean) {
    c.globalAlpha = 0.18 * fx.intensity
    c.lineWidth = width * 3.6 * fx.focus
    c.stroke()
    c.globalAlpha = 0.78 * fx.intensity
    c.lineWidth = width * 1.35
    c.shadowBlur = 16 * fx.focus
    c.shadowColor = colour
    c.stroke()
  }
  c.globalAlpha = Math.min(1, fx.intensity)
  c.shadowBlur = 0
  c.lineWidth = width
  c.stroke()
  c.restore()
}
function trace(c: C, x: Float32Array, r: Reading, v: View, col: string, component = 0) {
  const span = v.p.time * r.fs * 10,
    step = Math.max(1, Math.floor(span / 800))
  const point = (i: number) => {
    const u = ((i - r.offset) / span) * 250,
      y = 50 - ((x[i] - v.p.pan) / v.p.gain) * 12.5
    if (span < 26) dot(c, u, y, 1.35, col)
    else c.lineTo(u, y)
  }
  c.save()
  c.beginPath()
  for (let i = 0; i < x.length; i += step) {
    if (step > 1) {
      const last = Math.min(x.length, i + step) - 1
      let low = i,
        high = i
      for (let j = i + 1; j <= last; j++) {
        if (x[j] < x[low]) low = j
        if (x[j] > x[high]) high = j
      }
      point(i)
      point(Math.min(low, high))
      point(Math.max(low, high))
      point(last)
    } else point(i)
  }
  if (span >= 26) {
    if (component) {
      c.setLineDash(component === 1 ? [3, 2] : [0.8, 1.5])
      c.lineWidth = 0.75
      c.strokeStyle = col
      c.stroke()
    } else glow(c, col, v.fx)
  }
  c.restore()
}
function theatre(c: C, r: Reading, v: View, history: Float32Array[]) {
  const { p, angle, rotation } = v
  const { phi, psi, magnitude } = phasors(p, angle)
  if (p.plot === 'XY') {
    c.beginPath()
    const z = 12.5 / p.gain
    for (let i = 0; i < r.data.a.length; i++) c.lineTo(125 + z * r.data.a[i], 50 - z * r.data.b[i])
    glow(c, mint, v.fx)
  } else if (p.plot === 'Unit circle' || p.plot === 'Phasors') {
    const circle = p.plot === 'Unit circle',
      x = circle ? 54 : 125,
      y = 50
    const ratio = 45 / Math.max(0.001, p.a.peak + p.b.peak)
    const vector = (ox: number, oy: number, a: number, size: number, col: string) => {
      const u = ox + size * Math.cos(a),
        w = oy - size * Math.sin(a)
      line(c, ox, oy, u, w, col, 1.2)
      dot(c, u, w, 1.6, col)
      return [u, w]
    }
    c.beginPath()
    c.arc(x, y, circle ? 40 : 45, 0, tau)
    c.strokeStyle = '#ffffff80'
    c.lineWidth = 0.5
    c.stroke()
    line(c, x, 4, x, 96, '#ffffff60')
    const [ax, ay] = vector(x, y, phi, circle ? 40 : ratio * p.a.peak * Number(p.a.enabled), cyan)
    if (circle) {
      const u = 110 + 136 * ((((phi / tau) % 1) + 1) % 1)
      line(c, ax, ay, u, ay, amber, 0.55)
      line(c, ax, ay, ax, 50, mint, 0.6)
      for (const [fn, col] of [
        [Math.cos, cyan],
        [Math.sin, amber],
      ] as const) {
        c.beginPath()
        for (let i = 0; i <= 400; i++) c.lineTo(110 + i * 0.34, 50 - 40 * fn((i * tau) / 400))
        glow(c, col, v.fx)
        dot(c, u, 50 - 40 * fn(phi), 2, col)
      }
      line(c, u, 5, u, 94, mint, 0.65)
      label(c, 'cos', 117, 6, 5.4, cyan)
      label(c, 'sin', 145, 6, 5.4, amber)
      for (let i = 0; i < 5; i++)
        label(c, `${i * 90}°`, 110 + i * 34, 96, 4.6, mint, i === 4 ? 'right' : 'center')
    } else {
      const [bx, by] = vector(ax, ay, psi, ratio * p.b.peak * Number(p.b.enabled), amber)
      line(c, x, y, bx, by, mint, 1.4)
      dot(c, bx, by, 1.7, mint)
      label(c, `|A+B| ${round(magnitude)} u`, 9, 10, 6, cyan)
      label(c, `Signal ${pathName(p)}`, 244, 10, 6, mint, 'right')
    }
  } else if (p.plot === 'Helix' || p.plot === 'Harmonic stack') {
    const rot = (rotation * tau) / 360
    if (p.plot === 'Helix') {
      const radius = Math.min(37, p.a.peak * 60)
      line(c, 15, 50, 235, 50, '#ffffff99')
      for (let i = 0; i < 600; i++) {
        const at = (j: number) => [
          125 + (j - 300) * 0.29 * Math.cos(rot) + radius * Math.cos(phi + (j * tau) / 200) * Math.sin(rot),
          50 - radius * Math.sin(phi + (j * tau) / 200) + (j - 300) * 0.046 * Math.sin(rot),
        ]
        const [x, y] = at(i),
          [u, w] = at(i + 1)
        line(c, x, y, u, w, Math.cos(phi + (i * tau) / 200) > 0 ? mint : cyan, 1.2)
      }
    } else {
      const n = terms(p.a, r.fs)
      for (let m = Math.min(9, n); m >= 0; m--) {
        c.beginPath()
        for (let i = 0; i < 600; i++) {
          const a = phi + (i * tau) / 300
          let h = 0
          if (m === 0) for (let k = 1; k < 2 * n; k += 2) h += Math.sin(k * a) / k
          else h = Math.sin((2 * m - 1) * a) / (2 * m - 1)
          c.lineTo(26 + i * 0.33 + m * 2.5 * Math.sin(rot), 75 - 6.6 * m - (h * 13 * 4) / Math.PI)
        }
        glow(c, m ? cyan : mint, v.fx, m ? 0.38 : 1)
      }
    }
  } else {
    const waterfall = p.plot === 'Waterfall'
    for (let j = 0; j < history.length; j++) {
      const row = history[j]
      if (waterfall) c.beginPath()
      for (let i = 0; i < row.length; i++) {
        const a = clamp((db(row[i]) + 85) / 85, 0, 1)
        if (waterfall) c.lineTo(i * 0.8 + 4 + j * 0.43, 63 + j * 0.35 - 55 * a)
        else {
          c.fillStyle = intensity(a)
          c.fillRect(j * 2.5, 100 - i / 2.56, 2.6, 0.55)
        }
      }
      if (waterfall) {
        c.strokeStyle = mint
        c.lineWidth = 0.4
        c.stroke()
      }
    }
    if (!waterfall)
      for (let i = 0; i < 100; i++) {
        c.fillStyle = intensity(i / 99)
        c.fillRect(246, 99 - i, 4, 1.1)
      }
  }
}
const intensity = (a: number) => `rgb(${15 + a * a * 240},${25 + a * 222},${40 + a * 105})`
// Scale the axis as well as the trace for over-range sums. Keep the
// standard 1 u and 0 dB ticks for signals within the reference range.
function spectrumLevels(fft: Reading['fft'], scale: Patch['scale'], peak: Float32Array) {
  const density = scale === 'PSD'
  let maximum = fft.bins[fft.peak]
  if (density || peak.length) {
    maximum = 0
    for (const a of density ? fft.psd : peak) maximum = Math.max(maximum, a)
  }
  const fullScale = 2 ** Math.ceil(Math.log2(Math.max(1, maximum)))
  const decibels = density ? 10 * Math.log10(Math.max(1, maximum)) : db(maximum)
  return { fullScale, topDb: Math.max(0, Math.ceil(decibels / 6) * 6) }
}
export class Displays {
  private reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private grain = new Grain()
  private held = false
  peak = new Float32Array()
  history: Float32Array[] = []
  times: number[] = []
  private historyUpper = 0
  get elapsed() {
    return this.times.length ? this.last - this.times[0] : 0
  }
  last = -1
  revision = -1
  previous = document.createElement('canvas')
  constructor(
    public scope: HTMLCanvasElement,
    public spectrum: HTMLCanvasElement,
  ) {
    this.scope.width = 1072
    this.scope.height = 536
    this.spectrum.width = 600
    this.spectrum.height = 536
    this.previous.width = 1000
    this.previous.height = 400
  }
  changeView(previous: Patch, next: Patch) {
    if (previous.plot !== next.plot || previous.pan !== next.pan || previous.gain !== next.gain)
      this.previous.getContext('2d')?.clearRect(0, 0, 1000, 400)
    if (previous.plot !== next.plot || previous.lower !== next.lower || previous.log !== next.log)
      this.historyUpper = 0
  }
  draw(r: Reading, v: View) {
    const { p, fx } = v
    const { fft } = r
    const band = spectrumBand(p, r)
    const charge = clamp(v.charge, 0, 1)
    const plain = fx.clean || this.reduced.matches
    const height = !charge ? 0 : plain ? 1 : deflection(charge)
    // Cutting power stops acquisition, but shouldn't light a new HOLD legend.
    if (v.power) this.held = !v.run
    if (!charge || this.revision !== r.revision) this.previous.getContext('2d')?.clearRect(0, 0, 1000, 400)
    if (this.revision !== r.revision || this.historyUpper !== band.hi) {
      // A change of automatic span changes the frequency represented by
      // every pixel. Only combine rows which share an axis.
      this.historyUpper = band.hi
      this.history = []
      this.times = []
      this.last = -1
    }
    if (this.revision !== r.revision) {
      this.revision = r.revision
      this.peak = new Float32Array()
    }
    if (fx.hold) {
      if (this.peak.length !== fft.bins.length) this.peak = fft.bins.slice()
      else for (let k = 0; k < this.peak.length; k++) this.peak[k] = Math.max(this.peak[k], fft.bins[k])
    } else if (this.peak.length) this.peak = new Float32Array()
    const { fullScale, topDb } = spectrumLevels(fft, p.scale, this.peak)
    if ((p.plot === 'Spectrogram' || p.plot === 'Waterfall') && r.index - this.last >= fft.n / 2) {
      const row = new Float32Array(256)
      for (let i = Math.ceil(band.lo / fft.df); i < fft.bins.length; i++) {
        const x = Math.floor(255 * binPosition(band, i * fft.df))
        if (x > 255) break
        row[x] = Math.max(row[x], fft.bins[i])
      }
      this.history.push(row)
      this.times.push(r.index)
      if (this.history.length > 100) {
        this.history.shift()
        this.times.shift()
      }
      this.last = r.index
    }
    for (const main of [true, false]) {
      const canvas = main ? this.scope : this.spectrum
      const c = canvas.getContext('2d') as C
      const w = canvas.width / 4,
        col = main ? mint : amber
      c.setTransform(4, 0, 0, 4, 0, 0)
      if (height < 1) {
        c.fillStyle = unlit
        c.fillRect(0, 0, w, 134)
        if (!height) {
          if (charge) afterglow(c, w, col, charge)
          continue
        }
        // Keep the trace and its graticule together as the raster contracts.
        c.translate(0, 67 * (1 - height))
        c.scale(1, height)
      }
      c.fillStyle = main ? '#071a18' : '#19160e'
      c.fillRect(0, 0, w, 134)
      if (!fx.clean) {
        const gradient = c.createRadialGradient(w / 2, 60, 10, w / 2, 65, w * 0.63)
        gradient.addColorStop(0, main ? '#14382e' : '#302312')
        gradient.addColorStop(1, '#060d0e')
        c.fillStyle = gradient
        c.fillRect(0, 0, w, 134)
      }
      const l = main ? 9 : 20,
        W = main ? 250 : 122
      c.save()
      c.translate(l, 16)
      if (fx.grid) grid(c, W, col, main ? 10 : 4)
      c.beginPath()
      c.rect(-0.4, -1, W + 0.8, 102)
      c.clip()
      if (main) {
        if (p.plot === 'Scope') {
          if (fx.persistence && !fx.clean) {
            c.globalAlpha = fx.persistence * 0.85
            c.drawImage(this.previous, 0, 0, W, 100)
            c.globalAlpha = 1
          }
          if (p.mix.length > 1) {
            trace(c, r.data.a, r, v, cyan, 1)
            trace(c, r.data.b, r, v, amber, 2)
          }
          trace(c, r.data.result, r, v, mint)
          if (v.power && v.run && fx.persistence && height === 1)
            this.previous.getContext('2d')?.drawImage(canvas, 36, 64, 1000, 400, 0, 0, 1000, 400)
          if (v.markMode === 'time')
            v.marks.forEach((t, i) => {
              const x = (t * W) / (10 * p.time)
              line(c, x, 0, x, 100, i ? amber : cyan, 0.7)
              label(
                c,
                `${i + 1} · ${time(t)}`,
                x + (x > 200 ? -2 : 2),
                7 + i * 9,
                5.7,
                i ? amber : cyan,
                x > 200 ? 'right' : 'left',
              )
            })
          if (v.markMode === 'amplitude')
            v.marks.forEach((a, i) => {
              const y = 50 - ((a - p.pan) * 12.5) / p.gain
              line(c, 0, y, 250, y, i ? amber : cyan, 0.7)
              label(
                c,
                `${i + 1} · ${round(a, 4)} u`,
                i ? 247 : 3,
                y > 10 ? y - 5 : y + 5,
                5.7,
                i ? amber : cyan,
                i ? 'right' : 'left',
              )
            })
        } else theatre(c, r, v, this.history)
      } else {
        const amplitudes = fx.hold ? this.peak : fft.bins
        c.beginPath()
        for (let k = Math.max(band.log ? 1 : 0, Math.floor(band.lo / fft.df)); k < fft.bins.length; k++) {
          const x = W * binPosition(band, k * fft.df)
          const a = amplitudes[k]
          const y =
            p.scale === 'Peak'
              ? 100 - (a * 90) / fullScale
              : 4 + topDb - (p.scale === 'PSD' ? 10 * Math.log10(Math.max(1e-12, fft.psd[k])) : db(a))
          c.lineTo(x, Math.min(100, y))
          if (x >= W) break
        }
        glow(c, amber, fx, 0.88)
        const fill = c.createLinearGradient(0, 0, 0, 100)
        fill.addColorStop(0, '#ffad334f')
        fill.addColorStop(1, '#ffad330e')
        c.lineTo(W, 101)
        c.lineTo(0, 101)
        c.fillStyle = fill
        c.fill()
        if (v.markMode === 'bins')
          v.marks.forEach((f, i) => {
            if (band.log && !f) return
            const x = W * binPosition(band, f)
            line(c, x, 0, x, 100, cyan, 0.6)
            label(
              c,
              `${i + 1} · ${hz(f)}`,
              x + (x > 78 ? -2 : 2),
              7 + i * 8,
              5,
              cyan,
              x > 78 ? 'right' : 'left',
            )
          })
        if (v.bin !== undefined && (!band.log || v.bin > 0)) {
          const x = W * binPosition(band, v.bin * fft.df)
          line(c, x, 0, x, 100, cyan, 0.7)
        }
        if (v.brush) {
          c.fillStyle = '#6ddefa40'
          c.fillRect(v.brush[0] * W, 0, (v.brush[1] - v.brush[0]) * W, 100)
        }
      }
      c.restore()
      if (!fx.clean) {
        c.fillStyle = '#02090824'
        for (let y = 0; y < 134; y++) c.fillRect(0, y, w, 0.25)
        const glass = c.createLinearGradient(0, 0, 15, 115)
        glass.addColorStop(0, '#ffffff10')
        glass.addColorStop(0.48, '#ffffff00')
        glass.addColorStop(1, '#00000015')
        c.fillStyle = glass
        c.fillRect(0, 0, w, 134)
        this.grain.paint(c, w, fx.noise, v.power && v.run && !plain)
      }
      if (main) {
        const { top, status, bottom } = axes({ ...v, run: !this.held }, r, this.elapsed / r.fs)
        label(c, top, 9, 8.5, 6.8, col, 'left', 153)
        label(c, status, 259, 8.5, 6.3, col, 'right', 94)
        label(c, bottom[0], 9, 125, 6.4, col, 'left', 79)
        label(c, bottom[1], 134, 125, 6.4, col, 'center', 86)
        label(c, bottom[2], 259, 125, 6.4, col, 'right', 79)
      } else {
        const hidden = hiddenPeak(p, r, band)
        const scale = p.scale === 'PSD' ? 'PSD dB' : p.scale === 'Peak' ? 'Peak u' : p.scale
        label(c, `${p.sampler ? 'DFT' : 'FFT'} ${scale} · ${pathName(p)}`, 6, 8.7, 6.1, col, 'left', 73)
        const peak =
          hidden !== undefined
            ? `${hidden > band.hi ? '→' : '←'} ${hz(hidden)}`
            : fft.bins[fft.peak] > 1e-6
              ? `Bin ${hz(fft.df * fft.peak)}`
              : '—'
        label(c, peak, 144, 8.7, 6.4, hidden !== undefined ? '#ffae7e' : col, 'right', 62)
        for (const i of [0, 1, 2, 3, 4]) {
          const y = p.scale === 'Peak' ? fullScale * (1 - i * 0.25) : topDb - i * 24
          label(c, `${y}`, 17, 16 + (p.scale === 'Peak' ? 10 + i * 22.5 : 4 + i * 24), 4.7, col, 'right')
        }
        label(c, hz(band.lo), 20, 125, 5.8, col, 'left', 36)
        label(c, hz(frequencyAt(band, 0.5)), 81, 125, 5.8, col, 'center', 40)
        label(c, hz(band.hi), 143, 125, 5.8, col, 'right', 39)
      }
      if (charge < 1) {
        c.setTransform(4, 0, 0, 4, 0, 0)
        c.globalAlpha = 1 - charge
        c.fillStyle = unlit
        c.fillRect(0, 0, w, 134)
        c.globalAlpha = 1
        if (!plain) afterglow(c, w, col, charge)
      }
    }
  }
}
