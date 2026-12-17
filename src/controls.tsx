import { useId, useMemo, useState } from 'preact/hooks'
import { Minus, Plus, RotateCcw } from 'lucide-preact'
import { lab as m, type Section } from './lab'
import {
  display,
  filters,
  format,
  gains,
  hz,
  initial,
  mixes,
  plots,
  round,
  sampleNumber,
  shapes,
  sensitivity,
  sizes,
  spans,
  spec,
  time,
  timeSteps,
  value,
  waveform,
  windows,
  type Key,
  type Patch,
  type Channel,
} from './state'
import { idealSampling, terms } from './dsp/engine'
import { db } from './dsp/analysis'
import { halfCycleFeedback, preset } from './lessons'
import { equations, sourceEquation } from './maths'
import { PartHelp } from './learn'
import { isPart, type Part } from './parts'
import { BandTools, BinSummary, Generators, PhasorContext, Warnings } from './workspace'
import { outside, spectrumBand } from './ranges'
import { pathName, signalLabel } from './axes'
import { quantity } from './entry'
import { cursorReadings, cursorTime, cursorWarning, periodMarks, snaps } from './cursors'
import './maths.css'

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
  part,
  name,
  choices,
  current,
  change,
  show,
}: {
  part?: Part
  name: string
  choices: readonly T[]
  current: T
  change: (t: T) => void
  show?: (t: T) => string
}) {
  const unique = useId()
  const id = part ? `entry-${part}` : unique
  return (
    <div class="pair">
      <span class="part-label">
        <label for={id}>{name}</label>
        {part && <PartHelp id={part} />}
      </span>
      <select id={id} value={String(current)} onChange={(e) => change(choices[e.currentTarget.selectedIndex])}>
        {choices.map((t) => (
          <option key={t} value={String(t)}>
            {show ? show(t) : t}
          </option>
        ))}
      </select>
    </div>
  )
}
export function NumberBox({
  name,
  n,
  set,
  min = 0,
  max = 20000,
  step = 0.01,
  unit = '',
  integer = false,
  show,
}: {
  name: string
  n: number
  set: (v: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
  integer?: boolean
  show?: (n: number) => string
}) {
  const [draft, edit] = useState<string>()
  const [error, warn] = useState(false)
  const errorId = useId()
  return (
    <div>
      <label class="pair">
        {name}
        <input
          aria-invalid={error}
          aria-describedby={error ? errorId : undefined}
          value={draft ?? show?.(n) ?? (name === 'Q' ? round(n, 4) : n)}
          onFocus={(e) => e.currentTarget.select()}
          onInput={(e) => {
            edit(e.currentTarget.value)
            warn(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              const v = round(n + (e.key === 'ArrowUp' ? 1 : -1) * step, 10)
              if (v >= min && v <= max) set(v)
              edit(undefined)
              warn(false)
            }
          }}
          onBlur={() => {
            if (draft === undefined) return
            const v = quantity(draft, unit)
            if (!Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v))) warn(true)
            else set(v)
            edit(undefined)
          }}
        />
      </label>
      {error && (
        <small role="alert" id={errorId} class="field-error">
          Enter {integer ? 'a whole number from ' : ''}
          {min} to {max} {unit}. Previous value retained.
        </small>
      )}
    </div>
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
function Toggle({
  name,
  on,
  set,
  disabled,
}: {
  name: string
  on: boolean
  set: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <label class="pair">
      {name}
      <input type="checkbox" checked={on} disabled={disabled} onChange={() => set(!on)} />
    </label>
  )
}
const change = (p: Partial<Patch>) => m.change({ ...m.p, ...p })
export function Dial({ id }: { id: Key }) {
  const d = spec(id),
    v = value(m.p, id, m.volume)
  const [draft, edit] = useState<string>()
  const [error, warn] = useState(false)
  const exact = (s: string) => {
    const n = quantity(s, d.unit)
    if (!Number.isFinite(n) || n < d.min || n > d.max) warn(true)
    else m.dial(id, n)
    edit(undefined)
  }
  return (
    <div class={`dial ${m.selected === id ? 'selected' : ''}`}>
      <div class="row">
        <span class="part-label">
          <label for={`entry-${id}`}>{d.name}</label>
          {isPart(id) && <PartHelp id={id} />}
        </span>
        <input
          id={`entry-${id}`}
          aria-label={`${d.name} exact`}
          title={d.help}
          aria-invalid={error}
          aria-describedby={error ? `error-${id}` : undefined}
          value={draft ?? String(v)}
          onFocus={(e) => e.currentTarget.select()}
          onInput={(e) => {
            warn(false)
            edit(e.currentTarget.value)
          }}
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
      {error && (
        <small id={`error-${id}`} role="alert" class="field-error">
          Enter {d.min} to {d.max} {d.unit}. Previous value retained.
        </small>
      )}
      <div class="row">
        <button class="mini" aria-label={`Decrease ${d.name}`} onClick={() => m.nudge(id, -1)}>
          <Minus />
        </button>
        <input
          aria-label={d.name}
          title={d.help}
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
        part={ch === 'a' ? 'shapeA' : 'shapeB'}
        name="Waveform"
        choices={shapes}
        current={s.shape}
        change={(shape) => change({ [ch]: waveform(s, shape) })}
      />
      {s.shape === 'Fourier square' && (
        <Select
          name="Odd terms"
          choices={[1, 3, 5, 10, 50, 100]}
          current={s.terms}
          change={(terms) => change({ [ch]: { ...s, terms } })}
        />
      )}
      {s.shape === 'Chirp' && (
        <small>Frequency sets the sweep start. Your fixed tone is saved separately.</small>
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
      <Toggle
        name="Ideal sampled"
        on={idealSampling(m.p)}
        disabled={!!m.p.sampler}
        set={(ideal) => change({ ideal })}
      />
      <small>
        {m.p.sampler
          ? m.p.ideal
            ? 'Ideal samples stay on when you switch off the teaching sampler in FFT.'
            : 'The teaching sampler uses ideal samples. Switch it off in FFT to return to edge correction.'
          : m.p.ideal
            ? 'Discontinuities may alias.'
            : 'Edge correction smooths pulse, saw, square and triangle waves.'}
      </small>
      <details>
        <summary>Knobs and exact values</summary>
        <p>
          Drag up or scroll over a knob. Hold Shift for fine control. Double-click a knob to reset or its
          readout to type a value. Escape cancels a drag.
        </p>
        <Select
          name="Knob sensitivity"
          choices={sensitivity}
          current={m.sensitivity}
          change={(s) => {
            m.sensitivity = s
            m.paint()
          }}
        />
        <Toggle
          name="Rotate around knob"
          on={m.rotary}
          set={(on) => {
            m.rotary = on
            m.paint()
          }}
        />
        <Select
          name="Frequency snap"
          choices={[0, 1, 5, 10, 50, 100]}
          current={m.snapHz}
          show={(v) => (v ? hz(v) : 'Off')}
          change={(n) => {
            m.snapHz = n
            m.paint()
          }}
        />
        <p>
          Try 1k or 440Hz, 0.5ms or 100us. Angles use degrees (45deg) unless you write radians (π/2 or 1.57rad).
          Q accepts 1/sqrt(2).
        </p>
      </details>
    </>
  )
}
export function Controls() {
  const { p, fx, section } = m
  const band = m.current && spectrumBand(p, m.current)
  const nyquist = (m.current?.fs ?? (p.sampler || 48000)) / 2
  const options = spans.filter((n) => n <= nyquist)
  const upper = band?.hi ?? p.span
  if (!options.includes(upper)) options.push(upper)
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
      <Select part="mix" name="Combine" choices={mixes} current={p.mix} change={(mix) => change({ mix })} />
      {(section === 'A' || section === 'B') && <Source key={section} ch={section === 'A' ? 'a' : 'b'} />}
      {section === 'Scope' && (
        <>
          <Select
            part="scope"
            name="View"
            choices={plots}
            current={p.plot}
            change={(plot) => change({ plot })}
          />
          {m.screen === 'spectrum' || !m.expanded ? <PhasorContext /> : null}
          <Select
            part="time"
            name="Time / div"
            choices={timeSteps}
            current={p.time}
            show={time}
            change={(time) => change({ time })}
          />
          <Select
            part="gain"
            name="Units / div"
            choices={gains}
            current={p.gain}
            change={(gain) => change({ gain })}
          />
          <NumberBox name="Vertical centre" min={-4} max={4} n={p.pan} set={(pan) => change({ pan })} />
          {!m.expanded && (
            <button
              class="primary"
              title="Auto Set · U"
              disabled={!m.current || !m.power}
              onClick={() => m.fit()}
            >
              Auto Set
            </button>
          )}
          <details>
            <summary>Auto Set locks</summary>
            <small>
              Keep these settings when fitting the trace and trigger. Lock the spectrum range in FFT.
            </small>
            {(
              [
                ['time', 'Time / div'],
                ['vertical', 'Vertical scale and centre'],
                ['length', 'FFT length'],
              ] as const
            ).map(([key, label]) => (
              <Toggle
                key={key}
                name={`Lock ${label}`}
                on={m.locks[key]}
                set={(on) => {
                  m.locks[key] = on
                  m.refresh()
                }}
              />
            ))}
          </details>
          <h3>Trigger</h3>
          <Select
            part="trigger"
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
          <NumberBox name="Holdoff (s)" unit="s" n={p.holdoff} max={1} set={(holdoff) => change({ holdoff })} />
          <small>
            Holdoff sets the minimum time between accepted edges.{' '}
            {p.mode === 'Single' && 'Run to stop after the first new crossing and its post-trigger samples.'}
            {p.mode === 'Normal' && 'The last triggered trace stays on screen while waiting.'}
          </small>
          <h3>Signal path</h3>
          <Select name="Filter" choices={filters} current={p.filter} change={(filter) => change({ filter })} />
          {p.filter !== 'Bypass' && (
            <>
              <NumberBox name="Cutoff (Hz)" unit="Hz" min={1} n={p.cut} set={(cut) => change({ cut })} />
              <NumberBox name="Q" min={0.1} max={40} n={p.q} set={(q) => change({ q })} />
            </>
          )}
        </>
      )}
      {section === 'FFT' && (
        <>
          <Select
            part="rate"
            name="Teaching sampler"
            choices={[0, 1000, 2000]}
            show={(n) => (n ? hz(n) : 'Off')}
            current={p.sampler}
            change={(sampler) => change({ sampler })}
          />
          {p.sampler ? (
            <small>
              Ideal samples · 1 s rectangular DFT · visual only. Edge correction is bypassed on both channels.
            </small>
          ) : (
            <>
              <Select
                name="FFT length"
                choices={sizes}
                show={sampleNumber}
                current={p.size}
                change={(size) => change({ size })}
              />
              <Select
                name="Window"
                choices={windows}
                current={p.window}
                change={(window) => change({ window })}
              />
            </>
          )}
          <h3>Spectrum range</h3>
          <BandTools />
          <small>
            Auto follows prominent peaks. Manual lets Auto Set fit the range. Locked keeps it until you change
            it.
          </small>
          <NumberBox
            name="Lower limit (Hz)"
            unit="Hz"
            n={p.bandMode === 'Auto' ? 0 : p.lower >= upper ? 0 : p.lower}
            max={Math.max(0, upper - 1)}
            set={(lower) => m.setBand(lower, upper)}
          />
          <Select
            name="Upper limit"
            choices={options}
            show={hz}
            current={upper}
            change={(span) => m.setBand(p.bandMode !== 'Auto' && p.lower < span ? p.lower : 0, span)}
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
          <button data-cue onClick={() => m.button('power')}>
            {m.power ? 'Standby' : 'Switch on'}
          </button>
          <button onClick={() => m.open('Customise')}>Skins, backgrounds &amp; sounds</button>
          <Toggle name="Clean precision mode" on={fx.clean} set={(clean) => effect({ clean })} />
          {!fx.clean && (
            <Range name="CRT grain" n={fx.noise} step={0.01} set={(noise) => m.customise({ noise })} />
          )}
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
          <button
            onClick={() => {
              m.fx = { ...display }
              m.customise({ noise: display.noise })
            }}
          >
            Reset display
          </button>
        </>
      )}
      <div class="row wrap">
        <button disabled={!m.history.length} onClick={() => m.undo()}>
          Undo
        </button>
        <button disabled={!m.future.length} onClick={() => m.undo(true)}>
          Redo
        </button>
        <button onClick={() => m.open('Inspect')}>Measure</button>
      </div>
      {section !== 'Display' && <Warnings />}
    </>
  )
}
export function Marks({ bins = false }: { bins?: boolean }) {
  const span = m.p.time * 10
  const amplitude = !bins && m.view.markMode === 'amplitude'
  return (
    <>
      {!bins && m.id !== 0 && (
        <Tabs
          choices={['Time', 'Amplitude'] as const}
          active={amplitude ? 'Amplitude' : 'Time'}
          select={(t) => {
            m.amplitude = t === 'Amplitude'
            m.paint()
          }}
        />
      )}
      {(amplitude ? m.levels : m.marks).map((n, i) => (
        <NumberBox
          key={`${amplitude}-${i}`}
          name={`${bins ? 'Peak' : 'Cursor'} ${i + 1} (${bins ? 'Hz' : amplitude ? 'u' : 's'})`}
          unit={bins ? 'Hz' : amplitude ? 'u' : 's'}
          show={bins || amplitude ? undefined : cursorTime}
          n={n}
          min={amplitude ? m.p.pan - 4 * m.p.gain : 0}
          max={bins ? (m.current?.fs ?? 48000) / 2 : amplitude ? m.p.pan + 4 * m.p.gain : span}
          step={bins ? 1 : amplitude ? m.p.gain / 10 : Math.min(0.01, span / 200)}
          set={(v) => {
            if (amplitude) {
              m.levels[i] = v
              m.paint()
            } else m.setMark(i, v)
          }}
        />
      ))}
      {amplitude ? (
        <div class="reading">Δy {round(m.levels[1] - m.levels[0], 5)} u</div>
      ) : (
        !bins && <CursorInfo />
      )}
    </>
  )
}
function CursorInfo() {
  const r = m.current
  if (!r) return null
  const { dt, reciprocal, dy, a, b } = cursorReadings(m.marks, r)
  const visible = m.marks.every((t) => t <= 10 * m.p.time)
  const warning = cursorWarning(dt, r)
  const halfCycle = m.id === 0 && halfCycleFeedback(m.p, r, m.marks)
  return (
    <>
      <div class="reading">
        Δt {cursorTime(dt)} · 1/Δt {reciprocal ? hz(reciprocal) : '—'}
        {visible ? (
          <>
            {' '}
            · Δy {round(dy, 5)} u (interpolated)
            <br />
            Nearest samples: {round(a, 5)} → {round(b, 5)} u
          </>
        ) : (
          <small>Cursor outside the trace. Increase Time / div or move it to compare samples.</small>
        )}
      </div>
      {warning && (
        <div class="signal-notes">
          <p>{warning}</p>
        </div>
      )}
      {halfCycle ? (
        <p class="hint" aria-live="polite">
          {halfCycle}
        </p>
      ) : (
        <small>The reciprocal gives frequency only when the cursors are one cycle apart.</small>
      )}
      <Select
        name="Snap cursors"
        choices={snaps}
        current={m.snap}
        change={(s) => {
          m.snap = s
          m.refresh()
        }}
      />
      {m.panel === 'Inspect' && <CursorTools />}
    </>
  )
}
function CursorTools() {
  const [focus, setFocus] = useState(0)
  const r = m.current
  const span = 10 * m.p.time
  const period = useMemo(() => r && periodMarks(r, span), [r, span])
  if (!r) return null
  const centre = Math.round(r.offset + m.marks[focus] * r.fs)
  const samples = r.data.result
  const at = (i: number) => `${140 + (i - centre) * 9},${45 - (10 * (samples[i] - m.p.pan)) / m.p.gain}`
  const indices = Array.from({ length: 31 }, (_, i) => centre + i - 15).filter(
    (i) => i >= 0 && i < samples.length,
  )
  return (
    <>
      <button
        disabled={!period}
        onClick={() => {
          if (period) {
            if (m.run) m.freezeTrace()
            m.marks[0] = period[0]
            m.setMark(1, period[1])
          }
        }}
      >
        Mark one period
      </button>
      <small>
        {period
          ? 'Pins the displayed sweep when running and marks matching rising crossings one cycle apart.'
          : r.stats.period
            ? 'Need two matching crossings on screen. Try increasing Time / div.'
            : 'No stable period detected. Drag or type the cursors to measure an interval.'}
      </small>
      <details>
        <summary>Sample magnifier</summary>
        <Select name="Centre on cursor" choices={[1, 2]} current={focus + 1} change={(n) => setFocus(n - 1)} />
        <svg
          class="cursor-detail"
          viewBox="0 0 280 90"
          role="img"
          aria-label={`Samples around cursor ${focus + 1}`}
        >
          <path d="M140 0V90 M0 45H280" stroke="#99c4b580" />
          <polyline points={indices.map(at).join(' ')} stroke="#87efbb" fill="none" />
          {indices.map((i) => (
            <circle
              key={i}
              cx={140 + (i - centre) * 9}
              cy={45 - (10 * (samples[i] - m.p.pan)) / m.p.gain}
              r={i === centre ? 4 : 2}
              fill={i === centre ? '#ffb55f' : '#87efbb'}
            />
          ))}
        </svg>
        <small>
          {centre >= samples.length
            ? 'Outside current view'
            : `Sample ${sampleNumber(r.start + centre)} · ${round(samples[centre], 6)} u · ${time(1 / r.fs)} per point`}
        </small>
      </details>
    </>
  )
}
function SpectrumInfo() {
  const r = m.current,
    p = m.p
  if (!r) return null
  return (
    <>
      <p class="reading">
        {hz(r.fs)} · {sampleNumber(r.fft.n)} samples
        <br />
        {time(r.fft.n / r.fs)} · Δf {round(r.fft.df, 6)} Hz
        <br />
        {p.sampler ? 'Rectangular DFT · ideal samples' : p.window} · hop {sampleNumber(r.fft.n / 2)}
      </p>
      <div class="reading">
        <Generators />
        <BinSummary />
      </div>
      <small>Amplitude: dB relative to 1 u peak. PSD: power per hertz, dB relative to 1 u²/Hz.</small>
      <details>
        <summary>Why does the bin differ?</summary>
        <p>
          The analyser measures a finite record. Bin spacing is sample rate ÷ record length. A longer record
          puts the bins closer together.
        </p>
        <p>
          At 48 kHz with 8,192 samples, a 750 Hz sine fits exactly in bin 128. At 1,000 Hz it falls between
          bins. Energy spreads to neighbours (leakage), so even the strongest bin can read low.
        </p>
        <p>
          Hann softens the record edges to reduce leakage. Rectangular keeps them sharp. For an isolated sine or
          cosine, the estimated tone interpolates across three bins. The measured bin stays unchanged.
        </p>
      </details>
      {p.log && <p>DC: {round(r.fft.bins[0], 5)} u</p>}
    </>
  )
}
export function Inspect() {
  const r = m.current
  if (!r) return <p>Acquiring…</p>
  const { stats: s, fft: f } = r,
    i = Math.min(m.bin ?? f.peak, f.bins.length - 1)
  const band = spectrumBand(m.p, r)
  return (
    <>
      <div class="row">
        <button onClick={() => m.running(!m.run)}>{m.run ? 'Pause' : 'Run'}</button>
        <button onClick={() => m.step()}>Step one sample</button>
      </div>
      <small>
        Epoch {r.epoch} · Sample {sampleNumber(r.index)} · {signalLabel(m)} ·{' '}
        {r.locked
          ? 'Triggered'
          : m.p.mode === 'Auto'
            ? m.run
              ? 'Free run'
              : 'Untriggered'
            : r.trigger
              ? 'Waiting · held trace'
              : 'Waiting · untriggered preview'}
        {r.trigger && (
          <>
            {' '}
            · {r.trigger.source.toUpperCase()} {r.trigger.edge} at sample {sampleNumber(r.trigger.sample)}
          </>
        )}
      </small>
      {m.tracePin && (
        <small class="hint">
          Step advances the sample index by one and releases this pinned sweep. The trigger can jump to a newer
          crossing. Cursor times stay fixed.
        </small>
      )}
      <h3>
        {pathName(m.p)} · {hz(r.fs)} · last {time(s.seconds)}
      </h3>
      <div class="metrics">
        {Object.entries({
          Peak: s.peak,
          'Peak-peak': s.pp,
          Mean: s.mean,
          RMS: s.rms,
          'AC RMS': s.ac,
          'Crossings (Hz)': s.hz,
          [s.period ? 'Period' : 'Mean interval']: s.hz ? cursorTime(s.period ?? 1 / s.hz) : null,
          'Crest factor': s.rms > 1e-7 ? s.peak / s.rms : null,
        }).map(([k, n]) => (
          <div key={k}>
            {k}
            <strong>{typeof n === 'number' ? round(n, 5) : (n ?? '—')}</strong>
          </div>
        ))}
      </div>
      {s.period ? (
        <>
          <div class="reading">
            Multi-cycle estimate · N/Δt ≈ {round(1 / s.period, 2)} Hz
            <br />
            {s.cycles} cycles in {cursorTime(s.cycles * s.period)}
            {s.fitted && ' (fitted)'} · {sampleNumber(round(s.period * r.fs, 2))} samples/cycle
          </div>
          {s.crossingsPerCycle > 1 && (
            <small>
              The waveform has {s.crossingsPerCycle} rising crossings per cycle. Count the whole pattern.
            </small>
          )}
        </>
      ) : (
        <small>
          {!s.hz
            ? 'A rate needs two rising crossings of the mean.'
            : s.intervals < 3
              ? 'Too few crossings to confirm a period.'
              : s.stepped
                ? 'Step edges lie between samples. No single period fits both the rising and falling edges.'
                : 'The samples do not confirm a repeating waveform. The rate counts rising crossings only.'}
          {s.intervals < 3 &&
            (m.p.time === timeSteps.at(-1)
              ? ' The scope is already showing its longest interval.'
              : ' Try increasing Time / div.')}
        </small>
      )}
      <small>
        {time(m.p.time)}/div · {m.p.gain} u/div · {m.p.trigger.toUpperCase()} {m.p.edge}
      </small>
      <Warnings />
      {m.id !== 9 && (
        <>
          <h3>{m.id === 7 ? 'Frequency cursors' : 'Scope cursors'}</h3>
          <Marks bins={m.id === 7} />
        </>
      )}
      <h3>Spectrum</h3>
      <SpectrumInfo />
      <NumberBox name="Bin cursor" step={1} integer n={i} max={f.bins.length - 1} set={(k) => m.selectBin(k)} />
      <div class="reading">
        {hz(i * f.df)} · {round(f.bins[i], 5)} u · {round(db(f.bins[i]), 2)} dB
        <br />
        Phase {f.bins[i] > 1e-6 ? `${round((f.phase[i] * 180) / Math.PI, 1)}°` : '—'} from window start
      </div>
      <h3>Strongest peaks</h3>
      {f.peaks.slice(0, 6).map((k) => (
        <button class="spread" key={k} onClick={() => m.selectBin(k)}>
          {hz(k * f.df)} {outside(band, k * f.df) && <small>{k * f.df > band.hi ? '→' : '←'} Off screen</small>}{' '}
          <small>{round(db(f.bins[k]), 2)} dB</small>
        </button>
      ))}
      <button data-cue disabled={!m.power} onClick={() => m.take()}>
        Capture samples
      </button>
      <button onClick={() => m.open('Visual maths')}>Visual maths</button>
    </>
  )
}
const captions: Record<Patch['plot'], string> = {
  Scope: 'Vertical displacement is amplitude. Time runs to the right.',
  XY: 'A is horizontal and B is vertical. Both use the same clock and equal scaling.',
  'Unit circle': 'One turn is 2π radians. A’s phase sets the angle θ. Horizontal = cos θ; vertical = sin θ.',
  Phasors: 'The arrows model two sines using the channel peaks and phases. The mint arrow shows their sum.',
  Helix: 'Time runs along the coil. Rotate towards 0° to see the sine wave from the side.',
  'Harmonic stack': 'Up to nine odd harmonics in depth. The front trace sums all terms below Nyquist.',
  Spectrogram: 'Time →, frequency ↑. Dark to gold: −85 to 0 dB. The last 100 displayed spectra are retained.',
  Waterfall: 'Frequency →, level in dB ↑. Newer spectra appear towards the front.',
}

function resetView() {
  m.resetProjection()
  m.paint()
}

function showMaths(p: Patch) {
  m.tab = 'Scope'
  if (m.expanded && m.screen === 'spectrum') m.screen = 'scope'
  m.change(p)
  resetView()
}

export function Maths() {
  const { p, mathsOrigin } = m
  const { active, canRestore } = useMemo(() => {
    const current = JSON.stringify(p)
    return {
      active: equations.find((e) => JSON.stringify(e.patch) === current),
      canRestore: mathsOrigin && JSON.stringify(mathsOrigin) !== current,
    }
  }, [p, mathsOrigin])
  const fs = p.sampler || m.current?.fs || 48000
  const theta = (((p.a.phase + m.angle) % 360) + 360) % 360
  const radians = (theta * Math.PI) / 180
  return (
    <>
      <div class="maths-grid maths-actions">
        <button
          aria-label="Reset to defaults"
          aria-describedby="maths-defaults"
          onClick={() => showMaths(m.lab ? preset(m.id) : initial())}
        >
          <span>
            <RotateCcw /> Reset to defaults
          </span>
          <small id="maths-defaults">{m.lab ? `Lab · ${m.lab.title}` : 'Instrument'}</small>
        </button>
        <button
          aria-label="Restore experiment"
          aria-describedby="maths-origin"
          disabled={!canRestore}
          onClick={() => mathsOrigin && showMaths(mathsOrigin)}
        >
          Restore experiment
          <small id="maths-origin">Before Visual maths</small>
        </button>
      </div>
      <details class="maths-library" open>
        <summary>
          Equation presets
          <small>{active?.name ?? `${equations.length} examples`}</small>
        </summary>
        <div class="maths-grid">
          {equations.map((e, i) => (
            <button
              key={e.name}
              aria-label={e.name}
              aria-describedby={`maths-equation-${i}`}
              aria-pressed={e === active}
              onClick={() => showMaths(e.patch)}
            >
              {e.name}
              <small id={`maths-equation-${i}`}>{e.formula}</small>
            </button>
          ))}
        </div>
      </details>
      <div class="maths-display">
        <Select
          name="Main display"
          choices={plots}
          current={p.plot}
          change={(plot) => showMaths({ ...p, plot })}
        />
      </div>
      <p>{active?.hint ?? captions[p.plot]}</p>
      {(!m.expanded || m.screen === 'spectrum') && <PhasorContext />}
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
      {m.hasProjection && (
        <>
          {p.plot === 'Unit circle' && (
            <>
              <Range
                name={`Preview θ ${round(theta, 1)}°`}
                min={0}
                max={359.9}
                n={theta}
                step={0.1}
                set={(n) => m.stepProjection(n - theta)}
              />
              <small>
                Drag the circle or the curves to compare cos θ and sin θ. This preview leaves the generator
                phase and measured samples intact.
              </small>
            </>
          )}
          <p class="reading">
            A angle: {round(theta, 1)}° · {round(radians)} rad
            <br />
            cos θ = {round(Math.cos(radians))} · sin θ = {round(Math.sin(radians))}
            {p.plot === 'Phasors' && (
              <>
                <br />B angle: {round((((p.b.phase + (m.angle * p.b.hz) / p.a.hz) % 360) + 360) % 360, 1)}°
              </>
            )}
          </p>
          <Select
            name="Visual clock"
            current={m.speed}
            choices={[0, -1, -0.25, 0.01, 0.25, 0.5, 1, 2, 5, 10]}
            show={(n) => (n ? `${round(n * 90)}°/s` : 'Stopped')}
            change={(v) => {
              m.animate(v)
              m.paint()
            }}
          />
          <div class="row">
            <button title="Advance angle · ]" onClick={() => m.stepProjection(15)}>
              Advance 15°
            </button>
            <button title="Reset projection · Shift X" onClick={resetView}>
              Reset view
            </button>
          </div>
          <small>
            Step back or forward with [ and ]. Shift X stops the visual clock and restores the starting angle
            and orientation.
          </small>
        </>
      )}
      {p.plot === 'Harmonic stack' && (
        <>
          <TermControl />
          {p.a.shape !== 'Fourier square' && (
            <small>Choose the Fourier square preset to send the illustrated sum to the analyser.</small>
          )}
        </>
      )}
      <h3>Live equations</h3>
      <small>
        Generator time t = n/{fs} s · angles in radians
        {p.sampler ? ' · ideal teaching samples (visual only)' : ''}
      </small>
      {(['a', 'b'] as const).map((c) => (
        <div class={`reading maths-${c}`} key={c}>
          {sourceEquation(p, c, fs).map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      ))}
      <div class="reading">
        <strong class="success">Result = {p.filter === 'Bypass' ? p.mix : `${p.filter}(${p.mix})`}</strong>
        {p.filter !== 'Bypass' && (
          <div>
            Cutoff {hz(Math.min(p.cut, fs * 0.499))} · Q {round(p.q)}
          </div>
        )}
      </div>
      {p.a.enabled && p.a.shape !== 'White noise' && <Dial id="a.phase" />}
      {p.b.enabled && p.b.shape !== 'White noise' && <Dial id="b.phase" />}
      <div class="row">
        <button disabled={!m.history.length} onClick={() => m.undo()}>
          Undo
        </button>
        <button disabled={!m.future.length} onClick={() => m.undo(true)}>
          Redo
        </button>
      </div>
      {p.plot !== 'Scope' && (
        <button onClick={() => showMaths({ ...p, plot: 'Scope' })}>Return to time trace</button>
      )}
    </>
  )
}
