import { hz, round, time, type Patch } from './state'
import { tau, terms } from './dsp/engine'
import type { View } from './displays'
import type { Reading } from './lessons'
import { spectrumBand } from './ranges'

export const pathName = (p: Patch) => (p.filter === 'Bypass' ? p.mix : `${p.filter}(${p.mix})`)
export function signalLabel(v: Pick<View, 'run' | 'tracePin'>) {
  if (v.run) return 'Live signal'
  if (v.tracePin === 'period') return 'Marked trace'
  return v.tracePin === 'capture' ? 'Captured trace' : 'Paused preview'
}
const degrees = (a: number) => `${round(((a % 360) + 360) % 360, 1)}°`
export function phasors(p: Patch, angle: number) {
  const a = p.a.enabled ? p.a.peak : 0,
    b = p.b.enabled ? p.b.peak : 0
  const alpha = p.a.phase + angle,
    beta = p.b.phase + (angle * p.b.hz) / p.a.hz
  const phi = (alpha * tau) / 360,
    psi = (beta * tau) / 360
  const x = a * Math.cos(phi) + b * Math.cos(psi),
    y = a * Math.sin(phi) + b * Math.sin(psi)
  const magnitude = Math.hypot(x, y)
  return {
    a,
    b,
    alpha,
    beta,
    phi,
    psi,
    magnitude,
    phase: magnitude < 1e-9 ? '—' : degrees((Math.atan2(y, x) * 360) / tau),
  }
}
export function matchesSum(p: Patch) {
  return (
    p.mix === 'A+B' &&
    p.filter === 'Bypass' &&
    p.a.hz === p.b.hz &&
    [p.a, p.b].every((s) => s.enabled && s.shape === 'Sine' && !s.offset)
  )
}
export function compatibleSum(p: Patch): Patch {
  const signal = (s: Patch['a']) => ({ ...s, enabled: true, shape: 'Sine' as const, hz: p.a.hz, offset: 0 })
  return { ...p, mix: 'A+B', filter: 'Bypass', a: signal(p.a), b: signal(p.b) }
}

// One annotation model for the CRT, PNG and the readable workspace legend.
export function axes(v: View, r: Reading, elapsed: number) {
  const { p, angle, rotation, speed } = v
  const wave = pathName(p)
  const signal = signalLabel(v),
    demo = 'Mathematical demonstration'
  const phase = (((p.a.phase + angle) % 360) + 360) % 360
  const rad = (phase * tau) / 360
  const clock = speed && v.run ? `Preview ${round(speed * 90)}°/s` : 'Preview held'
  switch (p.plot) {
    case 'Scope':
      return {
        kind: signal,
        drawing: wave,
        top: `${!v.run ? signal.toUpperCase() : r.locked || p.mode === 'Auto' ? 'LIVE' : 'HOLD'} · ${wave}`,
        status: r.locked
          ? `TRIG ${p.edge === 'Rising' ? '↑' : '↓'} ${p.trigger.toUpperCase()}`
          : p.mode === 'Auto'
            ? v.run
              ? 'FREE RUN'
              : 'UNTRIGGERED'
            : r.trigger
              ? 'WAIT · HELD TRACE'
              : 'WAIT · PREVIEW',
        bottom: [`${time(p.time)}/div`, `${p.gain} u/div`, `P-P ${r.stats.pp.toFixed(3)} u`],
      }
    case 'XY': {
      const common =
        p.a.hz === p.b.hz &&
        [p.a, p.b].every((s) => s.enabled && s.peak > 0 && ['Sine', 'Cosine'].includes(s.shape))
      const offset = (s: Patch['a']) => s.phase + (s.shape === 'Cosine' ? 90 : 0)
      return {
        kind: 'Comparison',
        drawing: 'A vs B',
        top: 'XY · COMPARE A vs B',
        status: `Signal ${wave}`,
        bottom: [
          `A → ±${10 * p.gain} u`,
          `B ↑ ±${4 * p.gain} u · 1:1`,
          common ? `Δφ ${degrees(offset(p.b) - offset(p.a))}` : 'Equal scale',
        ],
      }
    }
    case 'Unit circle':
      return {
        kind: demo,
        drawing: '(cos θ, sin θ)',
        top: 'UNIT CIRCLE · DEMO',
        status: clock,
        bottom: [
          `${degrees(phase)} · ${round(rad)} rad`,
          `cos ${round(Math.cos(rad))}`,
          `sin ${round(Math.sin(rad))}`,
        ],
      }
    case 'Phasors': {
      const q = phasors(p, angle)
      return {
        kind: demo,
        drawing: 'A+B (sines)',
        top: 'PHASORS · DEMO A+B',
        status: p.a.hz === p.b.hz ? clock : 'Rotating reference',
        bottom: [
          `A ${q.a} u ∠${degrees(q.alpha)}`,
          `B ${q.b} u ∠${degrees(q.beta)}`,
          `Σ ${round(q.magnitude)} u ∠${q.phase}`,
        ],
      }
    }
    case 'Helix':
      return {
        kind: demo,
        drawing: 'Sine projection of A',
        top: `HELIX · DEMO · t → ${time(3 / p.a.hz)}`,
        status: clock,
        bottom: [`T ${time(1 / p.a.hz)}`, `ω ${round(tau * p.a.hz, 1)} rad/s`, `View ${rotation}°`],
      }
    case 'Harmonic stack': {
      const n = terms(p.a, r.fs),
        k = Math.max(1, 2 * Math.min(9, n) - 1)
      let sum = 0
      for (let i = 1; i < 2 * n; i += 2) sum += Math.sin(rad * i) / i
      return {
        kind: demo,
        drawing: '(4/π) Σ sin(kθ)/k',
        top: `ODD SERIES · DEMO · ${Math.min(n, 9)} drawn / ${n} summed`,
        status: clock,
        bottom: [
          n ? `k=${k} · ${hz(k * p.a.hz)}` : 'No terms',
          n ? `4/(${k}π) = ${round(4 / (k * Math.PI))}` : 'Above Nyquist',
          `Σ ${round((sum * 4) / Math.PI)} u`,
        ],
      }
    }
    case 'Spectrogram':
    case 'Waterfall': {
      const { lo, hi, log } = spectrumBand(p, r)
      const range = `${hz(lo)}–${hz(hi)}${log ? ' log' : ''}`
      return {
        kind: signal,
        drawing: wave,
        top: `${p.plot.toUpperCase()} · ${wave}`,
        status: v.run ? 'LIVE' : signal.toUpperCase(),
        bottom:
          p.plot === 'Spectrogram'
            ? [`t → ${time(elapsed)}`, `↑ ${range}`, '−85…0 dB']
            : [`→ ${range}`, '↑ −85…0 dB', `Newer ↘ ${time(elapsed)}`],
      }
    }
  }
}
