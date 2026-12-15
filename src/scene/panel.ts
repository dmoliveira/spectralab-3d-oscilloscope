import { format, value } from '../state'
import type { View } from '../displays'
import { tau } from '../dsp/engine'
import type { Finish, Sticker } from '../appearance'
import { applySticker } from '../stickers'
import type { Knob, Part } from '../parts'

export const knobs: { x: number; y: number; r: number; key: Knob }[] = [
  { x: 487, y: 77, r: 15, key: 'time' },
  { x: 538, y: 77, r: 15, key: 'gain' },
  { x: 487, y: 153, r: 13, key: 'level' },
  { x: 533, y: 244, r: 16, key: 'volume' },
]
for (const ch of ['a', 'b'] as const) {
  const y = ch === 'a' ? 225 : 269
  knobs.push(
    { x: 128, y, r: 13, key: `${ch}.hz` },
    { x: 230, y, r: 11, key: `${ch}.peak` },
    { x: 302, y, r: 11, key: `${ch}.phase` },
    { x: 373, y, r: 11, key: `${ch}.offset` },
  )
}
export const buttons = [
  { x: 534, y: 19, w: 23, h: 11, id: 'power' },
  { x: 34, y: 225, w: 19, h: 18, id: 'a' },
  { x: 34, y: 269, w: 19, h: 18, id: 'b' },
  { x: 78, y: 225, w: 45, h: 15, id: 'shapeA' },
  { x: 78, y: 269, w: 45, h: 15, id: 'shapeB' },
  { x: 538, y: 151, w: 32, h: 14, id: 'trigger' },
  { x: 467, y: 231, w: 41, h: 16, id: 'mix' },
  { x: 467, y: 267, w: 33, h: 13, id: 'mute' },
]
export const screens = [
  { x: 157, y: 119, w: 268, h: 134, id: 'scope' },
  { x: 377, y: 119, w: 150, h: 134, id: 'spectrum' },
]

