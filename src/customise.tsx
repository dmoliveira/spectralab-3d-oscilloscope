import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Check, Minus, Move, Plus, RotateCcw, RotateCw, Sticker as StickerIcon, Trash2 } from 'lucide-preact'
import {
  bounds,
  classics,
  finishes,
  finishesByName,
  maxSize,
  minSize,
  original,
  place,
  portraits,
  positionSticker,
  rooms,
  sides,
  stickerLimit,
  type Finish,
  type Placement,
  type Side,
  type Sticker,
} from './appearance'
import { clamp } from './state'
import { loadPortraits, printSticker } from './stickers'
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
    const print = printSticker(id)
    const c = ref.current?.getContext('2d')
    if (print && c) c.drawImage(print, 0, 0, 192, 192)
  }, [id])
  return <canvas ref={ref} width="192" height="192" />
}

function StickerTools({ print, change }: { print: Placement; change: (p: Placement) => void }) {
  const { w, h } = bounds(print.side)
  const adjust = (key: 'size' | 'angle' | 'x' | 'y', value: number) =>
    change(positionSticker({ ...print, [key]: value }))
  return (
    <>
      {(['size', 'angle'] as const).map((key) => {
        const size = key === 'size'
        const value = print[key]
        const step = (delta: number) =>
          adjust(
            key,
            size ? clamp(value + delta * 8, minSize, maxSize) : ((value + delta * 15 + 540) % 360) - 180,
          )
        return (
          <div class="print-slider" key={key}>
            <label for={`print-${key}`}>
              {size ? 'Size' : 'Rotation'}
              <b>
                {value}
                {size ? '%' : '°'}
              </b>
            </label>
            <button
              aria-label={size ? 'Decrease sticker size' : 'Rotate sticker left'}
              disabled={size && value === minSize}
              onClick={() => step(-1)}
            >
              {size ? <Minus /> : <RotateCcw />}
            </button>
            <input
              type="range"
              id={`print-${key}`}
              aria-label={size ? 'Sticker size' : 'Sticker rotation'}
              min={size ? minSize : -180}
              max={size ? maxSize : 180}
              value={value}
              onInput={(e) => adjust(key, e.currentTarget.valueAsNumber)}
            />
            <button
              aria-label={size ? 'Increase sticker size' : 'Rotate sticker right'}
              disabled={size && value === maxSize}
              onClick={() => step(1)}
            >
              {size ? <Plus /> : <RotateCw />}
            </button>
          </div>
        )
      })}
      <details class="print-position">
        <summary>
          <Move /> Position · {print.side}
        </summary>
        <label class="pair">
          Move to
          <select
            value={print.side}
            onChange={(e) => {
              const side = e.currentTarget.value as Side
              const { x, y } = place(print.design, side, m.look.stickers)
              change({ ...print, side, x, y })
              m.move(side)
            }}
          >
            {sides.map((side) => (
              <option key={side}>{side}</option>
            ))}
          </select>
        </label>
        {(['x', 'y'] as const).map((key) => (
          <label class="pair" key={key}>
            {key === 'x' ? 'Horizontal' : 'Vertical'}
            <input
              type="range"
              min={key === 'x' ? -w : -h}
              max={key === 'x' ? w : h}
              value={print[key]}
              onInput={(e) => adjust(key, e.currentTarget.valueAsNumber)}
            />
          </label>
        ))}
      </details>
    </>
  )
}

