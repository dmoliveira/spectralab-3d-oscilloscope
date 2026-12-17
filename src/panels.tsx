import { useState } from 'preact/hooks'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Clipboard,
  Download,
  FlaskConical,
  Heart,
  Lightbulb,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-preact'
import { lab as m, type Panel } from './lab'
import { aliasFeedback, cancellationFeedback, labs, observation } from './lessons'
import { Controls, Dial, Inspect, Marks, Maths, NumberBox, TermControl } from './controls'
import { csv, download, exportData } from './io'
import { sampleNumber, share } from './state'
import { Customise } from './customise'
import { Learn } from './learn'
import { author, profile, repo, support } from './links'

const num = (i: number) => String(i + 1).padStart(2, '0')
function Labs() {
  return (
    <>
      <div class="spread">
        <small>
          {m.progress.length} of {labs.length} completed
        </small>
        <button class="link" onClick={() => m.home()}>
          Home experiment
        </button>
      </div>
      <progress aria-label="Labs completed" value={m.progress.length} max={labs.length} />
      <p>Predict, turn a dial and check the samples. You can complete every experiment muted.</p>
      {labs.map((lab, i) => {
        const done = m.progress.includes(i)
        const status = done ? 'Completed' : m.activity[i]
        return (
          <button key={lab.title} class="lab-item" onClick={() => m.lesson(i)}>
            <span class="number">{num(i)}</span>
            <span>
              <b>{lab.title}</b>
              {status && <span class={`lab-status ${done ? 'success' : ''}`}>{status}</span>}
              <small>{lab.question}</small>
            </span>
            {done ? <Check class="success" /> : <ChevronRight />}
          </button>
        )
      })}
      <button onClick={() => m.resetProgress()}>Reset lesson progress</button>
    </>
  )
}
function Experiment() {
  const l = m.lab
  if (!l) return <Labs />
  const r = m.current
  const last = m.id === labs.length - 1
  const skip = !m.passed && !m.beatDemo
  const feedback = m.id === 9 && m.verified && r && aliasFeedback(m.p, r, m.marks[0])
  return (
    <>
      <div class="spread">
        <button class="link" onClick={() => m.open('Guided labs')}>
          Lab {num(m.id)} / {labs.length}
        </button>
        <button class="link" onClick={() => m.lesson(m.id)}>
          <RotateCcw /> Restart
        </button>
      </div>
      <h2>{l.question}</h2>
      {m.beatDemo && (
        <div class="stack">
          <span class="eyebrow">Demonstration</span>
          <p>We set B to 442 Hz. Explore the spacing here, then try the lab yourself to earn credit.</p>
          <button class="primary" onClick={() => m.lesson(m.id)}>
            Try it yourself <ArrowRight />
          </button>
        </div>
      )}
      {!(m.beatDemo || m.passed || m.revealed) && (
        <div class="stack">
          <span class="eyebrow">Predict</span>
          {l.predict}
          {m.id !== 9 && (
            <input
              aria-label="Prediction"
              placeholder="Your prediction (optional)"
              maxLength={500}
              value={m.prediction}
              onInput={(e) => {
                m.prediction = e.currentTarget.value
                if (m.prediction.trim()) m.markActivity()
              }}
            />
          )}
        </div>
      )}
      {!m.beatDemo && <p>{l.task}</p>}
      {l.control === 'cursors' || l.control === 'bins' ? (
        <Marks bins={l.control === 'bins'} />
      ) : l.control === 'terms' ? (
        <TermControl />
      ) : l.control === 'cut' ? (
        <NumberBox name="Notch (Hz)" unit="Hz" n={m.p.cut} min={1} set={(cut) => m.change({ ...m.p, cut })} />
      ) : l.control === 'alias' ? (
        <>
          <NumberBox
            name="Prediction (Hz)"
            unit="Hz"
            n={m.marks[0]}
            step={1}
            show={() => m.prediction}
            set={(n) => {
              m.prediction = String(n)
              m.setMark(0, n)
            }}
          />
          <button
            onClick={() => {
              if (!m.prediction) return m.notice('Enter a frequency prediction first.')
              m.verified = true
              m.evaluate()
              m.refresh()
            }}
          >
            Check direct DFT
          </button>
          {m.verified && r && (
            <div class="stack" aria-live="polite">
              <p>Measured peak: {r.fft.peak * r.fft.df} Hz</p>
              {feedback && <p class="hint">{feedback}</p>}
            </div>
          )}
        </>
      ) : (
        <Dial id={l.control} />
      )}
      {m.id === 4 && (
        <svg class="vectors" role="img" aria-label="A and B vectors added head to tail" viewBox="0 0 300 76">
          <title>Sum of two rotating vectors</title>
          <circle cx="92" cy="38" r="31" fill="none" stroke="#525b60" />
          <path d="M30 38H157M92 6V70" stroke="#525b60" />
          <path d="M61 38H92" stroke="#75d8ee" strokeWidth="3" />
          <path
            d="M92 38h31"
            transform={`rotate(${-m.p.b.phase} 92 38)`}
            stroke="#ffbd60"
            strokeWidth="3"
            strokeDasharray="5 2"
          />
          <path
            d={`M61 38L${92 + 31 * Math.cos((m.p.b.phase * Math.PI) / 180)} ${38 - 31 * Math.sin((m.p.b.phase * Math.PI) / 180)}`}
            stroke="#75ffb2"
            strokeWidth="1.5"
          />
          <text x="172" y="33" fill="#6ed3f2">
            A
          </text>
          <text x="194" y="33" fill="#ffbd60">
            B {m.p.b.phase}°
          </text>
          <text x="172" y="53" fill="#75ffb2">
            A+B
          </text>
        </svg>
      )}
      <div class={`reading observation ${m.passed ? 'success' : ''}`}>
        {r ? observation(m.id, r) : 'Measuring…'}
      </div>
      {m.beatDemo || m.passed || m.revealed ? (
        <div class="result">
          <strong>{m.passed ? '✓ Measured successfully' : 'Explanation'}</strong>
          <p>{m.id === 4 && m.passed && r ? cancellationFeedback(r.stats.rms) : l.why}</p>
          <details>
            <summary>Show the maths</summary>
            <p>{l.maths}</p>
          </details>
          <details>
            <summary>Implementation</summary>
            <p>{l.code}</p>
          </details>
          <p>{l.extend}</p>
          {m.id === 4 && (
            <button class="primary" onClick={() => m.beats()}>
              Try 442 Hz <ArrowRight />
            </button>
          )}
          {m.id === 9 && (
            <button onClick={() => m.change({ ...m.p, sampler: 2000, span: 1000 })}>Sample at 2,000 Hz</button>
          )}
          <button onClick={() => m.log()}>Add observation to notebook</button>
        </div>
      ) : (
        <>
          {l.hints.slice(0, m.hints).map((h) => (
            <p class="hint" key={h}>
              {h}
            </p>
          ))}
          <div class="row">
            {m.hints < 2 && (
              <button
                onClick={() => {
                  m.markActivity()
                  m.hints++
                  m.refresh()
                }}
              >
                <Lightbulb />
                Hint {m.hints + 1}
              </button>
            )}
            <button
              class="link"
              onClick={() => {
                m.markActivity()
                m.revealed = true
                m.refresh()
              }}
            >
              Reveal answer
            </button>
          </div>
        </>
      )}
      <div class="row wrap">
        <button disabled={!m.history.length} onClick={() => m.undo()}>
          Undo
        </button>
        <button onClick={() => m.open('Visual maths')}>Visual maths</button>
        <button
          onClick={() => {
            if (skip) m.markActivity('Skipped')
            if (last) m.open('Guided labs')
            else m.lesson(m.id + 1)
          }}
        >
          {skip ? 'Skip' : last ? 'Finish' : 'Next'} <ArrowRight />
        </button>
      </div>
    </>
  )
}
function Files() {
  return (
    <>
      <button onClick={() => download('spectralab.json', JSON.stringify(m.p, null, 2), 'application/json')}>
        <Download />
        Download preset · JSON
      </button>
      <label class="upload">
        Import preset
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0]
            if (!file) return
            if (file.size > 1048576) {
              m.notice('Preset limit: 1 MiB')
              return
            }
            m.import(await file.text())
          }}
        />
      </label>
    </>
  )
}
const captureDate = new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium', timeStyle: 'short' })
const recoveryMessages = {
  saving: 'Saving last capture…',
  clearing: 'Clearing last capture…',
  tab: 'Available in this tab only. Local storage failed. Download before reloading or closing the tab.',
  superseded: 'Available in this tab only. A newer capture is saved in another tab. Download before reloading.',
  saved: 'Saved in this browser across lab changes and reloads. The next capture replaces this copy.',
}
function CaptureRecovery() {
  const last = m.lastCapture
  if (!last) return null
  const { id, beatDemo, date, capture } = last
  const attached = capture === m.capture
  const busy = m.recoveryState === 'saving' || m.recoveryState === 'clearing'
  return (
    <div class="stack hint">
      <div class="spread">
        <b>Last capture · {labs[id] ? `Lab ${num(id)} · ${labs[id].title}` : 'Free experiment'}</b>
        <button
          class="mini"
          aria-label="Clear last capture"
          title="Clear last capture"
          disabled={busy}
          onClick={() => void m.clearLastCapture()}
        >
          <Trash2 />
        </button>
      </div>
      <small>
        {beatDemo && 'Demonstration · '}
        {captureDate.format(date)}
      </small>
      {!attached && (
        <>
          <small>
            {sampleNumber(capture.count)} samples at {sampleNumber(capture.fs)} Hz ·{' '}
            {sampleNumber(capture.trace.count)} visible points
          </small>
          <button disabled={m.recoveryState === 'clearing'} onClick={() => m.recover()}>
            Recover last capture
          </button>
          <small>Bring back the original downloads here without changing your signal or notes.</small>
        </>
      )}
      <small aria-live="polite">{recoveryMessages[m.recoveryState]}</small>
    </div>
  )
}
function Notebook() {
  const cap = m.capture
  return (
    <>
      <label class="stack">
        Lab notes
        <textarea
          rows={4}
          maxLength={30000}
          placeholder="Prediction, change, measurement, conclusion…"
          value={m.notes}
          onInput={(e) => {
            m.notes = e.currentTarget.value
            m.persist()
          }}
        />
      </label>
      <button
        onClick={() =>
          download(
            'notebook.md',
            `# SpectraLab notebook\n\n${m.notes}\n\n[Reopen this preset](${share(m.p)})\n`,
          )
        }
      >
        <Download />
        Export Markdown
      </button>
      <h3>Sample capture</h3>
      <button data-cue disabled={!m.power || m.capturing} onClick={() => m.take()}>
        Capture &amp; pause
      </button>
      <CaptureRecovery />
      {cap && (
        <>
          {m.tracePin !== 'capture' && (
            <small class="hint">Previous capture. Sample downloads use the original data and settings.</small>
          )}
          <small>
            Trailing analysis · {sampleNumber(cap.count)} contiguous samples · {sampleNumber(cap.fs)} Hz · index{' '}
            {sampleNumber(cap.start)}. Raw float WAV preserves over-range values.
          </small>
          <div class="row">
            {(['CSV', 'WAV', 'Metadata'] as const).map((t) => (
              <button key={t} onClick={() => exportData(t, cap, m.p)}>
                {t}
              </button>
            ))}
          </div>
          {cap.trace && (
            <>
              <button onClick={() => cap.trace && download('trace.csv', csv(cap.trace), 'text/csv')}>
                Visible trace CSV
              </button>
              <small>
                Epoch {cap.trace.epoch} · {sampleNumber(cap.trace.count)} points from index{' '}
                {sampleNumber(cap.trace.start)}, including edge samples. Metadata gives the exact display,
                trigger, measurement and FFT positions.
              </small>
            </>
          )}
        </>
      )}
      <h3>Current displays</h3>
      <div class="row wrap">
        {(['scope', 'spectrum'] as const).map((s) => (
          <button
            key={s}
            onClick={() => m.displays[s].toBlob((b) => b && download(`${s}.png`, b, 'image/png'))}
          >
            {s} PNG
          </button>
        ))}
      </div>
      <h3>Local snapshots</h3>
      <input
        aria-label="Snapshot name"
        placeholder="Name this snapshot"
        maxLength={80}
        value={m.name}
        onInput={(e) => {
          m.name = e.currentTarget.value
        }}
      />
      <button class="primary" onClick={() => void m.store()}>
        Save snapshot
      </button>
      <small>
        {cap
          ? 'Save the current preset and notes with the attached samples to keep them after your next capture.'
          : 'Save the current preset and notes. Only attached samples are included.'}{' '}
        Reopening starts muted.
      </small>
      {m.entries.map((e) => (
        <div class="row entry" key={e.name}>
          <button onClick={() => m.restore(e)}>
            {e.name}
            {e.capture ? ' · samples' : ''}
          </button>
          <button aria-label={`Delete ${e.name}`} onClick={() => void m.delete(e.name)}>
            <Trash2 />
          </button>
        </div>
      ))}
      <Files />
    </>
  )
}
function Share() {
  const url = share(m.p)
  return (
    <>
      <h2>Share this experiment</h2>
      <p>
        Anyone with the link can restart these settings muted. Your notes, captured samples and listening
        permission stay here.
      </p>
      <input readOnly aria-label="Experiment link" value={url} onFocus={(e) => e.currentTarget.select()} />
      <button
        class="primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
            m.notice('Experiment link copied.')
          } catch {
            m.notice('Select and copy the link above.')
          }
        }}
      >
        <Clipboard />
        Copy link
      </button>
      {m.lab && (
        <a href={`#lab=${m.id + 1}`}>
          Open starting lab <ArrowUpRight />
        </a>
      )}
      <Files />
    </>
  )
}
const words = [
  ['Amplitude', 'Peak distance from the centre line, in normalised units (u).'],
  ['Frequency', 'Cycles per second, measured in hertz (Hz).'],
  ['Phase', 'Position within a cycle. A positive phase moves a sine to the left.'],
  ['Trigger', 'The crossing that locks the trace to a repeatable point.'],
  ['RMS', 'Root mean square. Square each sample, average and take the square root.'],
  ['FFT', 'Fast Fourier transform. Splits a finite capture into evenly spaced frequency bins.'],
  ['Leakage', 'Spreading from a tone that does not fit whole cycles into the selected window.'],
  ['Nyquist', 'Half the sample rate. Higher frequencies can masquerade as lower ones.'],
  ['PSD', 'Power spectral density. Mean square per hertz, shown in dB relative to 1 u²/Hz.'],
]
function Guide() {
  const [q, set] = useState('')
  return (
    <>
      <h2>Meet the OS-8800</h2>
      <button onClick={() => m.open('Learn')}>
        <Lightbulb /> Learn what each part does · E
      </button>
      <p>
        Scope shows the signal over time. The amber spectrum measures the frequencies in that signal. XY
        compares the two inputs. Views marked Demo illustrate the maths separately.
      </p>
      <p>
        Drag a knob upwards to increase its setting. Hold Shift for precision, or click the knob for exact
        entry. Drag the case to orbit. Double-click the case or press R to recentre.
      </p>
      <button class="primary" onClick={() => m.lesson(4)}>
        <FlaskConical />
        Try phase cancellation
      </button>
      <button onClick={() => m.home()}>Home experiment</button>
      <button onClick={() => m.showCommands()}>Keyboard shortcuts</button>
      <button onClick={() => m.open('Customise')}>Customise the bench</button>
      <button onClick={() => m.open('Visual maths')}>Visual maths presets</button>
      <button onClick={() => m.arrange('Analysis')}>Open Analysis · W</button>
      <p>
        Double-click a screen to enlarge it. Press U for Auto Set and I for measurements. Click Show peak to
        reveal a frequency outside the visible range.
      </p>
      {document.documentElement.dataset.build && <small>Build {document.documentElement.dataset.build}</small>}
      <a href="guide.html" target="_blank" rel="noreferrer">
        Learner &amp; teacher guide <ArrowUpRight />
      </a>
      <a href={`${repo}/tree/main/docs`} target="_blank" rel="noreferrer">
        Engineering notes <ArrowUpRight />
      </a>
      <h3>Glossary</h3>
      <input type="search" placeholder="Find a concept" value={q} onInput={(e) => set(e.currentTarget.value)} />
      {words
        .filter((w) => w.join(' ').toLowerCase().includes(q.toLowerCase()))
        .map(([k, v]) => (
          <details key={k}>
            <summary>{k}</summary>
            <p>{v}</p>
          </details>
        ))}
      <a href={repo} target="_blank" rel="noreferrer">
        Source on GitHub <ArrowUpRight />
      </a>
      <a href={profile} target="_blank" rel="noreferrer">
        {author} on GitHub <ArrowUpRight />
      </a>
      <a href={support} target="_blank" rel="noreferrer">
        <Heart /> Support via Stripe
      </a>
    </>
  )
}
const panels: Record<Panel, () => preact.JSX.Element> = {
  'Guided labs': Labs,
  Experiment,
  Controls,
  Inspect,
  Notebook,
  Guide,
  Learn,
  Share,
  'Visual maths': Maths,
  Customise,
}
export function Drawer({ panel }: { panel: Panel }) {
  const Body = panels[panel]
  return (
    <aside aria-label={panel}>
      <div class="drawerTitle">
        <strong>{panel === 'Learn' ? 'Learn the instrument' : panel}</strong>
        {m.lab && panel !== 'Experiment' && (
          <button class="link" onClick={() => m.open('Experiment')}>
            Back to lab
          </button>
        )}
        <button class="mini" aria-label="Close panel" onClick={() => m.closePanel()}>
          <X />
        </button>
      </div>
      <div
        class="drawerBody"
        key={panel + m.id}
        onScroll={(event) => {
          const anchor = m.hover?.anchor
          if (!anchor || !event.currentTarget.contains(anchor)) return
          if (anchor.matches(':focus-visible')) m.preview(m.hover?.id, 0, 0, anchor)
          else m.preview()
        }}
      >
        <Body />
      </div>
    </aside>
  )
}
