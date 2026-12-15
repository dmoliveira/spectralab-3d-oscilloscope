import { clamp } from './state'

type C = CanvasRenderingContext2D
export const unlit = '#080e0e'

function smooth(value: number) {
  const t = clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}

// Vertical deflection fails before the horizontal sweep. Using charge rather
// than elapsed time lets a second press reverse the collapse in place.
export function deflection(charge: number) {
  return smooth((charge - 0.2) / 0.6)
}

export function afterglow(c: C, w: number, colour: string, charge: number) {
  const width = 1.2 + w * 0.45 * smooth((charge - 0.05) / 0.22)
  const height = 1.1 + 55 * charge ** 5
  const light = 2.6 * charge * (1 - charge) ** 3
  c.save()
  c.translate(w / 2, 67)
  // A soft halo around the narrowing line, then just a fading spot.
  const band = (x: number, y: number, alpha: number) => {
    c.save()
    c.scale(x, y)
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    glow.addColorStop(0, colour)
    glow.addColorStop(0.6, `${colour}99`)
    glow.addColorStop(1, `${colour}00`)
    c.globalAlpha = alpha
    c.fillStyle = glow
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  band(width + 8, height * 6, light * 0.25)
  band(width, height, light)
  c.restore()
}

const side = 192
function grainTile() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = side
  const c = tile.getContext('2d') as C
  const pixels = c.createImageData(side, side)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grey = Math.random() * 255
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = grey
    pixels.data[i + 3] = 255
  }
  c.putImageData(pixels, 0, 0)
  return c.createPattern(tile, 'repeat') as CanvasPattern
}

export class Grain {
  private pattern?: CanvasPattern
  private x = 0
  private y = 0
  private next = 0

  paint(c: C, w: number, amount: number, moving: boolean) {
    if (amount <= 0) return
    const now = performance.now()
    if (moving && now >= this.next) {
      this.x = Math.floor(Math.random() * side)
      this.y = Math.floor(Math.random() * side)
      this.next = now + 80
    }
    // Mid-grey is neutral in overlay mode, so grain doesn't lift the black level.
    c.save()
    c.globalCompositeOperation = 'overlay'
    c.globalAlpha = 0.6 * clamp(amount, 0, 1)
    c.fillStyle = this.pattern ??= grainTile()
    c.scale(0.5, 0.5)
    const x = this.x + w // Give the two tubes different patches of the tile.
    c.translate(x, this.y)
    c.fillRect(-x, -this.y, w * 2, 134 * 2)
    c.restore()
  }
}
