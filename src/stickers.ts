import { isPortrait, portraits, type Sticker } from './appearance'

// One print master per design, shared by the sticker picker and the case textures.
const prints = new Map<Sticker, HTMLCanvasElement>()
let loading: Promise<void> | undefined

// Decode the sheet only when opening the picker or restoring an illustrated case.
export function loadPortraits() {
  if (loading) return loading
  const sheet = new Image()
  sheet.src = `${import.meta.env.BASE_URL}stickers.webp`
  loading = sheet
    .decode()
    .then(() => {
      const size = sheet.naturalWidth / 3
      for (const [i, name] of portraits.entries()) {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        const c = canvas.getContext('2d') as CanvasRenderingContext2D
        c.drawImage(sheet, (i % 3) * size, Math.floor(i / 3) * size, size, size, 0, 0, size, size)
        prints.set(name, canvas)
      }
    })
    .catch((error) => {
      loading = undefined
      throw error
    })
  return loading
}
export function printSticker(id: Sticker) {
  const cached = prints.get(id)
  if (cached || id === 'None' || isPortrait(id)) return cached
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 240
  const c = canvas.getContext('2d') as CanvasRenderingContext2D
  c.scale(2, 2)
  c.translate(60, 60)
  const circle = (x: number, y: number, r: number, colour: string) => {
    c.fillStyle = colour
    c.beginPath()
    c.arc(x, y, r, 0, 2 * Math.PI)
    c.fill()
  }
  const paper = '#fff6dd'
  circle(0, 0, 57, paper)
  circle(0, 0, 51, id === 'Calibrated' ? '#16755e' : '#1b2543')
  c.clip()
  if (id === 'Sunset') {
    circle(0, -3, 39, '#fb864a')
    c.clip()
    const sunset = c.createLinearGradient(0, -42, 0, 36)
    sunset.addColorStop(0, '#ffdc71')
    sunset.addColorStop(0.55, '#ff8641')
    sunset.addColorStop(1, '#e74692')
    c.fillStyle = sunset
    c.fillRect(-39, -42, 78, 78)
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#1b2543'
      c.fillRect(-52, i * 8 - 5, 104, 2 + i * 0.8)
    }
    c.fillStyle = '#1b2543'
    c.fill(new Path2D('M-55 14L-30 1L-4 28L18 10L28 14L44 -2L55 12V54H-55Z'))
  } else if (id === 'Orbit') {
    circle(0, 0, 27, '#88dfed')
    c.rotate(-0.5)
    c.beginPath()
    c.ellipse(0, 0, 46, 12, 0, 0, 2 * Math.PI)
    c.lineWidth = 5
    c.strokeStyle = '#ff9c61'
    c.stroke()
    circle(-21, -34, 4, paper)
    circle(26, 28, 3, paper)
    circle(33, -23, 2, paper)
  } else if (id === 'Bolt') {
    circle(0, 0, 43, '#e55732')
    c.fillStyle = '#ffdf69'
    c.fill(new Path2D('M8 -38H29L8 -6H25L-20 41L-8 7H-25Z'))
  } else if (id === 'Calibrated') {
    circle(0, 0, 44, paper)
    c.textAlign = 'center'
    c.fillStyle = '#16614d'
    c.font = 'bold 26px monospace'
    c.fillText('CAL', 0, -5)
    c.fillRect(-28, 0, 56, 3)
    c.fillText('OK', 0, 27)
  }
  prints.set(id, canvas)
  return canvas
}
export function applySticker(c: CanvasRenderingContext2D, id: Sticker, x: number, y: number, size: number) {
  const print = printSticker(id)
  if (!print) return
  c.save()
  c.translate(x, y)
  c.rotate(isPortrait(id) ? -0.055 : -0.14)
  c.imageSmoothingQuality = 'high'
  c.shadowColor = '#070c1490'
  c.shadowBlur = 4
  c.shadowOffsetY = 2
  c.drawImage(print, -size / 2, -size / 2, size, size)
  c.restore()
}