// On the printed faceplate, the label and readout belong to the same control.
// Use these bounds for both the forgiving Learn hit targets and their outlines.
type Region = [Part, left: number, top: number, right: number, bottom: number]
const regions: Region[] = [
  ['scope', 16, 34, 297, 194],
  ['spectrum', 298, 34, 460, 194],
  ['time', 464, 37, 513, 113],
  ['gain', 513, 37, 562, 113],
  ['level', 464, 123, 513, 190],
  ['trigger', 513, 123, 562, 190],
  ['mix', 438, 202, 499, 245],
  ['mute', 438, 245, 499, 287],
  ['volume', 499, 202, 561, 287],
  ['rate', 355, 8, 416, 30],
  ['run', 419, 8, 478, 30],
  ['power', 486, 8, 554, 30],
]
for (const ch of ['a', 'b'] as const) {
  const y = ch === 'a' ? 202 : 246
  regions.push(
    [ch, 18, y, 54, y + 41],
    [ch === 'a' ? 'shapeA' : 'shapeB', 54, y, 107, y + 41],
    [`${ch}.hz`, 107, y, 209, y + 41],
    [`${ch}.peak`, 209, y, 281, y + 41],
    [`${ch}.phase`, 281, y, 352, y + 41],
    [`${ch}.offset`, 352, y, 429, y + 41],
  )
}
export function partAt(x: number, y: number) {
  if (x >= 464 && x <= 562 && y >= 115 && y < 123) return 'trigger'
  return regions.find(([, l, t, r, b]) => x >= l && x <= r && y >= t && y <= b)?.[0]
}
export const colours = { a: '#127770', b: '#b86c12', dark: '#242927', case: '#dcd9c9' }
type C = CanvasRenderingContext2D
export function surface(w: number, h: number, scale = 4) {
  const canvas = document.createElement('canvas')
  canvas.width = w * scale
  canvas.height = h * scale
  const c = canvas.getContext('2d') as C
  c.scale(scale, scale)
  return c
}
function rect(c: C, x: number, y: number, w: number, h: number, r: number, colour: string | CanvasGradient) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = colour
  c.fill()
}
export function text(
  c: C,
  str: string,
  x: number,
  y: number,
  size = 5.5,
  colour = colours.dark,
  align: CanvasTextAlign = 'center',
  bold = 700,
) {
  c.font = `${bold} ${size}px "Inter Variable",Arial,sans-serif`
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = colour
  c.fillText(str, x, y)
}
function stroke(c: C, x: number, y: number, u: number, v: number, col = '#666961', width = 0.5) {
  c.strokeStyle = col
  c.lineWidth = width
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.stroke()
}
function scale(c: C, r: number, ink: string, highlight: string) {
  c.save()
  c.shadowColor = '#100f0dbc'
  c.shadowBlur = 15
  c.shadowOffsetY = 11
  c.shadowOffsetX = 7
  c.fillStyle = '#171815'
  c.beginPath()
  c.arc(0, 0, r + 1, 0, tau)
  c.fill()
  c.restore()
  for (let i = 0; i <= 20; i++) {
    c.save()
    c.rotate((i / 20 - 0.5) * Math.PI * 1.5)
    stroke(
      c,
      0,
      -r - 1.7,
      0,
      -r - (i % 5 === 0 ? 5 : 3.25),
      i === 10 ? highlight : ink,
      i % 5 === 0 ? 0.95 : 0.48,
    )
    c.restore()
  }
}
export function plate(finish: Finish, sticker: Sticker) {
  const c = surface(580, 300)
  const { dark, face, accent } = finish
  const ink = dark ? '#f4f6ee' : colours.dark
  const rule = dark ? '#adbdc5' : '#5d635d'
  const print = (s: string, x: number, y: number, size = 5.5) => text(c, s, x, y, size, ink)
  const grad = c.createLinearGradient(20, 0, 545, 313)
  grad.addColorStop(0, face[0])
  grad.addColorStop(0.62, face[1])
  grad.addColorStop(1, face[2])
  rect(c, 0, 0, 580, 300, 4, grad)
  const pat = surface(128, 128, 1)
  let seed = 410
  for (let i = 0; i < 16384; i++) {
    seed = (seed * 16807) % 2147483647
    pat.fillStyle = `rgba(60,46,27,${(seed % 190) * 0.00042})`
    pat.fillRect(i % 128, Math.floor(i / 128), 1, 1)
  }
  c.save()
  c.scale(0.25, 0.25)
  c.fillStyle = c.createPattern(pat.canvas, 'repeat') as CanvasPattern
  c.fillRect(0, 0, 2320, 1200)
  c.restore()
  rect(c, 24, 12, 14, 14, 1.3, dark ? accent : '#df5a27')
  c.beginPath()
  c.moveTo(25, 19)
  c.bezierCurveTo(28, 19, 28, 15, 29, 15)
  c.bezierCurveTo(31, 15, 31, 23, 33, 23)
  c.bezierCurveTo(35, 23, 34, 19, 37, 19)
  c.strokeStyle = dark ? '#1b2230' : '#fff5d6'
  c.lineWidth = 1.2
  c.stroke()
  text(c, 'SpectraLab', 42, 19.3, 12, ink, 'left', 850)
  rect(c, 114, 12.8, 42, 12.4, 1.4, dark ? '#10181f' : '#313634')
  text(c, 'OS–8800', 135, 19.4, 7.5, '#eeeee1')
  text(c, 'DUAL CHANNEL  •  DIGITAL OSCILLOSCOPE', 166, 19.6, 5.6, dark ? accent : '#373b36', 'left')
  applySticker(c, sticker, 328, 17, 28)
  print('POWER', 507, 19.5)
  stroke(c, 15, 32, 565, 32, rule, 0.7)
  stroke(c, 15, 33, 565, 33, dark ? '#080d15' : '#fbf6e3')
  for (const { x, y, w, h, id } of screens) {
    const main = id === 'scope'
    rect(c, x - 39, 36, 78, 8, 1, dark ? '#101820' : '#303532')
    text(c, main ? 'OSCILLOSCOPE' : 'SPECTRUM', x, 40.4, 5.9, '#f1efe3')
    stroke(c, x - w / 2 - 2, 40, x - 42, 40)
    stroke(c, x + 42, 40, x + w / 2 + 2, 40)
    c.save()
    c.shadowColor = '#1a150ed9'
    c.shadowOffsetX = 5
    c.shadowOffsetY = 8
    c.shadowBlur = 14
    rect(c, x - w / 2 - 5, y - h / 2 - 5, w + 10, h + 10, 6, '#1d211f')
    c.restore()
  }
  const band = dark ? '#101820' : '#393f3e'
  rect(c, 463, 37, 99, 155, 3, band)
  rect(c, 464, 38, 97, 153, 2, face[1])
  rect(c, 464, 38, 97, 8, 1, band)
  text(c, 'HORIZONTAL    /    VERTICAL', 512.5, 42, 5, '#f1eee1')
  print('TIME / DIV', 487, 51.5)
  print('UNITS / DIV', 538, 51.5)
  rect(c, 464, 115, 97, 8, 1, band)
  text(c, 'TRIGGER', 512, 119, 5.4, '#f1eee1')
  print('LEVEL', 487, 129)
  print('SOURCE', 538, 129)
  print('MIX', 467, 212, 6)
  print('MONITOR', 533, 212, 6)
  print('AUDIO', 467, 253)
  for (const x of [17, 430, 437, 562]) {
    stroke(c, x, 201, x, 288, rule, 0.7)
  }
  for (const [l, h] of [
    [17, 430],
    [437, 562],
  ]) {
    stroke(c, l, 201, h, 201, rule)
    stroke(c, l, 288, h, 288, rule)
  }
  stroke(c, 17, 245, 430, 245, rule)
  stroke(c, 499, 201, 499, 288, rule)
  for (const [x, label] of [
    [78, 'WAVEFORM'],
    [157, 'FREQUENCY'],
    [247, 'PEAK'],
    [319, 'PHASE'],
    [390, 'DC OFFSET'],
  ] as const) {
    print(label, x, 207, 5.3)
    print(label, x, 251, 5.3)
  }
  for (const i of [0, 1]) {
    const y = 225 + i * 44,
      col = dark ? (i ? '#ffbd62' : '#5be6cd') : i ? '#85500b' : '#19665f'
    rect(c, 17.3, y - 23.5, 5, 43.5, 0, col)
    text(c, 'CH', 34, y - 17, 5, col)
    print('ON / OFF', 34, y + 14.5, 4.5)
    for (const x of [107, 209, 281, 352]) stroke(c, x, y - 20, x, y + 16, `${rule}80`, 0.45)
    rect(c, 148, y - 8.5, 53, 17, 1.8, '#565951')
    rect(c, 148.6, y - 8, 51.8, 15.7, 1.2, '#101a17')
    for (const x of [264, 336, 407]) rect(c, x - 14.5, y - 6.5, 29, 13, 1.6, '#162020')
  }
  print('−', 515, 263, 7)
  print('+', 551, 263, 7)
  for (const k of knobs) {
    c.save()
    c.translate(k.x, k.y)
    scale(c, k.r, ink, dark ? accent : '#ad3916')
    c.restore()
  }
  for (const b of buttons) {
    c.save()
    c.shadowColor = '#151211aa'
    c.shadowBlur = 8
    c.shadowOffsetY = 5
    rect(c, b.x - b.w / 2 - 1.4, b.y - b.h / 2 - 1.4, b.w + 2.8, b.h + 2.8, 2.1, '#1f2422')
    c.restore()
  }
  return c
}
export function readouts(c: C, v: View, finish: Finish) {
  c.clearRect(0, 0, 580, 300)
  if (v.learning && v.highlight) {
    const region = regions.find(([id]) => id === v.highlight)
    if (region) {
      const [, l, t, r, b] = region
      c.save()
      c.beginPath()
      c.roundRect(l, t, r - l, b - t, 3)
      c.strokeStyle = '#291706'
      c.lineWidth = 3.5
      c.stroke()
      c.strokeStyle = finish.accent
      c.lineWidth = 2
      c.stroke()
      c.restore()
    }
  }
  if (!v.power) return
  const ink = finish.dark ? '#f2f6fb' : colours.dark
  for (const [i, ch] of (['a', 'b'] as const).entries()) {
    const y = 225 + i * 44,
      col = i ? '#ffc259' : '#66f5cd'
    for (const [x, key] of [
      [174.5, 'hz'],
      [264, 'peak'],
      [336, 'phase'],
      [407, 'offset'],
    ] as const) {
      const id = `${ch}.${key}` as const
      const val = value(v.p, id)
      const str = key === 'peak' || key === 'offset' ? val.toFixed(2) : format(id, val)
      c.save()
      c.shadowBlur = 5
      c.shadowColor = col
      c.globalAlpha = v.p[ch].enabled ? 1 : 0.65
      c.font = `600 ${key === 'hz' ? (str.length > 9 ? 7 : 8.9) : 6.9}px "IBM Plex Mono",monospace`
      c.fillStyle = col
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(str, x, y + 0.3, key === 'hz' ? 49 : 27)
      c.restore()
    }
  }
  for (const [x, y, k] of [
    [487, 101, 'time'],
    [538, 101, 'gain'],
    [487, 175, 'level'],
    [533, 273, 'volume'],
  ] as const) {
    text(c, format(k, value(v.p, k, v.volume)), x, y, 6.4, ink)
  }
  text(c, `${v.p.edge === 'Rising' ? '↑' : '↓'} ${v.p.mode.toUpperCase()}`, 538, 175, 5.3, ink)
  text(c, v.p.sampler ? `${v.p.sampler} Sa/s` : '48 kSa/s', 386, 19.8, 6, ink)
  text(c, v.run ? 'RUN' : 'HOLD', 456, 19.5, 6, ink)
}
export function buttonFace(c: C, id: string, v: View) {
  const source = id === 'a' || id === 'b'
  const active = source ? v.p[id].enabled : id === 'power' ? v.power : id === 'mute' ? !v.muted : true
  let str =
    id === 'power'
      ? v.power
        ? 'I'
        : 'O'
      : id === 'mute'
        ? v.muted
          ? 'MUTE'
          : 'ON'
        : id === 'mix'
          ? v.p.mix
          : id === 'trigger'
            ? v.p.trigger.toUpperCase()
            : source
              ? id.toUpperCase()
              : v.p[id === 'shapeA' ? 'a' : 'b'].shape.toUpperCase()
  if (str === 'FOURIER SQUARE') str = 'FOURIER'
  const w = c.canvas.width / 6,
    h = c.canvas.height / 6
  const gradient = c.createLinearGradient(0, 0, 0, h)
  const col = source
    ? colours[id]
    : id === 'power'
      ? active
        ? '#e55524'
        : '#87371d'
      : id === 'mute' && v.muted
        ? '#9b4329'
        : '#3b4141'
  gradient.addColorStop(0, '#ffffff4f')
  gradient.addColorStop(0.18, '#ffffff09')
  gradient.addColorStop(0.9, '#02040223')
  gradient.addColorStop(1, '#00000055')
  rect(c, 0, 0, w, h, 0, col)
  rect(c, 0, 0, w, h, 0, gradient)
  c.save()
  c.translate(w / 2, h / 2)
  c.scale(Math.min(1, w / (str.length * 4.55)), 1)
  text(c, str, 0, 0.1, source ? 10 : id === 'mix' ? 8 : 6, active || id === 'mute' ? '#fff9dd' : '#f2e6cea0')
  c.restore()
  if (source) rect(c, w - 4, 2, 2, 2, 1, active && v.power ? '#aaffbc' : '#222722')
}
