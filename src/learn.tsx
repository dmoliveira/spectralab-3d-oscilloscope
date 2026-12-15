import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { ArrowLeft, ArrowRight, CircleHelp, Lightbulb, MousePointer2 } from 'lucide-preact'
import { lab as m } from './lab'
import { explain, groups, isKnob, type Part } from './parts'
import { clamp, format } from './state'

// The part index is also the keyboard and 2D equivalent of picking a mesh.
function partEvents(id: Part) {
  const show = (event: Event) => m.preview(id, 0, 0, event.currentTarget as HTMLElement)
  const hide = (event: Event) => {
    if (m.hover?.anchor === event.currentTarget) m.preview()
  }
  return {
    title: undefined,
    'aria-description': explain(id, m).summary,
    'aria-describedby': m.hover?.anchor && m.hover.id === id ? 'part-tip' : undefined,
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType !== 'touch') show(event)
    },
    onPointerLeave: hide,
    onFocus: (event: FocusEvent) => {
      if ((event.currentTarget as HTMLElement).matches(':focus-visible')) show(event)
    },
    onBlur: hide,
    onClick: () => m.describe(id),
  }
}

export function learnEvents(id: Part) {
  if (m.panel === 'Learn') return partEvents(id)
}

export function PartHelp({ id }: { id: Part }) {
  return (
    <button
      class="mini part-help"
      id={`explain-${id}`}
      aria-label={`Explain ${explain(id, m).name}`}
      {...partEvents(id)}
    >
      <CircleHelp />
    </button>
  )
}

export function Tooltip() {
  const ref = useRef<HTMLDivElement>(null)
  const hover = m.hover
  useLayoutEffect(() => {
    const box = ref.current
    if (!hover || !box) return
    const { offsetWidth: w, offsetHeight: h } = box
    const rect = hover.anchor?.getBoundingClientRect()
    let left = hover.x + 18
    let top = hover.y - h - 16
    if (rect) {
      left = rect.left + (rect.width - w) / 2
      top = rect.top > h + 12 ? rect.top - h - 8 : rect.bottom + 8
    } else {
      if (left + w > innerWidth - 8) left = hover.x - w - 18
      if (top < 8) top = hover.y + 18
    }
    box.style.left = `${clamp(left, 8, innerWidth - w - 8)}px`
    box.style.top = `${clamp(top, 8, innerHeight - h - 8)}px`
  }, [hover])
  if (!hover) return null
  const { name, reading, summary } = explain(hover.id, m)
  return (
    <div ref={ref} class="tooltip" role="tooltip" id="part-tip">
      <div class="spread">
        {name} <strong>{reading}</strong>
      </div>
      {!m.start && (
        <>
          <p>{summary}</p>
          <small>{hover.anchor || m.panel === 'Learn' ? 'Select for an example' : 'E · Learn more'}</small>
        </>
      )}
    </div>
  )
}

// A local practice trace lets a beginner move one parameter without editing
// either signal, even when the selected channel is off or playing a different shape.
const demos = {
  hz: { min: 220, max: 880, step: 5, start: 440 },
  peak: { min: 0, max: 0.8, step: 0.01, start: 0.4 },
  phase: { min: 0, max: 360, step: 5, start: 0 },
  offset: { min: -0.4, max: 0.4, step: 0.01, start: 0 },
}
function trace({ hz = 440, peak = 0.4, phase = 0, offset = 0 }) {
  return Array.from({ length: 281 }, (_, x) => {
    const angle = ((x / 280) * 2 * (hz / 440) + phase / 360) * Math.PI * 2
    return `${x},${(50 - (offset + peak * Math.sin(angle)) * 56).toFixed(2)}`
  }).join(' ')
}
const reference = trace({})
function Practice({ kind, name }: { kind: keyof typeof demos; name: string }) {
  const { min, max, step, start } = demos[kind]
  const [n, set] = useState(start)
  const points = useMemo(() => trace({ [kind]: n }), [kind, n])
  const reading = format(`a.${kind}`, n)
  return (
    <div class="practice">
      <div class="spread">
        <b>Practice wave</b>
        <strong>{reading}</strong>
      </div>
      <svg viewBox="0 0 280 100" role="img" aria-label={`Sine wave with ${name} at ${reading}`}>
        <path d="M0 50H280 M70 0V100 M140 0V100 M210 0V100" stroke="#ffffff30" />
        <polyline points={reference} stroke="#a4b9b6" stroke-dasharray="3 4" />
        <polyline points={points} stroke="#77ffb2" />
      </svg>
      <input
        type="range"
        aria-label={`Practice ${name}`}
        aria-valuetext={reading}
        min={min}
        max={max}
        step={step}
        value={n}
        onInput={(e) => set(e.currentTarget.valueAsNumber)}
      />
      <small>Move the slider. The dashed line marks the original wave. Your instrument stays as it was.</small>
    </div>
  )
}

