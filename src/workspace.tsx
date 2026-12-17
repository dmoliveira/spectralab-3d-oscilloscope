import { ArrowLeft, ArrowRight, Maximize2, Minus, Plus } from 'lucide-preact'
import { lab as m, layouts, type Screen } from './lab'
import { axes, compatibleSum, matchesSum, pathName, signalLabel } from './axes'
import { advisories, estimate, fold, hiddenPeak, spectrumBand, spectrumWarning } from './ranges'
import { bandModes, hz, initial, round, time, type Patch } from './state'
import { db } from './dsp/analysis'
import { cursorReadings, cursorTime, cursorWarning } from './cursors'
import { halfCycleFeedback } from './lessons'

function changeMode(bandMode: Patch['bandMode']) {
  const { p, current: r } = m
  const band = r && spectrumBand(p, r)
  m.change({
    ...p,
    ...(band && p.bandMode === 'Auto' && { lower: band.log ? 0 : band.lo, span: band.hi }),
    bandMode,
  })
}
export function BandTools() {
  const r = m.current
  const band = r && spectrumBand(m.p, r)
  return (
    <div class="band-tools">
      <select
        aria-label="Spectrum range"
        value={m.p.bandMode}
        onChange={(e) => changeMode(bandModes[e.currentTarget.selectedIndex])}
      >
        {bandModes.map((mode) => (
          <option key={mode} value={mode}>
            {mode}
          </option>
        ))}
      </select>
      <button
        aria-label="Pan spectrum left"
        title="Pan down in frequency"
        disabled={!band || band.lo <= 0}
        onClick={() => m.zoom(1, -0.35)}
      >
        <ArrowLeft />
      </button>
      <button aria-label="Zoom spectrum out" title="Zoom out" onClick={() => m.zoom(2)}>
        <Minus />
      </button>
      <button aria-label="Zoom spectrum in" title="Zoom in" onClick={() => m.zoom(0.5)}>
        <Plus />
      </button>
      <button
        aria-label="Pan spectrum right"
        title="Pan up in frequency"
        disabled={!band || !r || band.hi >= r.fs / 2}
        onClick={() => m.zoom(1, 0.35)}
      >
        <ArrowRight />
      </button>
    </div>
  )
}

export function Generators() {
  const { p, current: r } = m
  const fs = r?.fs ?? (p.sampler || 48000)
  return (
    <>
      {(['a', 'b'] as const)
        .filter((ch) => p.mix.includes(ch.toUpperCase()))
        .map((ch) => {
          const s = p[ch]
          const fixed = !['Chirp', 'White noise'].includes(s.shape)
          return (
            <div key={ch}>
              Generator {ch.toUpperCase()} ·{' '}
              {!s.enabled ? 'off' : !s.peak ? 'DC' : !fixed ? s.shape : `${s.hz} Hz`}
              {s.enabled && s.peak > 0 && fixed && s.hz >= fs / 2 && (
                <b>
                  {' '}
                  → {round(fold(s.hz, fs), 6)} Hz {s.hz === fs / 2 ? 'Nyquist' : 'alias'}
                </b>
              )}
            </div>
          )
        })}
    </>
  )
}
export function BinSummary() {
  const { p, current: r } = m
  if (!r) return null
  const f = r.fft,
    k = f.peak,
    amplitude = f.bins[k],
    interpolated = estimate(p, r)
  return (
    <div class="bin-summary">
      <div>Strongest bin · {amplitude > 1e-6 ? `#${k} · ${round(k * f.df, 6)} Hz` : '—'}</div>
      {amplitude > 1e-6 && (
        <div>
          {round(amplitude, 5)} u peak · {round(db(amplitude), 2)} dB
        </div>
      )}
      {interpolated !== undefined && <div>Estimated tone · {round(interpolated, 2)} Hz</div>}
      {p.scale === 'PSD' && amplitude > 1e-6 && (
        <div>Density · {round(10 * Math.log10(f.psd[k]), 2)} dB re 1 u²/Hz</div>
      )}
    </div>
  )
}

