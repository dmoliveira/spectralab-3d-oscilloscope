import { useState } from 'preact/hooks'
import { Minus, Plus, RotateCcw } from 'lucide-preact'
import { lab as m, type Section } from './lab'
import {
  clamp,
  display,
  filters,
  format,
  gains,
  hz,
  initial,
  mixes,
  plots,
  round,
  shapes,
  sizes,
  spec,
  time,
  timeSteps,
  value,
  windows,
  type Key,
  type Patch,
  type Channel,
} from './state'
import { terms } from './dsp/engine'
import { db } from './dsp/analysis'

export function Tabs<T extends string>({
  choices,
  active,
  select,
}: {
  choices: readonly T[]
  active: T
  select: (t: T) => void
}) {
  return (
    <div class="tabs">
      {choices.map((t) => (
        <button key={t} aria-pressed={t === active} onClick={() => select(t)}>
          {t}
        </button>
      ))}
    </div>
  )
}
export function Select<T extends string | number>({
  name,
  choices,
  current,
  change,
  show,
}: {
  name: string
  choices: readonly T[]
  current: T
  change: (t: T) => void
  show?: (t: T) => string
}) {
  return (
    <label class="pair">
      {name}
      <select value={String(current)} onChange={(e) => change(choices[e.currentTarget.selectedIndex])}>
        {choices.map((t) => (
          <option key={t} value={String(t)}>
            {show ? show(t) : t}
          </option>
        ))}
      </select>
    </label>
  )
}
export function NumberBox({
  name,
  n,
  set,
  min = 0,
  max = 20000,
  step = 0.01,
}: {
  name: string
  n: number
  set: (v: number) => void
  min?: number
  max?: number
  step?: number
}) {
  const [draft, edit] = useState<string>()
  return (
    <label class="pair">
      {name}
      <input
        type="number"
        value={draft ?? n}
        min={min}
        max={max}
        step={step}
        onInput={(e) => {
          edit(e.currentTarget.value)
          const v = e.currentTarget.valueAsNumber
          if (Number.isFinite(v) && v >= min && v <= max) set(v)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        onBlur={(e) => {
          const v = e.currentTarget.valueAsNumber
          if (!Number.isFinite(v) || v < min || v > max) m.notice(`Enter ${min} to ${max}.`)
          edit(undefined)
        }}
      />
    </label>
  )
}
function Range({
  name,
  min = 0,
  max = 1,
  step = 0.05,
  n,
  set,
}: {
  name: string
  n: number
  min?: number
  max?: number
  step?: number
  set: (v: number) => void
}) {
  return (
    <label class="pair">
      {name}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={n}
        onInput={(e) => set(e.currentTarget.valueAsNumber)}
      />
    </label>
  )
}
function Toggle({ name, on, set }: { name: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label class="pair">
      {name}
      <input type="checkbox" checked={on} onChange={() => set(!on)} />
    </label>
  )
}
const change = (p: Partial<Patch>) => m.change({ ...m.p, ...p })
export function Dial({ id }: { id: Key }) {
  const d = spec(id),
    v = value(m.p, id, m.volume)
  const [draft, edit] = useState<string>()
  const exact = (s: string) => {
    const match = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*(khz|hz|°|deg|%|s)?$/i.exec(s.trim())
    const suffix = match?.[2]?.toLowerCase()
    const n = Number(match?.[1]) * (suffix === 'khz' ? 1000 : 1)
    if (
      !match ||
      (suffix &&
        suffix !== d.unit.toLowerCase() &&
        !(d.unit === 'Hz' && suffix === 'khz') &&
        !(suffix === 'deg' && d.unit === '°')) ||
      !Number.isFinite(n) ||
      n < d.min ||
      n > d.max
    ) {
      m.notice(`${d.name}: enter ${d.min} to ${d.max} ${d.unit}.`)
    } else m.dial(id, n)
    edit(undefined)
  }
  return (
    <div class={`dial ${m.selected === id ? 'selected' : ''}`} title={d.help}>
      <div class="row">
        <label for={`entry-${id}`}>{d.name}</label>
        <input
          id={`entry-${id}`}
          aria-label={`${d.name} exact`}
          inputMode="decimal"
          value={draft ?? String(v)}
          onFocus={(e) => e.currentTarget.select()}
          onInput={(e) => edit(e.currentTarget.value)}
          onBlur={() => {
            if (draft !== undefined) exact(draft)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              edit(undefined)
              m.nudge(id, e.key === 'ArrowUp' ? 1 : -1)
            }
          }}
        />
        <small>{d.unit}</small>
        <button class="mini" aria-label={`Reset ${d.name}`} onClick={() => m.dial(id, d.initial)}>
          <RotateCcw />
        </button>
      </div>
      <div class="row">
        <button class="mini" aria-label={`Decrease ${d.name}`} onClick={() => m.nudge(id, -1)}>
          <Minus />
        </button>
        <input
          aria-label={d.name}
          aria-valuetext={format(id, v)}
          type="range"
          min={0}
          max={10000}
          step={1}
          value={m.fraction(id) * 10000}
          onPointerDown={() => m.begin()}
          onPointerUp={() => m.end()}
          onPointerCancel={() => m.end(true)}
          onBlur={() => m.end()}
          onKeyDown={(e) => {
            const delta: Record<string, number> = {
              ArrowUp: 1,
              ArrowRight: 1,
              ArrowLeft: -1,
              ArrowDown: -1,
              PageUp: 10,
              PageDown: -10,
            }
            if (delta[e.key]) {
              e.preventDefault()
              m.nudge(id, delta[e.key])
            }
            if (e.key === 'Enter') document.getElementById(`entry-${id}`)?.focus()
          }}
          onWheel={(e) => {
            if (e.currentTarget === document.activeElement) {
              e.preventDefault()
              m.nudge(id, -Math.sign(e.deltaY))
            }
          }}
          onInput={(e) => m.slider(id, e.currentTarget.valueAsNumber / 10000)}
        />
        <button class="mini" aria-label={`Increase ${d.name}`} onClick={() => m.nudge(id, 1)}>
          <Plus />
        </button>
      </div>
    </div>
  )
}
export function TermControl() {
  const s = m.p.a
  return (
    <>
      <Select
        name="Odd terms"
        choices={[1, 3, 5, 10, 50, 100]}
        current={s.terms}
        change={(terms) => change({ a: { ...s, terms } })}
      />
      <small>
        {terms(s, m.frame?.fs ?? 48000)} of {s.terms} below Nyquist
      </small>
    </>
  )
}
function Source({ ch }: { ch: Channel }) {
  const s = m.p[ch],
    name = ch.toUpperCase()
  return (
    <>
      <div class="row">
        <button aria-pressed={s.enabled} onClick={() => m.button(ch)}>
          {name} {s.enabled ? 'on' : 'off'}
        </button>
        <button onClick={() => change({ [ch]: { ...s, enabled: true }, mix: ch === 'a' ? 'A' : 'B' })}>
          Solo {name}
        </button>
        <button onClick={() => change({ [ch]: initial()[ch] })}>Reset {name}</button>
      </div>
      <Select
        name="Waveform"
        choices={shapes}
        current={s.shape}
        change={(shape) => change({ [ch]: { ...s, shape, ...(shape === 'Chirp' ? { hz: 220 } : {}) } })}
      />
      {s.shape === 'Fourier square' && (
        <Select
          name="Odd terms"
          choices={[1, 3, 5, 10, 50, 100]}
          current={s.terms}
          change={(terms) => change({ [ch]: { ...s, terms } })}
        />
      )}
      {s.shape !== 'White noise' && <Dial id={`${ch}.hz`} />}
      {s.shape === 'Chirp' && (
        <>
          <Dial id={`${ch}.endHz`} />
          <Dial id={`${ch}.seconds`} />
          <button onClick={() => m.send(true)}>Restart sweep</button>
        </>
      )}
      <Dial id={`${ch}.peak`} />
      {s.shape !== 'White noise' && <Dial id={`${ch}.phase`} />}
      <Dial id={`${ch}.offset`} />
      {s.shape === 'Pulse' && <Dial id={`${ch}.duty`} />}
      <Toggle name="Ideal sampled" on={m.p.ideal} set={(ideal) => change({ ideal })} />
      <small>
        {m.p.ideal
          ? 'Discontinuities may alias.'
          : 'Band-limited edge correction on pulse, saw, square and triangle.'}
      </small>
    </>
  )
}
export function Controls() {
  const { p, fx, section } = m
  const effect = (update: Partial<typeof fx>) => {
    m.fx = { ...m.fx, ...update }
    m.paint()
  }
  return (
    <>
      <Tabs
        choices={['A', 'B', 'Scope', 'FFT', 'Display'] as Section[]}
        active={section}
        select={(t) => {
          m.section = t
          m.selected = undefined
          m.refresh()
        }}
      />
      <Select name="Combine" choices={mixes} current={p.mix} change={(mix) => change({ mix })} />
      {(section === 'A' || section === 'B') && <Source ch={section === 'A' ? 'a' : 'b'} />}
      {section === 'Scope' && (
        <>
          <Select name="View" choices={plots} current={p.plot} change={(plot) => change({ plot })} />
          <Select
            name="Time / div"
            choices={timeSteps}
            current={p.time}
            show={time}
            change={(time) => change({ time })}
          />
          <Select name="Units / div" choices={gains} current={p.gain} change={(gain) => change({ gain })} />
          <NumberBox name="Vertical centre" min={-4} max={4} n={p.pan} set={(pan) => change({ pan })} />
          <button
            onClick={() => {
              const peak = m.current?.stats.peak ?? 1
              const target = 1 / (p.a.hz * 4)
              change({
                gain: gains.find((g) => g * 3.6 >= peak) ?? 5,
                pan: 0,
                time: timeSteps.find((t) => t >= target) ?? 1,
              })
            }}
          >
            Auto fit
          </button>
          <h3>Trigger</h3>
          <Select
            name="Source"
            choices={['a', 'b', 'result'] as const}
            current={p.trigger}
            show={(s) => s.toUpperCase()}
            change={(trigger) => change({ trigger })}
          />
          <Select
            name="Edge"
            choices={['Rising', 'Falling'] as const}
            current={p.edge}
            change={(edge) => change({ edge })}
          />
          <Select
            name="Mode"
            choices={['Auto', 'Normal', 'Single'] as const}
            current={p.mode}
            change={(mode) => change({ mode })}
          />
          <Dial id="level" />
          <NumberBox name="Holdoff (s)" n={p.holdoff} max={1} set={(holdoff) => change({ holdoff })} />
          <h3>Signal path</h3>
          <Select name="Filter" choices={filters} current={p.filter} change={(filter) => change({ filter })} />
          {p.filter !== 'Bypass' && (
            <>
              <NumberBox name="Cutoff (Hz)" min={1} n={p.cut} set={(cut) => change({ cut })} />
              <NumberBox name="Q" min={0.1} max={40} n={p.q} set={(q) => change({ q })} />
            </>
          )}
        </>
      )}
      {section === 'FFT' && (
        <>
          <Select
            name="Teaching sampler"
            choices={[0, 1000, 2000]}
            show={(n) => (n ? hz(n) : 'Off')}
            current={p.sampler}
            change={(sampler) => {
              m.silence()
              change({ sampler })
            }}
          />
          {!p.sampler && (
            <>
              <Select name="FFT length" choices={sizes} current={p.size} change={(size) => change({ size })} />
              <Select
                name="Window"
                choices={windows}
                current={p.window}
                change={(window) => change({ window })}
              />
            </>
          )}
          <Select
            name="Upper limit"
            choices={[500, 1000, 2000, 5000, 10000, 24000]}
            show={hz}
            current={p.span}
            change={(span) => change({ span })}
          />
          <Select
            name="Scale"
            choices={['dB', 'Peak', 'PSD'] as const}
            current={p.scale}
            change={(scale) => change({ scale })}
          />
          <Toggle name="Log frequency" on={p.log} set={(log) => change({ log })} />
          {p.scale !== 'PSD' && <Toggle name="Peak hold" on={fx.hold} set={(hold) => effect({ hold })} />}
          <SpectrumInfo />
        </>
      )}
      {section === 'Display' && (
        <>
          <Dial id="volume" />
          <button onClick={() => m.button('power')}>{m.power ? 'Standby' : 'Power on'}</button>
          <Toggle name="Clean precision mode" on={fx.clean} set={(clean) => effect({ clean })} />
          <Toggle name="Grid" on={fx.grid} set={(grid) => effect({ grid })} />
          <Range
            name="Intensity"
            n={fx.intensity}
            min={0.35}
            max={1.2}
            set={(intensity) => effect({ intensity })}
          />
          <Range name="Focus" n={fx.focus} min={0.2} max={2} set={(focus) => effect({ focus })} />
          <Range name="Persistence" n={fx.persistence} set={(persistence) => effect({ persistence })} />
          <button onClick={() => effect(display)}>Reset display</button>
        </>
      )}
      <div class="row wrap">
        <button disabled={!m.history.length} onClick={() => m.undo()}>
          Undo
        </button>
        <button disabled={!m.future.length} onClick={() => m.undo(true)}>
          Redo
        </button>
        <button onClick={() => m.open('Inspect')}>Inspect</button>
      </div>
    </>
  )
}
export function Marks({ bins = false }: { bins?: boolean }) {
  const span = m.p.time * 10
  return (
    <>
      {m.marks.map((n, i) => (
        <NumberBox
          key={i}
          name={`${bins ? 'Peak' : 'Cursor'} ${i + 1} (${bins ? 'Hz' : 's'})`}
          n={n}
          max={bins ? 24000 : span}
          step={bins ? 1 : Math.min(0.01, span / 200)}
          set={(v) => m.setMark(i, v)}
        />
      ))}
      {!bins && <CursorInfo />}
    </>
  )
}
function CursorInfo() {
  const r = m.current
  if (!r) return null
  const [a, b] = m.marks.map((t) => clamp(Math.round(t * r.fs + r.offset), 0, r.data.result.length - 1))
  const dt = (b - a) / r.fs
  return (
    <div class="reading">
      Δt {time(dt)} · {dt ? hz(Math.abs(1 / dt)) : '—'} · Δy {round(r.data.result[b] - r.data.result[a])}
    </div>
  )
}
function SpectrumInfo() {
  const r = m.current,
    p = m.p
  if (!r) return null
  return (
    <>
      <p class="reading">
        {hz(r.fs)} · {r.fft.n} samples
        <br />
        {time(r.fft.n / r.fs)} · Δf {round(r.fft.df, 5)} Hz
        <br />
        {p.sampler ? 'Rectangular DFT' : p.window} · hop {r.fft.n / 2}
      </p>
      <small>
        Bin centres may differ from the generator. A longer observation narrows the spacing.{' '}
        {p.scale === 'PSD' ? 'PSD: dB relative to 1 u²/Hz.' : 'dB relative to unit peak.'}
      </small>
      {p.log && <p>DC: {round(r.fft.bins[0], 5)} u</p>}
    </>
  )
}
export function Inspect() {
  const r = m.current
  const [bin, set] = useState(0)
  if (!r) return <p>Acquiring…</p>
  const { stats: s, fft: f } = r,
    i = clamp(Math.round(bin), 0, f.bins.length - 1)
  return (
    <>
      <div class="row">
        <button onClick={() => m.running(!m.run)}>{m.run ? 'Pause' : 'Run'}</button>
        <button onClick={() => m.step()}>Step one sample</button>
      </div>
      <small>
        Epoch {r.epoch} · Sample {r.index.toLocaleString()} · {r.locked ? 'Triggered' : 'Free / waiting'}
      </small>
      <h3>
        {m.p.mix} · {time(s.seconds)} interval
      </h3>
      <div class="metrics">
        {Object.entries({
          Peak: s.peak,
          'Peak-peak': s.pp,
          Mean: s.mean,
          RMS: s.rms,
          'AC RMS': s.ac,
          'Crossings (Hz)': s.hz,
        }).map(([k, n]) => (
          <div key={k}>
            {k}
            <strong>{n === null ? '—' : round(n, 5)}</strong>
          </div>
        ))}
      </div>
      <small>Partial cycles can bias mean and RMS. Crossing rate describes a single tone best.</small>
      <h3>Time cursors</h3>
      <Marks />
      <h3>Spectrum</h3>
      <SpectrumInfo />
      <NumberBox name="Bin cursor" step={1} n={i} max={f.bins.length - 1} set={set} />
      <div class="reading">
        {hz(i * f.df)} · {round(f.bins[i], 5)} u · {round(db(f.bins[i]), 2)} dB
        <br />
        Phase {f.bins[i] > 1e-6 ? `${round((f.phase[i] * 180) / Math.PI, 1)}°` : '—'} from window start
      </div>
      <h3>Strongest peaks</h3>
      {f.peaks.slice(0, 6).map((k) => (
        <button class="spread" key={k} onClick={() => set(k)}>
          {hz(k * f.df)} <small>{round(db(f.bins[k]), 2)} dB</small>
        </button>
      ))}
      <button onClick={() => m.take()}>Capture samples</button>
      <button onClick={() => m.open('Visual maths')}>Visual maths</button>
    </>
  )
}
export function Maths() {
  const p = m.p
  const captions: Record<Patch['plot'], string> = {
    Scope: 'Vertical displacement is amplitude. Time runs to the right.',
    XY: 'A is horizontal and B is vertical. Both use the same clock and equal scaling.',
    'Unit circle':
      'One turn is 2π radians. Horizontal = cosine; vertical = sine. Turn the projection to see the trace move.',
    Phasors:
      'Add the two sine vectors head to tail. The mint arrow is their sum; its vertical projection is the instantaneous value.',
    Helix: 'Time runs along the coil. Rotate from the side view towards the end to see a sine become a circle.',
    'Harmonic stack': 'Up to nine odd harmonics in depth; the front line sums all effective terms.',
    Spectrogram: 'Time →, frequency ↑. Dark to gold: −85 to 0 dB. The last 100 displayed spectra are retained.',
    Waterfall: 'Frequency →, amplitude ↑, newer frames towards the front. Each slice is a displayed spectrum.',
  }
  const theta = (p.a.phase + m.angle) % 360
  return (
    <>
      <Select
        name="Main display"
        choices={plots}
        current={p.plot}
        change={(plot) => {
          if (plot === 'Harmonic stack') m.change({ ...presetSquare(), plot })
          else change({ plot })
        }}
      />
      <p>{captions[p.plot]}</p>
      {['Helix', 'Harmonic stack'].includes(p.plot) && (
        <Range
          name={`Rotation ${m.rotation}°`}
          n={m.rotation}
          min={0}
          max={90}
          step={1}
          set={(v) => {
            m.rotation = v
            m.paint()
          }}
        />
      )}
      {['Phasors', 'Helix', 'Unit circle', 'Harmonic stack'].includes(p.plot) && (
        <>
          <p class="reading">
            A angle: {round(theta, 1)}° · {round((theta * Math.PI) / 180)} rad
            <br />
            cos {round(Math.cos((theta * Math.PI) / 180))} · sin {round(Math.sin((theta * Math.PI) / 180))}
          </p>
          <Select
            name="Visual clock"
            current={m.speed}
            choices={[0, 0.25, 0.5, 1]}
            show={(n) => (n ? `${n * 90}°/s` : 'Stopped')}
            change={(v) => m.animate(v)}
          />
          <button
            onClick={() => {
              m.animate(0)
              m.angle = (m.angle + 15) % 360
              m.paint()
            }}
          >
            Advance 15°
          </button>
          <small>Slowed phase illustration. Pitch and measurements stay live.</small>
        </>
      )}
      {p.plot === 'Harmonic stack' && <TermControl />}
      <h3>Live equations</h3>
      {(['a', 'b'] as const).map((c) => {
        const s = p[c],
          fn = s.shape === 'Sine' ? 'sin' : s.shape === 'Cosine' ? 'cos' : s.shape
        return (
          <div class="reading" key={c}>
            {c.toUpperCase()} ={' '}
            {s.enabled ? `${s.peak} ${fn}(2π × ${s.hz}t + ${s.phase}°) + ${s.offset}` : 'off'}
            <br />T = {time(1 / s.hz)} · ω = {round(2 * Math.PI * s.hz, 1)} rad/s
          </div>
        )
      })}
      <p>
        Result: {p.mix} · {p.filter}
      </p>
      <Dial id="b.phase" />
      <button
        onClick={() => {
          change({ plot: 'Scope' })
          m.animate(0)
        }}
      >
        Return to time trace
      </button>
    </>
  )
}
function presetSquare() {
  const p = initial()
  p.a.shape = 'Fourier square'
  p.a.hz = 50
  p.a.peak = 1
  p.a.terms = 5
  p.time = 0.005
  p.gain = 0.5
  return p
}
