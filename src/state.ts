import { z } from 'zod'

export const shapes = [
  'Sine',
  'Cosine',
  'Square',
  'Triangle',
  'Saw',
  'Pulse',
  'White noise',
  'Chirp',
  'Fourier square',
] as const
export const mixes = ['A', 'B', 'A+B', 'A−B', 'A×B'] as const
export const windows = ['Hann', 'Rectangular', 'Hamming', 'Blackman'] as const
export const bandModes = ['Manual', 'Auto', 'Locked'] as const
export const spans = [500, 1000, 2000, 5000, 10000, 24000]
export const plots = [
  'Scope',
  'XY',
  'Unit circle',
  'Phasors',
  'Helix',
  'Harmonic stack',
  'Spectrogram',
  'Waterfall',
] as const
export const filters = ['Bypass', 'Low-pass', 'High-pass', 'Band-pass', 'Notch'] as const
export const sizes = [256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536]
export const timeSteps = [
  0.00001, 0.00002, 0.00005, 0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5,
  1,
]
export const gains = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5]
export const dials = {
  hz: {
    name: 'Frequency',
    unit: 'Hz',
    min: 0.1,
    max: 20000,
    step: 1,
    initial: 440,
    help: 'Cycles per second. Drag up to raise the pitch.',
  },
  peak: {
    name: 'Peak',
    unit: '',
    min: 0,
    max: 2,
    step: 0.01,
    initial: 0.4,
    help: 'The height above the centre line, in normalised units.',
  },
  phase: {
    name: 'Phase',
    unit: '°',
    min: 0,
    max: 360,
    step: 1,
    initial: 0,
    help: 'Shift the wave by a fraction of a turn. 360° equals 0°.',
  },
  offset: {
    name: 'DC offset',
    unit: '',
    min: -2,
    max: 2,
    step: 0.01,
    initial: 0,
    help: 'Move the whole waveform up or down.',
  },
  duty: {
    name: 'Duty',
    unit: '%',
    min: 1,
    max: 99,
    step: 1,
    initial: 50,
    help: 'Percentage of each pulse cycle spent high.',
  },
  endHz: {
    name: 'End frequency',
    unit: 'Hz',
    min: 0.1,
    max: 20000,
    step: 1,
    initial: 880,
    help: 'Frequency at the end of each sweep.',
  },
  seconds: {
    name: 'Duration',
    unit: 's',
    min: 0.1,
    max: 10,
    step: 0.1,
    initial: 2,
    help: 'Time to complete one sweep.',
  },
}
export type Dial = keyof typeof dials
export type Channel = 'a' | 'b'
export type Key = `${Channel}.${Dial}` | 'time' | 'gain' | 'level' | 'volume'
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export const round = (n: number, d = 3) => Number(n.toFixed(d))
// Match the decimal point in measurements, even on decimal-comma browsers.
export const sampleNumber = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 4 }).format
export const hz = (n: number) => (round(n, 2) >= 1000 ? `${round(n / 1000, 3)} kHz` : `${round(n, 2)} Hz`)
export const time = (s: number) =>
  round(Math.abs(s), 6) >= 1
    ? `${round(s)} s`
    : round(Math.abs(s), 7) >= 0.001
      ? `${round(s * 1000)} ms`
      : `${round(s * 1e6, 1)} µs`
const range = (min: number, max: number) => z.number().min(min).max(max)
const choice = (values: number[]) => z.number().refine((n) => values.includes(n))
const source = z.strictObject({
  enabled: z.boolean(),
  shape: z.enum(shapes),
  hz: range(0.1, 20000),
  alternateHz: range(0.1, 20000).optional(),
  peak: range(0, 2),
  phase: range(0, 360),
  offset: range(-2, 2),
  duty: range(1, 99),
  seed: z.int().min(1).max(4294967295),
  endHz: range(0.1, 20000),
  seconds: range(0.1, 10),
  terms: z.int().min(1).max(100),
})
export const schema = z
  .strictObject({
    version: z.literal(1),
    a: source,
    b: source,
    mix: z.enum(mixes),
    ideal: z.boolean(),
    time: choice(timeSteps),
    gain: choice(gains),
    pan: range(-4, 4),
    level: range(-4, 4),
    trigger: z.enum(['a', 'b', 'result']),
    edge: z.enum(['Rising', 'Falling']),
    mode: z.enum(['Auto', 'Normal', 'Single']),
    holdoff: range(0, 1),
    size: choice(sizes),
    window: z.enum(windows),
    log: z.boolean(),
    scale: z.enum(['dB', 'Peak', 'PSD']),
    span: range(1, 24000),
    lower: range(0, 23999).default(0),
    bandMode: z.enum(bandModes).default('Manual'),
    plot: z.enum(plots),
    filter: z.enum(filters),
    cut: range(1, 20000),
    q: range(0.1, 40),
    sampler: choice([0, 1000, 2000]),
  })
  .refine((p) => p.lower < p.span, 'Spectrum limits must be in increasing order.')
