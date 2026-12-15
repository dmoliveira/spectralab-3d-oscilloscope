import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Ban, Check, RotateCcw } from 'lucide-preact'
import { finishes, finishesByName, original, rooms, stickers, type Finish, type Sticker } from './appearance'
import { printSticker } from './stickers'
import { lab as m } from './lab'
import { Meter } from './meter'

function Miniature({ finish: f }: { finish: Finish }) {
  return (
    <svg class="miniature" viewBox="0 0 92 48" aria-hidden="true">
      <rect x="6" y="2" width="80" height="44" rx="4" fill={f.shell} />
      <rect x="6" y="5" width="80" height="40" rx="3" fill={f.trim} />
      <rect x="8" y="5" width="76" height="39" rx="2" fill={f.face[1]} />
      <path stroke={f.accent} d="M12 9h14" />
      <path stroke="#d75930" d="M75 9h5" />
      <rect x="12" y="13" width="33" height="19" rx="1.8" fill="#0b2321" />
      <path stroke="#7bdbaa" fill="none" d="M14 23q4 -12 8 0t8 0t8 0t5 0" />
      <rect x="47" y="13" width="19" height="19" rx="1.8" fill="#231e11" />
      <path stroke="#fabb59" fill="none" d="M49 28h5l2 -12 2 12h6" />
      {[73, 79].map((x) => (
        <circle key={x} cx={x} cy="18" r="2.8" fill={f.keys} stroke="#292c32" />
      ))}
      {[16, 27, 38, 49, 60, 76].map((x) => (
        <circle key={x} cx={x} cy="38" r="3" fill="#161b1f" />
      ))}
    </svg>
  )
}

function Badge({ id }: { id: Sticker }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (id !== 'None') ref.current?.getContext('2d')?.drawImage(printSticker(id), 0, 0, 96, 96)
  }, [id])
  return id === 'None' ? <Ban /> : <canvas ref={ref} width="96" height="96" />
}

export function Customise() {
  const { look } = m
  const [side, setSide] = useState<'front' | 'rear'>(m.camera === 'Rear' ? 'rear' : 'front')
  const view = (place: typeof side) => {
    setSide(place)
    if (!m.fallback) m.move(place === 'front' ? 'Front' : 'Rear')
  }
  return (
    <>
      <div class="spread">
        <b>Instrument skin</b>
        <button class="link" onClick={() => m.customise(original)}>
          <RotateCcw /> Reset style
        </button>
      </div>
      {m.fallback && <small>Skins and stickers appear when the 3D view is available.</small>}
      <div class="swatches">
        {finishes.map((name) => (
          <button key={name} aria-pressed={look.finish === name} onClick={() => m.customise({ finish: name })}>
            <Miniature finish={finishesByName[name]} />
            {name}
          </button>
        ))}
      </div>
      <b>Background</b>
      <div class="swatches">
        {rooms.map((room) => (
          <button key={room} aria-pressed={look.room === room} onClick={() => m.customise({ room })}>
            <span data-room={room}>{look.room === room && <Check />}</span>
            {room}
          </button>
        ))}
      </div>
      <div class="spread">
        <b>Case stickers</b>
        <div class="tabs">
          <button aria-pressed={side === 'front'} onClick={() => view('front')}>
            Front
          </button>
          <button aria-pressed={side === 'rear'} onClick={() => view('rear')}>
            Rear
          </button>
        </div>
      </div>
      <div class="badges">
        {stickers.map((id) => (
          <button
            key={id}
            aria-label={`${side} sticker: ${id}`}
            title={id}
            aria-pressed={look[side] === id}
            onClick={() => {
              const visible =
                side === 'rear' ? m.camera === 'Rear' : ['Bench view', 'Orbit', 'Front'].includes(m.camera)
              if (m.customCamera || !visible) view(side)
              m.customise({ [side]: id })
            }}
          >
            <Badge id={id} />
          </button>
        ))}
      </div>
      <h3>Bench effects</h3>
      <label class="pair">
        Pocket RMS meter
        <input type="checkbox" checked={look.meter} onChange={() => m.customise({ meter: !look.meter })} />
      </label>
      {m.mobile && look.meter && <Meter />}
      <label class="pair">
        Mechanical sounds
        <input type="checkbox" checked={m.foley.enabled} onChange={() => void m.toggleSounds()} />
      </label>
      {m.foley.enabled && (
        <label class="pair">
          Clicks · {look.volume}%
          <input
            aria-label="Mechanical volume"
            type="range"
            value={look.volume}
            onInput={(e) => m.customise({ volume: e.currentTarget.valueAsNumber })}
          />
        </label>
      )}
      <label class="pair">
        CRT grain · {Math.round(look.noise * 100)}%
        <input
          aria-label="CRT grain"
          type="range"
          disabled={m.fx.clean}
          value={Math.round(look.noise * 100)}
          onInput={(e) => m.customise({ noise: e.currentTarget.valueAsNumber / 100 })}
        />
      </label>
      <label class="pair">
        Clean precision mode
        <input
          type="checkbox"
          checked={m.fx.clean}
          onChange={() => {
            m.fx.clean = !m.fx.clean
            m.paint()
          }}
        />
      </label>
      <button data-cue onClick={() => m.button('power')}>
        {m.power ? 'Switch to standby' : 'Switch on'}
      </button>
      <small>
        Style is saved on this device. Mechanical sounds start off each visit and play independently of the
        signal monitor. These effects never enter sample captures.
      </small>
    </>
  )
}
