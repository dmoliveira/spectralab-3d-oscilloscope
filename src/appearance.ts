import { z } from 'zod'
import { clamp, display } from './state'

export const finishes = ['Classic', 'Midnight', 'Glacier', 'Field kit', 'Ember', 'Orchid'] as const
export const rooms = ['Workshop', 'Night shift', 'Daylight', 'Blueprint', 'Graphite', 'Aurora'] as const
export const classics = ['Orbit', 'Sunset', 'Bolt', 'Calibrated'] as const
// Row-major order on the supplied three-by-three sticker sheet.
export const portraits = [
  'Pulse',
  'Spark',
  'Phosphor',
  'Voyager',
  'Shades',
  'Pixel',
  'Swell',
  'Studio',
  'Retro',
] as const
const stickers = [...classics, ...portraits] as const
export type Sticker = (typeof stickers)[number]
export const isPortrait = (id: Sticker) => portraits.some((name) => name === id)

export const sides = ['Front', 'Rear', 'Left', 'Right', 'Top', 'Bottom'] as const
export type Side = (typeof sides)[number]
// Local face coordinates, in the same units as the model, from the centre, right and down.
export function bounds(side: Side) {
  const end = side === 'Left' || side === 'Right'
  const horizontal = side === 'Top' || side === 'Bottom'
  return { w: end ? 180 : 294, h: horizontal ? 180 : 154, depth: end ? 294 : horizontal ? 154 : 180 }
}
export const stickerLimit = 24
export const minSize = 16
export const maxSize = 220
const placement = z
  .object({
    design: z.enum(stickers),
    side: z.enum(sides),
    x: z.number(),
    y: z.number(),
    size: z.number().min(minSize).max(maxSize),
    angle: z.number().min(-180).max(180),
  })
  .refine(({ side, x, y }) => Math.abs(x) <= bounds(side).w && Math.abs(y) <= bounds(side).h)
export type Placement = z.infer<typeof placement>

export function transformSticker(p: Placement, key: 'size' | 'angle', value: number): Placement {
  const n = Math.round(value)
  return key === 'size' ? { ...p, size: clamp(n, minSize, maxSize) } : { ...p, angle: ((n + 540) % 360) - 180 }
}

export function stepSticker(p: Placement, key: 'size' | 'angle', direction: number) {
  return transformSticker(p, key, p[key] + direction * (key === 'size' ? 8 : 15))
}

export function positionSticker(p: Placement): Placement {
  const { w, h } = bounds(p.side)
  let x = clamp(Math.round(p.x), -w, w)
  let y = clamp(Math.round(p.y), -h, h)
  // Don't lose a print behind the two contiguous CRT bezels. The free part
  // of the paper can still tuck under a bezel or a physical control.
  if (p.side === 'Front' && x > -274 && x < 170 && y > -105 && y < 43) {
    const nearest = Math.min(x + 274, 170 - x, y + 105, 43 - y)
    if (nearest === x + 274) x = -274
    else if (nearest === 170 - x) x = 170
    else y = nearest === 43 - y ? 43 : -105
  }
  return { ...p, x, y }
}