export function Warnings() {
  const { current: r, p } = m
  if (!r) return null
  const notes = advisories(p, r)
  return notes.length ? (
    <div class="signal-notes">
      {notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
    </div>
  ) : null
}

export function SignalNote() {
  const { p, current: r } = m
  if (!r) return null
  const band = spectrumBand(p, r)
  const f = m.panel === 'Learn' ? undefined : hiddenPeak(p, r, band)
  const legend = axes(m.view, r, m.displays.elapsed / r.fs)
  const signal = signalLabel(m)
  const spectrumOnly = m.expanded ? m.screen === 'spectrum' : (m.mobile || m.fallback) && m.tab === 'Spectrum'
  const showContext = p.plot !== 'Scope' || m.expanded
  if (!showContext && f === undefined) return null
  return (
    <div class="signal-note" style={{ visibility: m.power ? 'visible' : 'hidden' }}>
      {spectrumOnly ? (
        <div>
          <b>{signal}</b> · {pathName(p)}
        </div>
      ) : (
        showContext && (
          <div>
            <b>{legend.kind}</b> · {legend.drawing}
            {legend.kind !== signal && <> · Signal: {pathName(p)}</>}
          </div>
        )
      )}
      {f !== undefined && (
        <div class="outside">
          <span>
            {f ? hz(f) : 'DC'} peak {f > band.hi ? 'above' : 'below'} {hz(f > band.hi ? band.hi : band.lo)}
          </span>
          <button
            onClick={() => {
              m.selectBin(f / r.fft.df)
              m.tab = 'Spectrum'
              if (m.expanded && m.screen === 'scope') m.arrange(m.layout, 'spectrum')
            }}
          >
            Show peak
          </button>
        </div>
      )}
    </div>
  )
}

export function PhasorContext() {
  if (m.p.plot !== 'Phasors' || matchesSum(m.p)) return null
  return (
    <div class="signal-notes">
      <p>
        This demonstration adds two sine vectors. The measured signal is {pathName(m.p)}.
        {m.p.a.hz !== m.p.b.hz &&
          ' Different frequencies rotate at different speeds, so the sum changes over time.'}
      </p>
      <button onClick={() => m.change(compatibleSum(m.p))}>Use equal-frequency sines · A+B</button>
      <small>
        Enables both, uses A’s frequency, removes offsets and bypasses filtering. Undo restores your path.
      </small>
    </div>
  )
}

const examples = [
  'Hidden peak · 1,132.18 Hz',
  'Between bins · 1 kHz',
  'On a bin · 750 Hz',
  'Product · 750 Hz × 750 Hz',
  'Sample 750 Hz at 1 kHz',
] as const
function example(name: (typeof examples)[number]) {
  const p = initial()
  p.a.peak = 1
  p.a.hz = 750
  p.gain = 0.5
  switch (name) {
    case 'Hidden peak · 1,132.18 Hz':
      p.a.peak = 0.72
      p.a.hz = 1132.18
      p.bandMode = 'Locked'
      break
    case 'Between bins · 1 kHz':
      p.a.hz = 1000
      p.span = 2000
      break
    case 'Product · 750 Hz × 750 Hz':
      p.b = { ...p.a }
      p.mix = 'A×B'
      break
    case 'Sample 750 Hz at 1 kHz':
      p.sampler = 1000
      p.span = 500
      p.time = 0.002
      break
  }
  m.change(p)
}
export function LayoutBar() {
  return (
    <div class="layout-bar">
      <select
        aria-label="Workspace"
        value={m.layout}
        onChange={(e) => {
          const layout = layouts[e.currentTarget.selectedIndex]
          m.arrange(layout, layout === 'Mathematics' ? 'scope' : 'split')
        }}
      >
        {layouts.map((layout) => (
          <option key={layout}>{layout}</option>
        ))}
      </select>
      <select
        aria-label="Expanded screens"
        value={m.screen}
        onChange={(e) => m.arrange(m.layout, e.currentTarget.value as Screen)}
      >
        <option value="split">Split</option>
        <option value="scope">Scope</option>
        <option value="spectrum">Spectrum</option>
      </select>
      {m.screen === 'split' && (
        <input
          aria-label="Split position"
          type="range"
          min={28}
          max={78}
          value={m.split}
          onInput={(e) => {
            m.split = e.currentTarget.valueAsNumber
            m.refresh()
          }}
        />
      )}
      <button class="primary" disabled={!m.power || !m.current} onClick={() => m.fit()}>
        Auto Set
      </button>
      {m.layout === 'Analysis' && !m.lab && (
        <select
          aria-label="Try a spectrum example"
          class="example"
          disabled={!m.power}
          value=""
          onChange={(e) => {
            const selected = examples[e.currentTarget.selectedIndex - 1]
            if (selected) example(selected)
            e.currentTarget.value = ''
          }}
        >
          <option value="" disabled>
            Try a signal…
          </option>
          {examples.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      )}
      {m.layout === 'Analysis' && m.lab && (
        <button title="Keep the signal and leave the guided exercise" onClick={() => m.leaveLab()}>
          Leave lab
        </button>
      )}
      {m.panel !== 'Controls' && m.panel !== 'Visual maths' && m.panel !== 'Experiment' && (
        <button class="undo" disabled={!m.history.length} onClick={() => m.undo()}>
          Undo
        </button>
      )}
    </div>
  )
}
export function Readings() {
  const { current: r, p } = m
  if (!r) return null
  const info = axes(m.view, r, m.displays.elapsed / r.fs)
  const { dt, reciprocal } = cursorReadings(m.marks, r)
  const warning = m.view.markMode === 'time' && cursorWarning(dt, r)
  const halfCycle = m.id === 0 && halfCycleFeedback(p, r, m.marks)
  const binWarning = spectrumWarning(p, r)
  const band = spectrumBand(p, r)
  return (
    <div class="workspace-readings" style={{ visibility: m.power ? 'visible' : 'hidden' }}>
      {m.screen !== 'spectrum' && (
        <section>
          <button
            aria-label={m.screen === 'scope' ? 'Show both displays' : 'Expand scope'}
            onClick={() => m.arrange(m.layout, m.screen === 'scope' ? 'split' : 'scope')}
          >
            <Maximize2 />
            {p.plot}
          </button>
          <div>{info.bottom.join(' · ')}</div>
          {p.plot === 'Scope' && (
            <>
              <div>
                {pathName(p)} · {hz(r.fs)} · RMS {round(r.stats.rms, 5)} u · last {time(r.stats.seconds)}
              </div>
              {m.view.markMode === 'time' && (
                <div>
                  Δt {cursorTime(dt)} · 1/Δt {reciprocal ? hz(reciprocal) : '—'}
                </div>
              )}
              {m.view.markMode === 'amplitude' && <div>Δy {round(m.levels[1] - m.levels[0], 5)} u</div>}
              {m.view.markMode === 'time' || m.view.markMode === 'amplitude' ? (
                <small>
                  {warning
                    ? `${warning} Open Inspect for details.`
                    : halfCycle || 'Drag cursors or open Inspect for exact values.'}
                </small>
              ) : null}
            </>
          )}
          {p.plot === 'Unit circle' && (
            <small>Drag the point to preview an angle. Generator phase stays fixed.</small>
          )}
          {p.plot === 'Phasors' && <PhasorContext />}
        </section>
      )}
      {m.screen !== 'scope' && (
        <section>
          <button
            aria-label={m.screen === 'spectrum' ? 'Show both displays' : 'Expand spectrum'}
            onClick={() => m.arrange(m.layout, m.screen === 'spectrum' ? 'split' : 'spectrum')}
          >
            <Maximize2 />
            Spectrum · {hz(band.lo)} – {hz(band.hi)}
          </button>
          {m.id === 9 && !m.verified ? (
            <div>Predict the alias before checking the DFT.</div>
          ) : (
            <>
              <Generators />
              <BinSummary />
              {binWarning && <small class="hint">{binWarning}</small>}
            </>
          )}
          {m.bin !== undefined && (
            <div>
              Cursor · #{m.bin} · {round(r.fft.df * m.bin, 6)} Hz
            </div>
          )}
          {!(m.panel === 'Controls' && m.section === 'FFT') && <BandTools />}
          <small>
            {m.id === 7 ? 'Drag the two markers to the peaks.' : 'Drag a band to zoom. Click a bin to mark it.'}
          </small>
        </section>
      )}
    </div>
  )
}

export function screenEvents(id: 'scope' | 'spectrum') {
  const track = (e: PointerEvent, stage: 'start' | 'move') => {
    const canvas = e.currentTarget as HTMLCanvasElement
    if (stage === 'move' && !canvas.hasPointerCapture(e.pointerId)) return
    const box = canvas.getBoundingClientRect()
    if (
      m.point(id, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height, stage) &&
      stage === 'start'
    )
      canvas.setPointerCapture(e.pointerId)
  }
  const finish = (e: PointerEvent, stage: 'end' | 'cancel') => {
    const canvas = e.currentTarget as HTMLCanvasElement
    if (canvas.hasPointerCapture(e.pointerId)) {
      m.point(id, 0, 0, stage)
      canvas.releasePointerCapture(e.pointerId)
    }
  }
  return {
    onPointerDown: (e: PointerEvent) => track(e, 'start'),
    onPointerMove: (e: PointerEvent) => track(e, 'move'),
    onPointerUp: (e: PointerEvent) => finish(e, 'end'),
    onPointerCancel: (e: PointerEvent) => finish(e, 'cancel'),
    onDblClick: () => {
      if (m.panel !== 'Learn') m.expand(id)
    },
  }
}