export type Patch = z.infer<typeof schema>
export type Source = Patch['a']
// Keep hz authoritative for the engine, dials and existing v1 presets. The
// inactive frequency is the fixed tone during a sweep, or the sweep start otherwise.
export function waveform(source: Source, shape: Source['shape']): Source {
  const chirp = shape === 'Chirp'
  if (chirp === (source.shape === 'Chirp')) return { ...source, shape }
  return {
    ...source,
    shape,
    hz: source.alternateHz ?? (chirp ? 220 : dials.hz.initial),
    alternateHz: source.hz,
  }
}
export function initial(): Patch {
  const a: Source = {
    enabled: true,
    shape: 'Sine',
    hz: 440,
    peak: 0.4,
    phase: 0,
    offset: 0,
    duty: 50,
    seed: 17,
    endHz: 880,
    seconds: 2,
    terms: 1,
  }
  return {
    version: 1,
    a,
    b: { ...a, enabled: false, seed: 23 },
    mix: 'A',
    ideal: false,
    time: 0.0005,
    gain: 0.25,
    pan: 0,
    level: 0,
    trigger: 'a',
    edge: 'Rising',
    mode: 'Auto',
    holdoff: 0,
    size: 8192,
    window: 'Hann',
    log: false,
    scale: 'dB',
    span: 1000,
    lower: 0,
    bandMode: 'Manual',
    plot: 'Scope',
    filter: 'Bypass',
    cut: 1000,
    q: Math.SQRT1_2,
    sampler: 0,
  }
}
export type Display = {
  clean: boolean
  grid: boolean
  intensity: number
  focus: number
  persistence: number
  noise: number
  hold: boolean
}
export const display: Display = {
  clean: false,
  grid: true,
  intensity: 1,
  focus: 1,
  persistence: 0,
  noise: 0.18,
  hold: false,
}
export function readPreset(text: string) {
  if (text.length > 1048576) throw Error('Preset too large')
  return schema.parse(JSON.parse(text))
}
export function share(p: Patch) {
  const fragment = `#p=${encodeURIComponent(JSON.stringify(p))}`
  if (fragment.length > 8192) throw Error('Download a JSON file instead.')
  return new URL('./', location.href).href + fragment
}
export function fromLink(fragment: string) {
  if (fragment.length > 8192 || !fragment.startsWith('#p=')) throw Error('Invalid link')
  return readPreset(decodeURIComponent(fragment.slice(3)))
}
export function spec(key: Key) {
  if (key === 'time' || key === 'gain') {
    const steps = key === 'time' ? timeSteps : gains
    return {
      name: key === 'time' ? 'Time / div' : 'Units / div',
      min: 0,
      max: steps.length - 1,
      initial: 5,
      step: 1,
      unit: '',
      help: 'Select a calibrated scale.',
    }
  }
  if (key === 'level')
    return {
      name: 'Trigger level',
      min: -4,
      max: 4,
      initial: 0,
      step: 0.01,
      unit: '',
      help: 'Value at the selected crossing.',
    }
  if (key === 'volume')
    return {
      name: 'Monitor level',
      min: 0,
      max: 100,
      initial: 20,
      step: 1,
      unit: '%',
      help: 'Listening volume only.',
    }
  const d = dials[key.slice(2) as Dial]
  return { ...d, name: `${key[0].toUpperCase()} ${d.name}` }
}
export function value(p: Patch, key: Key, volume = 20) {
  if (key === 'volume') return volume
  if (key === 'level') return p.level
  if (key === 'time') return timeSteps.indexOf(p.time)
  if (key === 'gain') return gains.indexOf(p.gain)
  return p[key[0] as Channel][key.slice(2) as Dial]
}
export function format(key: Key, v: number) {
  if (key === 'time') return time(timeSteps[v])
  if (key === 'gain') return `${gains[v]} u`
  const d = spec(key)
  return d.unit === 'Hz' ? hz(v) : `${round(v)}${d.unit}`
}
export function position(key: Key, v: number) {
  const { min, max } = spec(key)
  return spec(key).unit === 'Hz' ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min)
}
export function normal(key: Key, u: number) {
  const { min, max, step, unit } = spec(key)
  const v = clamp(u, 0, 1)
  if (unit === 'Hz') return round(min * (max / min) ** v, 2)
  return round(step * Math.round((min + (max - min) * v) / step))
}
export const sensitivity = ['Fine', 'Normal', 'Coarse'] as const
export type Sensitivity = (typeof sensitivity)[number]
export function dialTravel(key: Key, speed: Sensitivity, shift: boolean) {
  // CSS pixels, independent of camera projection and backing-store resolution.
  // A frequency octave takes 160 px by default; phase keeps its calibrated 2°/px.
  const normal = spec(key).unit === 'Hz' ? 160 * Math.log2(20000 / 0.1) : 180
  return normal * (speed === 'Fine' ? 5 : speed === 'Coarse' ? 0.25 : 1) * (shift ? 10 : 1)
}
export function adjust(p: Patch, key: Key, v: number): Patch {
  const { min, max } = spec(key)
  v = clamp(v, min, max)
  if (key === 'time') return { ...p, time: timeSteps[Math.round(v)] }
  if (key === 'gain') return { ...p, gain: gains[Math.round(v)] }
  if (key === 'level') return { ...p, level: v }
  if (key === 'volume') return p
  const c = key[0] as Channel
  return { ...p, [c]: { ...p[c], [key.slice(2)]: v } }
}