// Keep the first print clear of the tubes, power switch, carry handle and feet.
export function place(design: Sticker, side: Side, existing: Placement[]): Placement {
  const size = side === 'Front' ? 44 : side === 'Rear' ? 88 : 104
  const spots = {
    Front: [
      [39, -133],
      [188, -133],
      [-6, -133],
      [249, 146],
      [-230, 146],
    ],
    Rear: [
      [160, 92],
      [-160, 92],
      [160, -92],
      [-160, -92],
    ],
    Left: [
      [90, 72],
      [-90, 72],
      [90, -78],
      [-90, -78],
    ],
    Right: [
      [90, 72],
      [-90, 72],
      [90, -78],
      [-90, -78],
    ],
    Top: [
      [160, 92],
      [-160, 92],
      [0, 92],
      [0, -110],
    ],
    Bottom: [
      [0, 0],
      [128, 78],
      [-128, 78],
      [128, -78],
      [-128, -78],
    ],
  }
  const others = existing.filter((p) => p.side === side)
  const clearance = (x: number, y: number) =>
    Math.min(...others.map((p) => Math.hypot(x - p.x, y - p.y) - (size + p.size) / 2))
  const free = spots[side].find(([x, y]) => clearance(x, y) >= 0)
  const p = { design, side, x: free?.[0] ?? 0, y: free?.[1] ?? 0, size, angle: -6 }
  if (free) return p
  // On a busy face prefer the largest remaining gap over stacking new copies.
  const { w, h } = bounds(side)
  let best = -Infinity
  for (let x = 22 - w; x < w; x += 44) {
    for (let y = 22 - h; y < h; y += 44) {
      const at = positionSticker({ ...p, x, y })
      const room = clearance(at.x, at.y)
      if (room <= best) continue
      best = room
      p.x = at.x
      p.y = at.y
    }
  }
  return p
}
export type Finish = {
  face: [string, string, string]
  shell: string
  trim: string
  keys: string
  accent: string
  dark: boolean
}
export const finishesByName: Record<(typeof finishes)[number], Finish> = {
  Classic: {
    face: ['#e6e1d1', '#d6d4c7', '#b1b4ae'],
    shell: '#c4c1b1',
    trim: '#e1e2da',
    keys: '#ddd7be',
    accent: '#ff9156',
    dark: false,
  },
  Midnight: {
    face: ['#32495e', '#1e3248', '#132133'],
    shell: '#172637',
    trim: '#7d9db5',
    keys: '#a4cbdd',
    accent: '#72d9fa',
    dark: true,
  },
  Glacier: {
    face: ['#f7ffff', '#c8dce7', '#95b6c8'],
    shell: '#bed2da',
    trim: '#517ba0',
    keys: '#effaff',
    accent: '#95baff',
    dark: false,
  },
  'Field kit': {
    face: ['#4e6252', '#34483a', '#22362c'],
    shell: '#455844',
    trim: '#91a288',
    keys: '#e3cd95',
    accent: '#f5d27b',
    dark: true,
  },
  Ember: {
    face: ['#ffbe76', '#f5975c', '#d27545'],
    shell: '#8f422b',
    trim: '#59352e',
    keys: '#ffe4b3',
    accent: '#ffab73',
    dark: false,
  },
  Orchid: {
    face: ['#60446f', '#412f54', '#30213e'],
    shell: '#442c4c',
    trim: '#b68bac',
    keys: '#f5c8de',
    accent: '#f7aadd',
    dark: true,
  },
}

// Personal preferences are local to this browser, separate from shareable signal patches.
const preferences = z.object({
  finish: z.enum(finishes),
  room: z.enum(rooms),
  stickers: z.array(placement).max(stickerLimit),
  meter: z.boolean().default(false),
  noise: z.number().min(0).max(1),
  volume: z.number().min(0).max(100),
})
export type Appearance = z.infer<typeof preferences>
export const original: Appearance = {
  finish: 'Classic',
  room: 'Workshop',
  stickers: [],
  meter: false,
  noise: display.noise,
  volume: 35,
}
export function parseAppearance(value: unknown): Appearance {
  // bench-1 originally stored one print on each plate. Preserve both at their
  // original centres and scale, including the inset of the smaller rear plate.
  if (value && typeof value === 'object' && !('stickers' in value)) {
    const legacy = z.enum(['None', ...stickers])
    const { front, rear } = z.object({ front: legacy, rear: legacy }).parse(value)
    const restored: Placement[] = []
    if (front !== 'None')
      restored.push({
        design: front,
        side: 'Front',
        x: 38,
        y: -133,
        size: 28,
        angle: isPortrait(front) ? -3 : -8,
      })
    if (rear !== 'None')
      restored.push({ design: rear, side: 'Rear', x: 180, y: 98, size: 58, angle: isPortrait(rear) ? -3 : -8 })
    return preferences.parse({ ...value, stickers: restored })
  }
  return preferences.parse(value)
}
export function readAppearance(): Appearance {
  try {
    return parseAppearance(JSON.parse(localStorage.getItem('bench-1') ?? 'null'))
  } catch {
    return { ...original }
  }
}