function showStickers() {
  document.querySelector('.sticker-book')?.scrollIntoView({ block: 'start' })
}
function StickerBook() {
  const bench = m.expanded || m.fallback ? undefined : m.bench
  const side = (m.customCamera && bench ? bench.facing() : sides.find((s) => s === m.camera)) ?? 'Front'
  const prints = m.look.stickers
  const [selected, select] = useState(-1)
  const current = prints[selected]
  const latest = prints.findLast((p) => p.side === side)
  const [ready, setReady] = useState(() => !!printSticker(portraits[0]))
  useLayoutEffect(() => {
    if (location.pathname.endsWith('/stickers.html')) showStickers()
  }, [])
  const change = (index: number, p: Placement) => {
    const list = m.look.stickers
    if (list[index] !== p) m.customise({ stickers: list.map((item, i) => (i === index ? p : item)) })
    if (selected !== index) {
      select(index)
      showStickers()
    }
  }
  useLayoutEffect(() => {
    if (!current && selected !== -1) select(-1)
    bench?.decals.edit({ selected, change })
    bench?.render()
  }, [bench, selected, prints.length])
  useLayoutEffect(
    () => () => {
      bench?.decals.edit()
      bench?.render()
    },
    [bench],
  )
  useEffect(() => {
    if (!ready)
      void loadPortraits().then(
        () => setReady(true),
        () => m.notice('Sticker sheet unavailable.'),
      )
  }, [ready])
  const full = prints.length >= stickerLimit
  const option = (id: Sticker, number?: number) => {
    const loading = number !== undefined && !ready
    return (
      <button
        key={id}
        aria-label={`${side.toLowerCase()} sticker: ${id}`}
        title={`Add ${id} to ${side}`}
        disabled={loading || full}
        aria-pressed={(current?.side === side ? current : latest)?.design === id}
        onClick={() => {
          if (
            m.expanded ||
            (bench && bench.zoom > 1.15) ||
            ['Main CRT', 'Spectrum', 'Controls'].includes(m.camera)
          )
            m.move(side)
          m.customise({ stickers: [...prints, place(id, side, prints)] })
          select(prints.length)
          showStickers()
        }}
      >
        {!loading && <Badge id={id} />}
        <span>
          {number !== undefined && <b>0{number} </b>}
          {id}
        </span>
      </button>
    )
  }
  return (
    <section class="sticker-book" aria-label="Case stickers">
      <div class="spread">
        <b>
          Case stickers{' '}
          <small>
            {prints.length} / {stickerLimit}
          </small>
        </b>
        {current && (
          <button class="link" onClick={() => select(-1)}>
            <Check /> Done
          </button>
        )}
      </div>
      <fieldset class="tabs" aria-label="View case side">
        {sides.map((s) => (
          <button key={s} aria-pressed={side === s} onClick={() => m.move(s)}>
            {s}
          </button>
        ))}
      </fieldset>
      {prints.length > 0 && (
        <div class="print-editor">
          <div class="print-choice">
            <select
              aria-label="Edit sticker"
              value={selected}
              onChange={(e) => {
                const i = Number(e.currentTarget.value)
                select(i)
                if (prints[i]) m.move(prints[i].side)
              }}
            >
              <option value={-1}>Edit a sticker…</option>
              {prints.map((p, i) => (
                <option key={i} value={i}>
                  {i + 1}. {p.design} · {p.side}
                </option>
              ))}
            </select>
            {current && (
              <button
                onClick={() => {
                  m.customise({ stickers: prints.filter((_, i) => i !== selected) })
                  select(-1)
                }}
              >
                <Trash2 /> Remove
              </button>
            )}
          </div>
          {current && <StickerTools print={current} change={(p) => change(selected, p)} />}
          {!m.fallback && (
            <small>
              {current
                ? 'Drag the sticker or tap the case to move it. Place it near an edge to wrap it.'
                : 'Select a sticker here or drag it on the case.'}{' '}
              Drag the bare case to orbit.
            </small>
          )}
        </div>
      )}
      <small>
        {full
          ? 'Remove a sticker to make room for another.'
          : `Choose a design to add it to the ${side.toLowerCase()}.`}
      </small>
      <div class="badges">{classics.map((id) => option(id))}</div>
      <div class="badges portraits">{portraits.map((id, i) => option(id, i + 1))}</div>
    </section>
  )
}

export function Customise() {
  const { look } = m
  return (
    <>
      <div class="spread">
        <b>Instrument skin</b>
        <button class="link" onClick={showStickers}>
          <StickerIcon /> Stickers
        </button>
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
      <StickerBook />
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
