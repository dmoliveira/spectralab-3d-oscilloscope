import { lab as m } from './lab'
import { hz, time } from './state'
import { pathName } from './axes'
import { learnEvents } from './learn'

// Linear 0–1 u movement. The separate numeric readout continues above full scale.
const scale = Array.from({ length: 21 }, (_, i) => (
  <g key={i} transform={`rotate(${i * 5 - 50} 65 74)`}>
    <path d={`M65 15v${i % 5 ? 4 : 8}`} stroke={i > 16 ? '#ad4025' : '#312d22'} strokeWidth={i % 5 ? 1 : 2} />
    {i % 5 === 0 && (
      <text x="65" y="12" textAnchor="middle">
        {i / 20}
      </text>
    )}
  </g>
))
export function Meter() {
  const r = m.power ? m.current : undefined
  const stats = r?.stats
  const rms = stats?.rms ?? 0
  return (
    <button
      class="meter"
      aria-label="Pocket meter · inspect measurements"
      onClick={() => m.toggle('Inspect')}
      title="Result RMS in normalised units · click to inspect"
      {...learnEvents('meter')}
    >
      <svg viewBox="0 0 130 54" role="img" aria-label="RMS, full scale 1 unit">
        <title>Result RMS</title>
        {scale}
        <path
          d="M65 74V14"
          stroke="#bf3523"
          strokeWidth="1.6"
          class="needle"
          style={{ transform: `rotate(${Math.min(1, rms) * 100 - 50}deg)` }}
        />
        <text x="65" y="45" textAnchor="middle">
          RMS
        </text>
      </svg>
      <span>
        {r && (
          <small>
            {pathName(m.p)} · {hz(r.fs)}
          </small>
        )}
        <small>{stats ? time(stats.seconds) : m.power ? '…' : 'STANDBY'}</small>
        <strong class={rms > 1 ? 'over' : ''}>{stats ? `${rms.toFixed(3)} u` : '—'}</strong>
      </span>
    </button>
  )
}
