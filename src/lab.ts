import {
  adjust,
  clamp,
  display,
  fromLink,
  initial,
  mixes,
  normal,
  position,
  readPreset,
  round,
  sampleNumber,
  schema,
  shapes,
  spec,
  time,
  value,
  waveform,
  type Key,
  type Patch,
  type Sensitivity,
} from './state'
import { check, labs, observation, preset, type Reading } from './lessons'
import { Displays, type View } from './displays'
import type { Bench, Camera } from './scene/bench'
import { AudioMonitor } from './audio/listen'
import { Foley } from './audio/foley'
import { finishesByName, isPortrait, readAppearance, type Appearance, type Placement } from './appearance'
import { loadPortraits } from './stickers'
import { shortcut } from './commands'
import type { Part } from './parts'
import { autoSet, fitUpper, frequencyAt, outside, spectrumBand, zoomBand } from './ranges'
import { snapped, type Snap } from './cursors'
import {
  all,
  interruptedAutosave,
  pinCapture,
  readLastCapture,
  remove,
  removeLastCapture,
  save,
  saveLastCapture,
  screenRecord,
  type Capture,
  type LastCapture,
  type RecordEntry,
} from './io'

export type Panel =
  | 'Guided labs'
  | 'Experiment'
  | 'Controls'
  | 'Inspect'
  | 'Notebook'
  | 'Guide'
  | 'Learn'
  | 'Share'
  | 'Visual maths'
  | 'Customise'