function openSettings(id: Part) {
  const { target } = explain(id, m)
  if (target === 'Inspect' || target === 'Notebook') m.open(target)
  else if (isKnob(id)) m.focus(id)
  else {
    m.section = target
    m.open('Controls')
    requestAnimationFrame(() => document.getElementById(`entry-${id}`)?.focus())
  }
}

function Details({ id }: { id: Part }) {
  const { name, reading, summary, detail, tryIt, target } = explain(id, m)
  const channel = target === 'A' ? m.p.a : target === 'B' ? m.p.b : undefined
  const kind = id.split('.')[1]
  const destination =
    target === 'Notebook' || target === 'Inspect' ? target : `${channel ? 'channel ' : ''}${target} controls`
  return (
    <>
      <button class="link all-parts" onClick={() => m.describe()}>
        <ArrowLeft /> All parts
      </button>
      <div class="spread part-title">
        <h2 class="learn-start" tabIndex={-1}>
          {name}
        </h2>
        <strong>{reading}</strong>
      </div>
      <b>{summary}</b>
      <p>{detail}</p>
      {kind && <Practice key={id} kind={kind as keyof typeof demos} name={name} />}
      <div class="try-part">
        <b>
          <Lightbulb /> Try this on the instrument
        </b>
        <p>{tryIt}</p>
      </div>
      {channel && !channel.enabled && (
        <small>Channel {target} is off. Turn it on in Controls before trying this.</small>
      )}
      {channel?.shape === 'White noise' && (kind === 'hz' || kind === 'phase') && (
        <small>White noise has no repeating cycle. Choose Sine to reveal this setting.</small>
      )}
      <button class="primary" onClick={() => openSettings(id)}>
        Open {destination} <ArrowRight />
      </button>
      <small>Select another part to keep exploring. Close Learn to use the instrument.</small>
    </>
  )
}

export function Learn() {
  const part = m.part
  const last = useRef<Part>()
  useLayoutEffect(() => {
    const drawer = document.querySelector('.drawerBody')
    if (!drawer) return
    const from = last.current
    last.current = part
    const previous = !part && from && drawer.querySelector<HTMLElement>(`[data-part="${from}"]`)
    if (previous) previous.focus()
    else {
      drawer.scrollTop = 0
      drawer.querySelector<HTMLElement>('.learn-start')?.focus({ preventScroll: true })
    }
  }, [part])
  if (part) return <Details id={part} />
  return (
    <>
      <h2 class="learn-start" tabIndex={-1}>
        What does this do?
      </h2>
      <p>
        Point to a part for a hint. Click or tap a screen, knob or button to see an example without changing
        your settings.
      </p>
      <div class="learn-note">
        <MousePointer2 /> Choose a part below to find it on the bench.
      </div>
      {groups.map(([group, ids]) => (
        <section class="part-group" key={group} aria-label={group}>
          <h3>{group}</h3>
          <div>
            {ids.map((id) => {
              const { name, reading } = explain(id, m)
              return (
                <button
                  key={id}
                  data-part={id}
                  aria-label={name}
                  class={m.hover?.id === id ? 'pointed' : ''}
                  {...learnEvents(id)}
                >
                  {name}
                  <small>{reading}</small>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </>
  )
}
