import { idealSampling, tau, terms } from './dsp/engine'
import { type Channel, initial, type Patch, round, type Source, time } from './state'

type Settings = Omit<Partial<Patch>, 'a' | 'b'> & { a: Partial<Source>; b?: Partial<Source> }

// Each example starts from a complete instrument patch, independent of the previous example.
function equation(name: string, formula: string, hint: string, { a, b, ...settings }: Settings) {
  const p = initial()
  const patch: Patch = {
    ...p,
    ...settings,
    a: { ...p.a, ...a },
    b: { ...p.b, enabled: !!b, ...b },
  }
  return { name, formula, hint, patch }
}

export const equations = [
  equation(
    'Unit circle',
    '(cos θ, sin θ)',
    'At 45° the two projections match. Advance the angle and compare x = cos θ with y = sin θ.',
    { plot: 'Unit circle', a: { hz: 100, peak: 1, phase: 45 }, gain: 0.5, time: 0.002 },
  ),
  equation(
    'Sine helix',
    '(θ, cos θ, sin θ)',
    'Rotate to 0° for a side view. Three turns of the helix trace three sine cycles.',
    { plot: 'Helix', a: { hz: 200, peak: 0.5 }, time: 0.001 },
  ),
  equation(
    'Sine vs cosine',
    'sin θ − cos θ',
    'A and B are a quarter turn apart. Advance A phase to 90° and watch the difference vanish.',
    { a: { hz: 100 }, b: { hz: 100, shape: 'Cosine' }, mix: 'A−B', time: 0.002 },
  ),
  equation(
    'Phasor sum',
    'sin θ + sin(θ+φ)',
    'The two arrows add head to tail. Turn B phase from 90° to 180° to cancel the sum.',
    { plot: 'Phasors', a: { hz: 220 }, b: { hz: 220, phase: 90 }, mix: 'A+B', time: 0.001 },
  ),
  equation(
    'Lissajous 2:3',
    'sin 2θ, sin 3θ',
    'A draws two horizontal cycles while B draws three vertical cycles. Change B phase to reshape the loops.',
    { plot: 'XY', a: { hz: 200 }, b: { hz: 300 }, mix: 'A+B', time: 0.001, gain: 0.2 },
  ),
  equation(
    'Beats',
    'sin α + sin β',
    'The envelope swells twice a second: 222 − 220 = 2 Hz. Look for two maxima across the one-second trace.',
    { a: { hz: 220 }, b: { hz: 222 }, mix: 'A+B', time: 0.1, size: 65536, span: 500 },
  ),
  equation(
    'Ring modulation',
    'sin α × sin β',
    'Multiplying 300 Hz by 100 Hz gives two peaks: their difference at 200 Hz and sum at 400 Hz.',
    { a: { hz: 300, peak: 0.8 }, b: { hz: 100, peak: 0.8 }, mix: 'A×B', time: 0.002, span: 500 },
  ),
  equation(
    'Fourier square',
    '(4/π) Σ sin(kθ)/k',
    'Start with five odd harmonics. Increase the term count and watch the corners sharpen on the front trace.',
    {
      plot: 'Harmonic stack',
      a: { shape: 'Fourier square', hz: 50, peak: 1, terms: 5 },
      time: 0.005,
      gain: 0.5,
      span: 2000,
    },
  ),
  equation(
    'Linear chirp',
    'sin(at + bt²)',
    'Follow the rising line from 200 to 1800 Hz. The sweep repeats every two seconds.',
    {
      plot: 'Spectrogram',
      a: { shape: 'Chirp', hz: 200, endHz: 1800, seconds: 2 },
      size: 2048,
      span: 2000,
      time: 0.002,
    },
  ),
  equation(
    'Pulse train',
    'Duty = ¼',
    'Each pulse is high for a quarter cycle. Look for gaps at every fourth harmonic in the waterfall.',
    { plot: 'Waterfall', a: { shape: 'Pulse', hz: 125, duty: 25 }, size: 4096, span: 2000, time: 0.002 },
  ),
]

// Keep familiar angles exact (90° → π/2), including when the dial accepts fractional degrees.
function phaseTerm(degrees: number) {
  if (degrees % 360 === 0) return ''
  const unit = [180, 90, 60, 45, 30, 15].find((n) => degrees % n === 0) ?? 1
  return ` + ${degrees === unit ? '' : degrees / unit}π${unit === 180 ? '' : `/${180 / unit}`}`
}

export function sourceEquation(p: Patch, channel: Channel, fs: number): string[] {
  const s = p[channel],
    label = channel.toUpperCase()
  if (!s.enabled) return [`${label} = 0 · off`]
  if (!s.peak) return [`${label} = ${s.offset} · DC`]

  const offset = s.offset ? ` ${s.offset < 0 ? '−' : '+'} ${Math.abs(s.offset)}` : ''
  const signal = (wave: string, corrected = false) =>
    `${label} ${corrected ? '≈' : '='} ${s.peak === 1 ? '' : `${s.peak} `}${wave}${offset}`
  const phase = phaseTerm(s.phase)
  const theta = `2π × ${s.hz}t${phase}`
  const period = `T = ${time(1 / s.hz)} · ω = ${round(tau * s.hz, 2)} rad/s`

  switch (s.shape) {
    case 'Sine':
    case 'Cosine':
      return [signal(`${s.shape === 'Sine' ? 'sin' : 'cos'}(${theta})`), period]
    case 'White noise':
      return [signal('ξ[n]'), `White noise · −1 ≤ ξ < 1 · seed ${s.seed}`]
    case 'Chirp':
      return [
        signal(`sin(2π ∫₀ᵗ f(u) du${phase})`),
        `Linear sweep: ${s.hz} → ${s.endHz} Hz`,
        `Repeats every ${time(Math.round(s.seconds * fs) / fs)} with continuous phase`,
      ]
    case 'Fourier square': {
      const n = terms(s, fs)
      if (!n) return [`${label} = ${s.offset} · no terms below Nyquist`]
      return [
        signal('(4/π) Σ sin(kθ)/k'),
        `θ = ${theta}`,
        `Odd k from 1 to ${2 * n - 1} · ${n} of ${s.terms} below Nyquist`,
        period,
      ]
    }
    default: {
      const u = `u = (${s.hz}t${s.phase % 360 ? ` + ${s.phase}/360` : ''}) mod 1`
      const wave = s.shape === 'Saw' ? '(2u − 1)' : s.shape === 'Triangle' ? '(1 − 4|u − ½|)' : 'q(u)'
      const corrected = !idealSampling(p)
      const lines = [signal(wave, corrected), u]
      if (s.shape === 'Pulse' || s.shape === 'Square')
        lines.push(`q = +1 for u < ${s.shape === 'Pulse' ? s.duty : 50}%, else −1`)
      if (corrected) lines.push('Edge correction applied to samples')
      return [...lines, period]
    }
  }
}
