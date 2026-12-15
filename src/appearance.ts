import { z } from 'zod'
import { display } from './state'

export const finishes = ['Classic', 'Midnight', 'Glacier', 'Field kit', 'Ember', 'Orchid'] as const
export const rooms = ['Workshop', 'Night shift', 'Daylight', 'Blueprint', 'Graphite', 'Aurora'] as const
export const classics = ['None', 'Orbit', 'Sunset', 'Bolt', 'Calibrated'] as const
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
  front: z.enum(stickers),
  rear: z.enum(stickers),
  meter: z.boolean().default(false),
  noise: z.number().min(0).max(1),
  volume: z.number().min(0).max(100),
})
export type Appearance = z.infer<typeof preferences>
export const original: Appearance = {
  finish: 'Classic',
  room: 'Workshop',
  front: 'None',
  rear: 'None',
  meter: false,
  noise: display.noise,
  volume: 35,
}
export function readAppearance(): Appearance {
  try {
    return preferences.parse(JSON.parse(localStorage.getItem('bench-1') ?? 'null'))
  } catch {
    return { ...original }
  }
}