export type Section = 'A' | 'B' | 'Scope' | 'FFT' | 'Display'
type Activity = 'Attempted' | 'Skipped'
export const layouts = ['Bench', 'Analysis', 'Mathematics', 'Learning'] as const
export type Screen = 'scope' | 'spectrum' | 'split'
export class Lab {
  p = initial()
  look = readAppearance()
  sticker = -1
  fx = { ...display, noise: this.look.noise }
  reduced = matchMedia('(prefers-reduced-motion: reduce)')
  power = true
  charge = 1
  powerFrame = 0
  lastPaint = 0
  run = true
  volume = 20
  muted = true
  enabling = false
  panel?: Panel
  section: Section = 'A'
  camera: Camera = 'Bench view'
  customCamera = false
  commandsOpen = false
  tab = 'Scope'
  layout: (typeof layouts)[number] = 'Bench'
  screen: Screen = 'split'
  split = 62
  bin?: number
  locks = { time: false, vertical: false, length: false }
  sensitivity: Sensitivity = 'Normal'
  snapHz = 0
  rotary = false
  intro = !this.look.meter
  fallback = false
  cameraMenu = false
  mobile = matchMedia('(max-width: 760px)').matches
  selected?: Key
  hover?: { id: Part; x: number; y: number; anchor?: HTMLElement }
  part?: Part
  beforeLearn?: { panel?: Panel; intro: boolean; selected?: Key; help?: Part; layout: Lab['layout'] }
  id = -1
  beatDemo = false
  hints = 0
  prediction = ''
  passed = false
  candidate = 0
  stable = ''
  revealed = false
  verified = false
  progress: number[] = []
  activity: (Activity | undefined)[] = []
  marks = [0, 0]
  levels = [-0.2, 0.2]
  amplitude = false
  snap: Snap = 'Free'
  brush?: [number, number]
  draggingMark?: number
  private pointBeforeClick?: () => void
  private undoClick?: () => void
  nextMark = 0
  notes = ''
  name = ''
  message = ''
  updateReady = false
  history: Patch[] = []
  future: Patch[] = []
  start?: Patch
  entries: RecordEntry[] = []
  capture?: Capture
  lastCapture?: LastCapture
  recoveryState: 'saving' | 'saved' | 'tab' | 'superseded' | 'clearing' = 'saved'
  private pendingCapture?: {
    screen: ReturnType<typeof screenRecord>
    preset: Patch
    id: number
    beatDemo: boolean
    date: number
  }
  private pinned?: ReturnType<typeof screenRecord>
  get capturing() {
    return !!this.pendingCapture
  }
  get tracePin(): View['tracePin'] {
    // A restart can repeat the same settings and indices with new arrays.
    if (this.run || this.capturing || !this.pinned || this.pinned.data !== this.current?.data) return undefined
    return this.capture?.trace?.data === this.pinned.data ? 'capture' : 'period'
  }
  speed = 0
  angle = 0
  rotation = 35
  mathsOrigin?: Patch
  worker!: Worker
  bench?: Bench
  displays!: Displays
  monitor = new AudioMonitor()
  foley = new Foley()
  frame?: Reading
  revision = 0
  refresh = () => {}
  timer = 0
  autosave = 0
  command = 0
  animation = 0
  get lab() {
    return labs[this.id]
  }
  get hasProjection() {
    return ['Phasors', 'Helix', 'Unit circle', 'Harmonic stack'].includes(this.p.plot)
  }
  get current() {
    return this.frame?.revision === this.revision ? this.frame : undefined
  }
  get expanded() {
    return this.layout !== 'Bench'
  }
  get view(): View {
    const control = this.lab?.control
    const learning = this.panel === 'Learn'
    return {
      p: this.p,
      fx: this.fx,
      power: this.power,
      charge: this.charge,
      run: this.run,
      tracePin: this.tracePin,
      volume: this.volume,
      muted: this.muted,
      learning,
      customising: this.panel === 'Customise',
      highlight: learning
        ? (this.hover?.id ?? this.part)
        : this.panel === 'Experiment' && control && control.includes('.')
          ? (control as Key)
          : this.selected,
      marks: this.amplitude && this.id !== 7 && this.id !== 0 ? this.levels : this.marks,
      markMode:
        this.id === 7
          ? 'bins'
          : this.id === 0
            ? 'time'
            : this.id !== 9 && (this.panel === 'Inspect' || this.expanded)
              ? this.amplitude
                ? 'amplitude'
                : 'time'
              : 'off',
      sensitivity: this.sensitivity,
      snapHz: this.snapHz,
      rotary: this.rotary,
      brush: this.brush,
      angle: this.angle,
      speed: this.speed,
      bin: this.bin,
      rotation: this.rotation,
    }
  }
  async init() {
    this.applyPreferences()
    this.displays = new Displays(
      document.querySelector('#scope') as HTMLCanvasElement,
      document.querySelector('#spectrum') as HTMLCanvasElement,
    )
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = ({ data }) => {
      if (data.kind === 'capture') {
        const pending = this.pendingCapture
        this.pendingCapture = undefined
        if (!pending || data.revision !== pending.screen.revision || data.epoch !== pending.screen.epoch)
          return this.refresh()
        const capture = pinCapture(data.capture, pending.screen, pending.preset)
        void this.keepLastCapture({ capture, id: pending.id, beatDemo: pending.beatDemo, date: pending.date })
        // A lab change can overtake the worker reply. Keep the recording, but
        // never attach the old samples to the new experiment automatically.
        if (data.revision !== this.revision) return this.notice('Last capture available in Notebook.')
        this.capture = capture
        this.open('Notebook')
        this.notice(`Captured ${sampleNumber(capture.count)} samples`)
        return
      }
      this.worker.postMessage({ kind: 'ready' })
      if (data.frame.revision !== this.revision) return
      const last = this.current,
        passed = this.passed
      this.frame = this.pinned?.epoch === data.frame.epoch ? { ...data.frame, ...this.pinned } : data.frame
      if (data.single && this.run) {
        this.run = false
        this.gain()
      }
      this.evaluate()
      // A locked single tone (or two locked at the same frequency) has a
      // stationary trace. Keep acquiring samples without redrawing the cabinet.
      const { p } = this
      const steady =
        last?.locked &&
        this.current?.locked &&
        last.epoch === data.frame.epoch &&
        this.run &&
        !this.speed &&
        p.filter === 'Bypass' &&
        p.plot === 'Scope' &&
        p.a.shape === 'Sine' &&
        p.a.hz >= 50 &&
        p.trigger === 'a' &&
        (p.mix === 'A' || (p.a.hz === p.b.hz && p.b.shape === 'Sine')) &&
        !this.fx.persistence
      const grain =
        this.fx.noise &&
        !this.fx.clean &&
        !this.reduced.matches &&
        !this.bench?.orbiting &&
        !document.hidden &&
        performance.now() - this.lastPaint >= 140
      if (!steady) this.paint()
      else if (grain) this.draw()
      const meterChange = this.look.meter && last?.stats.rms.toFixed(3) !== this.current?.stats.rms.toFixed(3)
      if (steady && (passed !== this.passed || this.panel === 'Inspect' || meterChange)) this.refresh()
    }
    this.worker.onerror = () => this.notice('Sample engine unavailable. Reload the laboratory.')
    const media = matchMedia('(max-width: 760px)')
    media.onchange = () => {
      this.mobile = media.matches
      this.preview()
      this.refresh()
    }
    try {
      const completed = JSON.parse(localStorage.getItem('labs-1') || '[]')
      if (Array.isArray(completed)) this.progress = labs.map((_, i) => i).filter((i) => completed.includes(i))
      const activity = JSON.parse(localStorage.getItem('lab-activity-1') || '[]')
      if (Array.isArray(activity))
        this.activity = activity.map((s) => (s === 'Attempted' || s === 'Skipped' ? s : undefined))
    } catch {}
    await this.list()
    const pending = interruptedAutosave()
    if (location.hash) this.link()
    else {
      const stored = this.entries.find((e) => e.name === 'Autosave')
      const last = pending && (!stored || pending.date > stored.date) ? pending : stored
      if (last) {
        this.notes = last.notes
        this.p = schema.parse(last.p)
        this.id = last.id
        this.beatDemo = !!last.beatDemo
        this.intro = false
        if (this.lab) this.panel = 'Experiment'
        if (last === pending) this.persist(true)
      }
      this.send(true)
      if (/\/(customise|stickers)\.html$/.test(location.pathname)) this.open('Customise')
      if (location.pathname.endsWith('/maths.html')) this.open('Visual maths')
      if (location.pathname.endsWith('/learn.html')) this.open('Learn')
      if (location.pathname.endsWith('/analysis.html')) this.arrange('Analysis')
    }
    window.addEventListener('hashchange', () => this.link())
    window.addEventListener('keydown', (e) => this.keys(e))
    document.addEventListener('fullscreenchange', () => this.refresh())
    window.addEventListener('blur', () => this.preview())
    document.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('button:not([data-cue]),summary'))
        this.foley.play('button')
    })
    document.addEventListener('input', (e) => {
      if (e.target instanceof Element && e.target.matches('select,input[type=range]')) this.foley.play('tick')
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.silence()
    })
    const canvas = document.querySelector('#bench') as HTMLCanvasElement
    // A browser dispatches two clicks before dblclick. Restore the original
    // cursor positions when those clicks were actually a request to expand.
    for (const target of [canvas, this.displays.scope, this.displays.spectrum]) {
      target.addEventListener('click', (e) => {
        if (e.detail === 1) this.undoClick = this.pointBeforeClick
        this.pointBeforeClick = undefined
      })
    }
    try {
      if (!canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' }))
        throw Error()
      const [{ Bench }] = await Promise.all([
        import('./scene/bench'),
        document.fonts.load('700 16px "Inter Variable"'),
        document.fonts.load('600 16px "IBM Plex Mono"'),
        this.look.stickers.some(({ design }) => isPortrait(design)) &&
          loadPortraits().catch(() => this.notice('Sticker sheet unavailable.')),
      ])
      this.bench = new Bench(
        canvas,
        this.displays,
        {
          button: (id) => this.button(id),
          camera: (c) => this.move(c),
          expand: (id) => this.expand(id),
          manual: (sideChanged) => {
            this.preview()
            if (!this.customCamera || this.cameraMenu || (sideChanged && this.panel === 'Customise')) {
              this.customCamera = true
              this.cameraMenu = false
              this.refresh()
            }
          },
          focus: (key) => this.focus(key),
          dial: (key, v, phase) => {
            if (phase === 'start') this.begin()
            if (phase === 'drag') this.dial(key, v)
            if (phase === 'end') this.end()
            if (phase === 'cancel') {
              this.end(true)
              if (key === 'volume') this.dial(key, v)
            }
          },
          hover: (id, x, y) => this.preview(id, x, y),
          explain: (id) => this.describe(id),
          point: (id, x, y, stage) => this.point(id, x, y, stage),
          nudge: (key, delta) => this.nudge(key, delta),
        },
        this.look,
      )
      if (this.camera !== 'Bench view') this.bench.move(this.camera)
      if (new URLSearchParams(location.search).has('diagnostics')) {
        Object.defineProperty(canvas, 'inspectPart', {
          value: (id: string) => ({
            ...this.bench?.project(id),
            camera: this.bench?.camera.position.toArray(),
            charge: this.charge,
            ...this.bench?.renderer.info.render,
            epoch: this.current?.epoch,
            index: this.current?.index,
            rms: this.current?.stats.rms,
            spectralPeak: this.current?.fft.bins[this.current.fft.peak],
          }),
        })
      }
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault()
        this.fallback = true
        this.refresh()
      })
      canvas.addEventListener('webglcontextrestored', () => {
        this.fallback = false
        this.paint()
      })
    } catch {
      this.fallback = true
    }
    this.paint()
  }
  draw() {
    this.lastPaint = performance.now()
    const v = this.view
    if (this.current) this.displays.draw(this.current, v)
    if (!this.fallback) this.bench?.update(v)
  }
  paint() {
    this.draw()
    this.refresh()
  }
  applyPreferences() {
    document.documentElement.style.setProperty('--orange', finishesByName[this.look.finish].accent)
    this.foley.level(this.look.volume)
    this.fx.noise = this.look.noise
    this.bench?.customise(this.look)
  }
  customise(next: Partial<Appearance>) {
    if (next.meter) this.intro = false
    this.look = { ...this.look, ...next }
    if (!this.look.stickers[this.sticker]) this.sticker = -1
    this.applyPreferences()
    this.paint()
    try {
      localStorage.setItem('bench-1', JSON.stringify(this.look))
    } catch {
      this.notice('Preferences apply for this visit only.')
    }
  }
  editSticker(index: number, print?: Placement) {
    this.sticker = index
    const list = this.look.stickers
    if (print && list[index] !== print) {
      this.customise({ stickers: list.map((item, i) => (i === index ? print : item)) })
    } else this.refresh()
  }
  removeSticker() {
    const index = this.sticker
    if (index < 0) return
    this.sticker = -1
    this.customise({ stickers: this.look.stickers.filter((_, i) => i !== index) })
  }
  async toggleSounds() {
    if (this.foley.enabled) this.foley.disable()
    else {
      try {
        await this.foley.enable()
        this.foley.play('button')
      } catch {
        this.notice('Mechanical sounds unavailable.')
        return
      }
    }
    if (this.panel === 'Customise') this.refresh()
    else this.notice(this.foley.enabled ? 'Mechanical sounds on' : 'Mechanical sounds off')
  }
  send(reset = false) {
    this.revision++
    this.pinned = undefined
    this.passed = false
    this.stable = ''
    if (this.command) cancelAnimationFrame(this.command)
    this.command = requestAnimationFrame(() => {
      this.worker.postMessage({
        kind: 'set',
        id: this.id,
        p: this.p,
        revision: this.revision,
        reset,
        running: this.run,
      })
      this.command = 0
    })
    this.paint()
  }
  evaluate() {
    const r = this.current
    if (!r || !this.lab || this.beatDemo || this.passed) return
    const key = JSON.stringify([this.revision, this.marks, r.epoch])
    if (!this.power || !check(this.id, this.p, r, this.marks) || (this.id === 9 && !this.verified)) {
      this.stable = ''
      return
    }
    if (this.stable !== key) {
      this.stable = key
      this.candidate = performance.now()
    }
    if (this.run && performance.now() - this.candidate < 300) return
    this.passed = true
    if (!this.progress.includes(this.id)) {
      this.progress.push(this.id)
      try {
        localStorage.setItem('labs-1', JSON.stringify(this.progress))
      } catch {}
    }
  }
  markActivity(status: Activity = 'Attempted') {
    if (!this.lab || this.beatDemo || this.progress.includes(this.id) || this.activity[this.id] === status)
      return
    this.activity[this.id] = status
    try {
      localStorage.setItem('lab-activity-1', JSON.stringify(this.activity))
    } catch {}
  }
  resetProgress() {
    this.progress = []
    this.activity = []
    try {
      localStorage.removeItem('labs-1')
      localStorage.removeItem('lab-activity-1')
    } catch {}
    this.home()
  }
  notice(str: string) {
    this.message = str
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => {
      this.message = ''
      this.refresh()
    }, 3400)
    this.refresh()
  }
  preview(id?: Part, x = 0, y = 0, anchor?: HTMLElement) {
    if (!id && !this.hover) return
    const changed = id !== this.hover?.id
    this.hover = id ? { id, x, y, anchor } : undefined
    if (changed && this.panel === 'Learn') this.bench?.update(this.view)
    this.refresh()
  }
  describe(id?: Part) {
    if (this.panel !== 'Learn') {
      this.open('Learn', id)
      return
    }
    this.part = id
    this.hover = undefined
    this.paint()
  }
  open(panel?: Panel, help?: Part) {
    if (panel === 'Learn' && this.panel !== 'Learn') {
      this.beforeLearn = {
        panel: this.panel,
        intro: this.intro,
        selected: this.selected,
        help,
        layout: this.layout,
      }
      this.layout = 'Bench'
      this.part = help ?? this.hover?.id
    } else if (panel !== 'Learn') {
      this.part = undefined
      this.beforeLearn = undefined
    }
    this.hover = undefined
    this.panel = panel
    if (panel !== 'Customise') this.sticker = -1
    this.cameraMenu = false
    if (panel) this.intro = false
    if (panel !== 'Controls') this.selected = undefined
    if (panel === 'Notebook') {
      void this.list()
      void this.findLastCapture()
    }
    if (panel === 'Visual maths') {
      this.mathsOrigin ??= this.p
      this.tab = 'Scope'
    }
    this.paint()
  }
  closePanel() {
    const previous = this.beforeLearn
    if (previous) {
      this.layout = previous.layout
      this.intro = previous.intro
      this.selected = previous.selected
      const id = previous.help ? `explain-${previous.help}` : 'learn'
      requestAnimationFrame(() => document.getElementById(id)?.focus())
    }
    this.open(previous?.panel)
  }
  toggle(panel: Panel) {
    if (this.panel === panel) this.closePanel()
    else this.open(panel)
  }
  showCommands(on = true) {
    this.preview()
    this.cameraMenu = false
    this.commandsOpen = on
    this.refresh()
  }
  move(camera: Camera) {
    this.preview()
    this.layout = 'Bench'
    this.camera = camera
    this.customCamera = false
    this.cameraMenu = false
    this.bench?.move(camera)
    this.refresh()
  }
  arrange(layout: typeof this.layout, screen: Screen = 'split') {
    if (this.panel === 'Learn') this.closePanel()
    if (layout !== 'Bench') this.sticker = -1
    this.preview()
    this.cameraMenu = false
    const switching = this.layout !== layout
    this.layout = layout
    this.screen = screen
    if (switching && layout === 'Mathematics') this.open('Visual maths')
    else if (switching && layout === 'Learning') this.open(this.lab ? 'Experiment' : 'Guided labs')
    else this.paint()
  }
  expand(id: 'scope' | 'spectrum') {
    this.undoClick?.()
    this.undoClick = undefined
    this.arrange(this.expanded ? this.layout : 'Analysis', this.expanded && this.screen === id ? 'split' : id)
  }
  fit() {
    if (!this.current) return
    const fitted = autoSet(this.p, this.current, this.locks)
    this.change(fitted)
    this.notice(
      `Auto Set · ${time(fitted.time)}/div · ${fitted.gain} u/div · centre ${fitted.pan} u · ${fitted.trigger.toUpperCase()} trigger · ${sampleNumber(fitted.sampler || fitted.size)} samples · ${fitted.bandMode === 'Locked' ? 'range locked' : 'range fitted'}`,
    )
  }
  setBand(lower: number, span: number) {
    this.change({ ...this.p, lower, span, bandMode: this.p.bandMode === 'Locked' ? 'Locked' : 'Manual' })
  }
  zoom(factor: number, shift = 0) {
    if (!this.current) return
    const { lower, span } = zoomBand(this.p, this.current, factor, shift)
    this.setBand(lower, span)
  }
  selectBin(index: number) {
    const r = this.current
    if (!r) return
    this.bin = clamp(Math.round(index), 0, r.fft.bins.length - 1)
    const f = this.bin * r.fft.df
    if (outside(spectrumBand(this.p, r), f)) {
      this.change({
        ...this.p,
        lower: 0,
        span: fitUpper(f, r.fs / 2),
        log: this.p.log && f > 0,
        bandMode: this.p.bandMode === 'Locked' ? 'Locked' : 'Manual',
      })
    } else this.paint()
  }
  // Range, plot and scale changes are presentation-only. Keep the captured
  // record, sample index and worker clock, including while paused.
  replace(p: Patch) {
    const previous = this.p
    const displayOnly = (Object.keys(p) as (keyof Patch)[]).every(
      (key) =>
        previous[key] === p[key] ||
        ['plot', 'span', 'lower', 'bandMode', 'gain', 'pan', 'log', 'scale'].includes(key),
    )
    this.p = p
    if (displayOnly) {
      if (this.id === 6 && previous.plot !== p.plot) {
        this.passed = false
        this.evaluate()
      }
      this.displays.changeView(previous, p)
      this.paint()
    } else {
      this.bin = undefined
      this.send()
    }
  }
  change(p: Patch) {
    if (JSON.stringify(this.p) === JSON.stringify(p)) return
    this.markActivity()
    if (this.p.sampler !== p.sampler) this.silence()
    if (this.p.plot !== p.plot) this.resetProjection()
    if (!this.start) this.record(this.p)
    this.replace(p)
    if (!this.start) this.persist()
  }
  record(p: Patch) {
    this.history.push(p)
    if (this.history.length > 60) this.history.shift()
    this.future = []
  }
  begin() {
    this.start ??= this.p
  }
  end(cancel = false) {
    const original = this.start
    this.start = undefined
    if (original && JSON.stringify(this.p) !== JSON.stringify(original)) {
      if (cancel) {
        this.replace(original)
      } else {
        this.record(original)
        this.persist()
        this.refresh()
      }
    }
  }
  undo(redo = false) {
    const p = (redo ? this.future : this.history).pop()
    if (p) {
      ;(redo ? this.history : this.future).push(this.p)
      if (this.p.sampler !== p.sampler) this.silence()
      if (this.p.plot !== p.plot) this.resetProjection()
      this.replace(p)
      this.persist()
    }
  }
  dial(key: Key, v: number) {
    if (!Number.isFinite(v)) return
    if (v !== value(this.p, key, this.volume)) this.foley.play('tick')
    if (key === 'volume') {
      this.volume = clamp(v, 0, 100)
      this.gain()
      this.paint()
    } else this.change(adjust(this.p, key, v))
  }
  focus(key: Key) {
    this.selected = key
    this.section = key.startsWith('a.')
      ? 'A'
      : key.startsWith('b.')
        ? 'B'
        : key === 'volume'
          ? 'Display'
          : 'Scope'
    this.open('Controls')
    requestAnimationFrame(() => document.getElementById(`entry-${key}`)?.focus())
  }
  point(id: string, u: number, v: number, stage: 'start' | 'move' | 'end' | 'cancel') {
    const r = this.current
    if (stage === 'end' || stage === 'cancel') {
      const brush = this.brush
      this.brush = undefined
      if (stage === 'end' && this.draggingMark !== undefined) this.nextMark = 1 - this.draggingMark
      this.draggingMark = undefined
      if (brush && r && stage === 'end') {
        const band = spectrumBand(this.p, r)
        const [lo, hi] = brush.map((x) => frequencyAt(band, x)).sort((a, b) => a - b)
        if (hi - lo >= Math.max(1, 2 * r.fft.df)) this.setBand(round(lo), round(hi))
        else this.selectBin(lo / r.fft.df)
      } else if (brush) this.paint()
      return false
    }
    if (!r || this.panel === 'Learn' || !this.power) return false
    if (stage === 'start') {
      const { nextMark, bin, angle, speed, passed, verified, revision } = this
      const marks = this.marks.slice(),
        levels = this.levels.slice()
      this.pointBeforeClick = () => {
        if (revision !== this.revision) return
        Object.assign(this, { nextMark, bin, angle, marks, levels, passed, verified })
        if (speed !== this.speed) this.animate(speed)
      }
    }
    const x = clamp(
      (u * (id === 'scope' ? 268 : 150) - (id === 'scope' ? 9 : 20)) / (id === 'scope' ? 250 : 122),
      0,
      1,
    )
    const y = clamp((v * 134 - 16) / 100, 0, 1)
    if (id === 'scope' && this.p.plot === 'Unit circle') {
      this.animate(0)
      const theta =
        x * 250 >= 110
          ? clamp((x * 250 - 110) / 136, 0, 1) * 360
          : (Math.atan2(50 - y * 100, x * 250 - 54) * 180) / Math.PI
      this.angle = (theta - this.p.a.phase + 360) % 360
      this.paint()
      return true
    }
    const mode = this.view.markMode
    if (id === 'spectrum' && mode !== 'bins' && (this.expanded || this.panel === 'Inspect')) {
      if (stage === 'start') this.brush = [x, x]
      else if (this.brush) this.brush[1] = x
      this.paint()
      return true
    }
    if (mode === 'off' || (mode === 'bins' ? id !== 'spectrum' : id !== 'scope' || this.p.plot !== 'Scope'))
      return false
    const span = 10 * this.p.time
    const band = spectrumBand(this.p, r)
    const val =
      mode === 'bins'
        ? round(frequencyAt(band, x), 1)
        : mode === 'amplitude'
          ? round(this.p.pan + (0.5 - y) * 8 * this.p.gain, 5)
          : snapped(x * span, span, r, this.snap)
    if (stage === 'start') {
      const scale = mode === 'bins' ? band.hi - band.lo : mode === 'amplitude' ? 8 * this.p.gain : span
      const [a, b] = this.view.marks.map((t) => Math.abs(t - val))
      this.draggingMark = a !== b && Math.min(a, b) < 0.035 * scale ? (a < b ? 0 : 1) : this.nextMark
    }
    if (this.draggingMark === undefined) return false
    if (mode === 'amplitude') {
      this.levels[this.draggingMark] = val
      this.paint()
    } else this.setMark(this.draggingMark, val)
    return true
  }
  setMark(index: number, n: number) {
    this.marks[index] = n
    if (this.id === 0 || this.id === 7 || this.id === 9) {
      this.markActivity()
      this.passed = false
      this.verified = false
      this.evaluate()
    }
    this.paint()
  }
  button(id: string) {
    if (id === 'power') {
      this.power = !this.power
      this.foley.play(this.power ? 'on' : 'off')
      this.rampPower()
      this.silence()
      this.running(this.power)
      return
    }
    if (!this.power) return
    this.foley.play('button')
    const p = this.p
    if (id === 'a' || id === 'b') this.change({ ...p, [id]: { ...p[id], enabled: !p[id].enabled } })
    if (id === 'shapeA' || id === 'shapeB') {
      const c = id === 'shapeA' ? 'a' : 'b'
      const next = shapes[(shapes.indexOf(p[c].shape) + 1) % shapes.length]
      this.change({ ...p, [c]: waveform(p[c], next) })
    }
    if (id === 'mix') this.change({ ...p, mix: mixes[(mixes.indexOf(p.mix) + 1) % mixes.length] })
    if (id === 'trigger')
      this.change({ ...p, trigger: p.trigger === 'a' ? 'b' : p.trigger === 'b' ? 'result' : 'a' })
    if (id === 'mute') void this.audio()
  }
  // Switch acquisition immediately. Only the residual energy in the lamps and tubes decays.
  rampPower() {
    cancelAnimationFrame(this.powerFrame)
    const from = this.charge,
      to = Number(this.power)
    if (this.reduced.matches || this.fx.clean) {
      this.charge = to
      return
    }
    const start = performance.now(),
      duration = this.power ? 780 : 940
    const tick = (now: number) => {
      const t = clamp((now - start) / duration, 0, 1)
      const progress = Math.expm1(-4 * t) / Math.expm1(-4)
      this.charge = from + (to - from) * progress
      this.draw()
      if (t < 1) this.powerFrame = requestAnimationFrame(tick)
    }
    this.powerFrame = requestAnimationFrame(tick)
  }
  running(on: boolean) {
    this.run = on && this.power
    if (this.run) this.pinned = undefined
    this.gain()
    this.worker.postMessage({ kind: 'run', running: this.run })
    this.paint()
  }
  step() {
    if (!this.power) return
    const pin = this.tracePin
    this.pinned = undefined
    // The worker pauses and advances atomically. Sending a separate Pause
    // would publish an unpinned sweep before the one-sample advance.
    this.run = false
    this.gain()
    this.worker.postMessage({ kind: 'step' })
    if (pin === 'period') this.notice('Marked trace released. Step shows the latest available sweep.')
    if (pin === 'capture') this.notice('Captured trace released. The original samples are in Notebook.')
  }
  gain() {
    this.monitor.level(this.run && !this.muted && !this.p.sampler ? this.volume : 0)
  }
  silence() {
    this.muted = true
    this.gain()
    this.refresh()
  }
  async audio() {
    if (!this.muted) {
      this.silence()
      return
    }
    if (this.p.sampler) {
      this.notice('The teaching sampler is visual only.')
      return
    }
    if (!this.power || this.enabling) return
    const resume = !this.run
    this.enabling = true
    try {
      await this.monitor.enable(this.worker, () => this.silence())
      if (this.power && !this.p.sampler && !document.hidden) {
        this.muted = false
        // The initial audio buffers can already complete an armed Single.
        // Sending another Run after attaching the port would arm it twice.
        if (resume && !this.run) this.running(true)
        else this.gain()
      }
    } catch {
      this.notice('Audio unavailable. All measurements work muted.')
    }
    this.enabling = false
    this.refresh()
  }
  load(p: Patch, id = -1, beatDemo = false) {
    this.end()
    this.silence()
    this.power = true
    cancelAnimationFrame(this.powerFrame)
    this.charge = 1
    this.mathsOrigin = undefined
    this.id = id
    this.beatDemo = beatDemo
    this.capture = undefined
    this.p = p
    this.history = []
    this.bin = undefined
    this.future = []
    this.marks = [0, 0]
    this.amplitude = false
    this.levels = [-0.2, 0.2]
    this.brush = undefined
    this.draggingMark = undefined
    this.nextMark = 0
    this.hints = 0
    this.prediction = ''
    this.passed = false
    this.revealed = false
    this.verified = false
    this.intro = false
    this.selected = undefined
    this.beforeLearn = undefined
    this.part = undefined
    this.panel = this.lab ? 'Experiment' : undefined
    this.sticker = -1
    if (this.layout === 'Learning' && this.lab) this.screen = 'split'
    else this.move('Bench view')
    this.tab = id === 7 ? 'Spectrum' : 'Scope'
    this.resetProjection()
    this.run = true
    this.send(true)
    this.persist(true)
  }
  home() {
    this.load(initial())
    this.intro = true
    this.refresh()
  }
  lesson(id: number) {
    this.load(preset(id), id)
  }
  leaveLab() {
    // Hidden tones and alias prediction use the time-cursor slots for Hz.
    if (this.id === 7 || this.id === 9) this.marks = [0, 0]
    this.id = -1
    this.beatDemo = false
    this.passed = false
    this.verified = false
    if (this.panel === 'Experiment') this.open()
    else this.paint()
    this.persist(true)
  }
  beats() {
    this.mathsOrigin = undefined
    this.record(this.p)
    this.p = { ...this.p, b: { ...this.p.b, hz: 442 }, time: 0.3 }
    this.id = 5
    this.beatDemo = true
    this.prediction = ''
    this.hints = 0
    this.revealed = false
    // The lesson changes even if the learner already dialled in 442 Hz.
    this.send()
    this.persist(true)
    this.open('Experiment')
  }
  resetProjection() {
    this.animate(0)
    this.angle = 0
    this.rotation = 35
  }
  stepProjection(degrees: number) {
    this.animate(0)
    this.angle += degrees
    this.paint()
  }
  animate(speed: number) {
    this.speed = speed
    cancelAnimationFrame(this.animation)
    let then = performance.now()
    const tick = (now: number) => {
      if (this.run) this.angle += Math.min(100, now - then) * 0.09 * speed
      then = now
      this.animation = requestAnimationFrame(tick)
    }
    if (speed) this.animation = requestAnimationFrame(tick)
  }
  link() {
    try {
      if (!location.hash) this.home()
      else if (/^#lab=([1-9]|1[01])$/.test(location.hash)) this.lesson(Number(location.hash.slice(5)) - 1)
      else this.load(fromLink(location.hash))
    } catch {
      this.notice('Invalid preset. Your current experiment is intact.')
      if (!this.revision) this.send(true)
    }
  }
  import(text: string) {
    try {
      this.load(readPreset(text))
      this.notice('Opened preset · muted')
    } catch {
      this.notice('Invalid preset. Check the file version and values.')
    }
  }
  freezeTrace() {
    // Keep the exact screen that was clicked while the worker stops and
    // refreshes the trailing measurements and FFT at its final sample.
    if (this.current) this.pinned = screenRecord(this.current)
    this.running(false)
  }
  take() {
    if (!this.power || !this.current || this.capturing) return
    this.foley.play('capture')
    this.pendingCapture = {
      // Order captures across tabs by the click, not by the worker reply.
      date: performance.timeOrigin + performance.now(),
      screen: screenRecord(this.current),
      preset: this.p,
      id: this.id,
      beatDemo: this.beatDemo,
    }
    this.freezeTrace()
    this.worker.postMessage({ kind: 'capture' })
  }
  private async keepLastCapture(record: LastCapture) {
    this.lastCapture = record
    this.recoveryState = 'saving'
    try {
      const saved = await saveLastCapture(record)
      if (this.lastCapture === record) this.recoveryState = saved ? 'saved' : 'superseded'
    } catch {
      // Keep the in-memory copy across experiment changes even without storage.
      if (this.lastCapture === record) this.recoveryState = 'tab'
    }
    this.refresh()
  }
  private async findLastCapture() {
    const before = this.lastCapture
    if (this.recoveryState !== 'saved' || (before && before.capture === this.capture)) return
    try {
      const last = await readLastCapture()
      if (this.lastCapture !== before || this.recoveryState !== 'saved' || last?.date === before?.date) return
      this.lastCapture = last
      this.refresh()
    } catch {
      this.notice('Could not check this browser for the last capture.')
    }
  }
  recover() {
    if (!this.lastCapture) return
    this.capture = this.lastCapture.capture
    this.notice('Original sample downloads recovered. The current signal is unchanged.')
  }
  async clearLastCapture() {
    const last = this.lastCapture
    if (!last || this.recoveryState === 'saving' || this.recoveryState === 'clearing') return
    if (this.recoveryState === 'saved') {
      this.recoveryState = 'clearing'
      this.refresh()
      try {
        const stored = await removeLastCapture(last.date)
        if (last !== this.lastCapture) return
        if (stored && stored.date !== last.date) {
          this.lastCapture = stored
          this.recoveryState = 'saved'
          return this.notice('A newer capture from another tab is available in Notebook.')
        }
      } catch {
        if (last !== this.lastCapture) return
        this.recoveryState = 'saved'
        return this.notice('Could not clear the last capture. Try again.')
      }
    }
    if (last !== this.lastCapture) return
    this.lastCapture = undefined
    this.recoveryState = 'saved'
    if (this.capture === last.capture) {
      if (this.tracePin === 'capture') {
        this.pinned = undefined
        this.running(false)
      }
      this.capture = undefined
    }
    this.notice('Last capture cleared. Named snapshots kept.')
  }
  async list() {
    try {
      this.entries = (await all()).sort((a, b) => b.date - a.date)
      this.refresh()
    } catch {
      this.notice('Local storage unavailable. Download your experiment instead.')
    }
  }
  persist(immediate = false) {
    clearTimeout(this.autosave)
    // Commit a change of experiment now. Only batch consecutive edits within it.
    if (immediate) void this.store(true)
    else this.autosave = window.setTimeout(() => void this.store(true), 500)
  }
  async store(auto = false) {
    const name = auto ? 'Autosave' : this.name.trim() || `Experiment ${this.entries.length + 1}`
    if (!auto && (name === 'Autosave' || this.entries.some((e) => e.name === name))) {
      this.notice('Choose a new snapshot name.')
      return
    }
    const entry = {
      date: performance.timeOrigin + performance.now(),
      p: this.p,
      notes: this.notes,
      id: this.id,
      beatDemo: this.beatDemo,
      camera: this.camera,
      name,
      capture: auto ? undefined : this.capture,
    }
    try {
      await save(entry)
      if (!auto) {
        this.name = ''
        this.notice('Snapshot saved locally.')
        await this.list()
      }
    } catch {
      this.notice('Could not save locally. Download a copy.')
    }
  }
  restore(entry: RecordEntry) {
    this.notes = entry.notes
    this.load(schema.parse(entry.p), entry.id, entry.beatDemo)
    this.move(entry.camera)
    this.capture = entry.capture
    if (this.capture && !this.capture.trace) this.capture.legacyPreset ??= entry.p
    this.notice(
      entry.capture ? 'Preset restarted. Original samples are in Notebook.' : 'Snapshot restored · muted',
    )
  }
  async delete(name: string) {
    await remove(name)
    await this.list()
  }
  log() {
    if (!this.lab || !this.current) return
    this.notes += `\n### ${this.lab.title}${this.beatDemo ? ' · Demonstration' : ''}\nPrediction: ${this.prediction || '—'}\n${observation(this.id, this.current)}\nConclusion: \n`
    this.persist()
    this.open('Notebook')
  }
  async fullscreen() {
    const exiting = !!document.fullscreenElement
    try {
      if (exiting) await document.exitFullscreen()
      else if (document.fullscreenEnabled && document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen()
      else this.notice('Fullscreen is unavailable in this browser or window.')
    } catch {
      this.notice(
        exiting
          ? 'Could not exit fullscreen. Try the browser’s fullscreen control.'
          : 'Could not enter fullscreen. Check your browser’s site permissions.',
      )
    }
  }
  keys(e: KeyboardEvent) {
    if (this.commandsOpen || e.isComposing) return
    if (e.key === 'Escape') {
      if (this.start) {
        this.end(true)
        return
      }
      if (document.fullscreenElement) return void this.fullscreen()
      if (this.cameraMenu) {
        this.cameraMenu = false
        this.refresh()
      } else if (this.sticker >= 0) this.editSticker(-1)
      else if (this.panel === 'Learn') this.closePanel()
      else if (this.expanded) {
        if (this.panel) this.closePanel()
        else this.arrange('Bench')
      } else if (this.customCamera || this.camera !== 'Bench view') this.move('Bench view')
      else this.open()
      return
    }
    shortcut(this, e)
  }
  slider(key: Key, u: number) {
    this.dial(key, normal(key, u))
  }
  fraction(key: Key) {
    return position(key, value(this.p, key, this.volume))
  }
  nudge(key: Key, delta: number) {
    this.dial(key, round(value(this.p, key, this.volume) + spec(key).step * delta))
  }
}
export const lab = new Lab()
