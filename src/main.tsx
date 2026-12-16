import { render } from 'preact'
import { useReducer } from 'preact/hooks'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Box,
  Camera as CameraIcon,
  ChevronDown,
  CircleHelp,
  FlaskConical,
  GraduationCap,
  Heart,
  Keyboard,
  PanelsTopLeft,
  Maximize,
  Minus,
  Mouse,
  NotebookPen,
  Palette,
  Pause,
  Play,
  Plus,
  Power,
  RotateCcw,
  ScanLine,
  Share2,
  SlidersHorizontal,
  StepForward,
  Volume2,
  VolumeX,
  Activity as WaveIcon,
} from 'lucide-preact'
import { version } from '../package.json'
import { lab as m } from './lab'
import { Drawer } from './panels'
import { repo, support } from './links'
import { cameras } from './commands'
import { Shortcuts } from './shortcuts'
import { Meter } from './meter'
import { StickerHandles } from './sticker-handles'
import { Tabs } from './controls'
import { learnEvents, Tooltip } from './learn'
import { LayoutBar, Readings, screenEvents, SignalNote } from './workspace'
import '@fontsource/ibm-plex-mono/latin-600.css'
import './style.css'
import './bench.css'
import './learn.css'
import './workspace.css'

function Header() {
  const inLab = m.panel === 'Experiment' || m.panel === 'Guided labs'
  return (
    <header>
      <button class="brand" onClick={() => m.home()} aria-label="SpectraLab home experiment">
        <img src="mark.svg" alt="" />
        SpectraLab
      </button>
      <nav aria-label="Laboratory">
        <button aria-current={!inLab && m.panel !== 'Notebook' ? 'page' : undefined} onClick={() => m.open()}>
          <WaveIcon />
          <span>Instrument</span>
        </button>
        <button
          aria-label="Guided labs"
          aria-current={inLab ? 'page' : undefined}
          title="Guided labs · L"
          onClick={() => m.toggle('Guided labs')}
        >
          <BookOpen />
          <span>Guided labs</span>
        </button>
        <button
          aria-label="Notebook"
          aria-current={m.panel === 'Notebook' ? 'page' : undefined}
          title="Notebook · N"
          onClick={() => m.toggle('Notebook')}
        >
          <NotebookPen />
          <span>Notebook</span>
        </button>
      </nav>
      <div class="right">
        <button
          class="customise"
          title="Customise the bench · T"
          aria-label="Customise"
          aria-pressed={m.panel === 'Customise'}
          onClick={() => m.toggle('Customise')}
        >
          <Palette />
          <span>Customise</span>
        </button>
        <button title="Guide · G" aria-label="Guide" onClick={() => m.toggle('Guide')}>
          <CircleHelp />
          <span>Guide</span>
        </button>
        <button title="Share" aria-label="Share" onClick={() => m.toggle('Share')}>
          <Share2 />
          <span>Share</span>
        </button>
        <i />
        <button
          class={`audio ${m.muted ? '' : 'listening'}`}
          title="Signal monitor · M"
          aria-label={m.muted ? 'Enable audio' : 'Mute audio'}
          onClick={() => void m.audio()}
          {...learnEvents('mute')}
        >
          {m.muted ? <VolumeX /> : <Volume2 />}
          <span>{m.muted ? (m.foley.enabled ? 'Signal off' : 'Muted') : 'Sound on'}</span>
        </button>
      </div>
    </header>
  )
}
function Bar() {
  return (
    <div class="bar">
      <div class="group views">
        {!m.fallback && !m.expanded && (
          <>
            <button
              class="view"
              title="Camera views · 0–6"
              aria-expanded={m.cameraMenu}
              aria-label="Camera view"
              onClick={() => {
                m.cameraMenu = !m.cameraMenu
                m.refresh()
              }}
            >
              <Box />
              <span>{m.customCamera ? 'Custom' : m.camera}</span>
              <ChevronDown size={14} />
            </button>
            {m.cameraMenu && (
              <div class="menu">
                {cameras.map((c, i) => (
                  <button
                    key={c}
                    aria-label={c}
                    aria-pressed={!m.customCamera && m.camera === c}
                    onClick={() => m.move(c)}
                  >
                    <span>{c}</span>
                    <kbd>{i}</kbd>
                  </button>
                ))}
                <div class="view-tip">Drag to orbit · R to recentre</div>
              </div>
            )}
            <i />
            <button title="Zoom out · −" aria-label="Zoom out" onClick={() => m.bench?.magnify(0.89)}>
              <Minus />
            </button>
            <button title="Zoom in · +" aria-label="Zoom in" onClick={() => m.bench?.magnify(1.12)}>
              <Plus />
            </button>
            <button
              title="Recentre camera · R"
              aria-label="Reset camera"
              aria-keyshortcuts="R 0"
              onClick={() => m.move('Bench view')}
            >
              <RotateCcw />
            </button>
          </>
        )}
        <button
          class="layout-toggle"
          aria-label={m.expanded ? 'Return to bench' : 'Analysis'}
          title={m.expanded ? 'Return to bench · W' : 'Expand the displays · W'}
          aria-keyshortcuts="W"
          onClick={() => m.arrange(m.expanded ? 'Bench' : 'Analysis')}
        >
          <PanelsTopLeft />
          <span>{m.expanded ? 'Bench' : 'Analysis'}</span>
        </button>
        <button
          class="math"
          aria-label="Visual maths"
          title="Visual maths · X"
          onClick={() => m.toggle('Visual maths')}
        >
          ƒ<span>(x)</span>
        </button>
      </div>
      <div class="barRight">
        <div class="group transport">
          <button
            class="run"
            title={m.power ? 'Run / pause · Space' : 'Power on · P'}
            data-cue={!m.power || undefined}
            aria-label={m.power ? (m.run ? 'Pause' : 'Run') : 'Power on'}
            onClick={() => (m.power ? m.running(!m.run) : m.button('power'))}
            {...learnEvents(m.power ? 'run' : 'power')}
          >
            <em class={m.run ? 'live' : ''} />
            <span>{m.power ? (m.run ? 'Running' : 'Paused') : 'Power on'}</span>
            {!m.power ? <Power /> : m.run ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          {!m.run && m.power && (
            <button
              aria-label="Step"
              title="Advance one sample · ."
              onClick={() => m.step()}
              {...learnEvents('step')}
            >
              <StepForward />
            </button>
          )}
          <i />
          <button
            data-cue
            title="Capture · K"
            aria-label="Capture"
            disabled={m.panel !== 'Learn' && (!m.power || m.capturing)}
            onClick={() => m.take()}
            {...learnEvents('capture')}
          >
            <CameraIcon />
          </button>
          <button
            aria-label="Inspect"
            title="Inspect · I"
            onClick={() => m.toggle('Inspect')}
            {...learnEvents('inspect')}
          >
            <ScanLine />
          </button>
        </div>
        <button
          id="learn"
          class="openControls"
          title="Learn what each part does · E"
          aria-pressed={m.panel === 'Learn'}
          aria-keyshortcuts="E"
          onClick={() => m.toggle('Learn')}
        >
          <GraduationCap />
          Learn
        </button>
        <button
          class="openControls"
          title="Controls · C"
          aria-label="Controls"
          onClick={() => m.toggle('Controls')}
        >
          <SlidersHorizontal />
          <span>Controls</span>
        </button>
      </div>
    </div>
  )
}
function Welcome() {
  return (
    <section class="welcome" aria-label="Quick experiment">
      <div class="flask">
        <FlaskConical />
      </div>
      <div class="question">
        <div class="eyebrow">Quick experiment</div>
        <h1>Can you make the wave disappear?</h1>
      </div>
      <div class="welcomeActions">
        <button class="primary" onClick={() => m.lesson(4)}>
          Try it <ArrowRight />
        </button>
        <button
          class="free"
          onClick={() => {
            m.intro = false
            m.refresh()
          }}
        >
          Explore freely
        </button>
      </div>
    </section>
  )
}
function App() {
  const [, update] = useReducer((n) => n + 1, 0)
  m.refresh = () => update(undefined)
  const flat = m.expanded || m.fallback || m.mobile
  const learning = m.panel === 'Learn'
  const customising = m.panel === 'Customise'
  return (
    <>
      <Header />
      <main
        class={`${m.panel ? 'drawer' : ''} ${m.fallback ? 'fallback' : ''} ${m.expanded ? 'expanded' : customising || learning ? 'styling' : ''}`}
      >
        <div class="workspace" data-room={m.look.room}>
          <Bar />
          {m.expanded && <LayoutBar />}
          <div class="stage" hidden={m.expanded}>
            <div class="shadow" />
            <canvas
              id="bench"
              aria-label={
                learning
                  ? 'Select a part on the OS-8800 or choose it in Learn.'
                  : 'Orbitable SpectraLab OS-8800. Use Controls for keyboard operation.'
              }
            />
            {customising && m.bench && !m.expanded && !m.fallback && !!m.look.stickers.length && (
              <StickerHandles bench={m.bench} />
            )}
          </div>
          <SignalNote />
          <div
            class="flat"
            hidden={!flat}
            data-screen={m.screen}
            style={{ '--split': `${m.split}fr ${100 - m.split}fr` }}
          >
            {!m.expanded && (
              <Tabs
                choices={['Scope', 'Spectrum', 'Maths']}
                active={m.tab}
                select={(t) => {
                  if (t === 'Maths') {
                    m.tab = 'Scope'
                    m.open('Visual maths')
                  } else {
                    m.tab = t
                    m.refresh()
                  }
                }}
              />
            )}
            {(['scope', 'spectrum'] as const).map((id) => (
              <div
                class="screen"
                key={id}
                hidden={m.expanded ? m.screen !== 'split' && m.screen !== id : m.tab.toLowerCase() !== id}
              >
                <canvas id={id} aria-label={id} {...screenEvents(id)} {...learnEvents(id)} />
              </div>
            ))}
            {m.expanded && <Readings />}
          </div>
          <div class={`bottom ${m.look.meter && !m.intro ? 'with-meter' : ''}`} hidden={m.expanded}>
            {m.look.meter && !m.intro && (!m.mobile || !m.panel) && <Meter />}
            {m.intro ? (
              <Welcome />
            ) : m.lab && m.panel !== 'Experiment' ? (
              <button class="back" onClick={() => m.open('Experiment')}>
                <FlaskConical />
                {m.lab.title} <ArrowRight />
              </button>
            ) : null}
          </div>
          <footer>
            <div>
              {m.expanded
                ? 'W · Return to bench   /   I · Inspect   /   F · FFT settings'
                : !m.fallback &&
                  (customising && m.sticker >= 0 ? (
                    <>
                      <Mouse /> On sticker <b>·</b> Drag to move <b>·</b> Scroll to resize <b>·</b>
                      <kbd>Shift</kbd> + scroll to rotate
                    </>
                  ) : (
                    <>
                      <Mouse /> Drag to orbit <b>·</b> Scroll to zoom <b>·</b>{' '}
                      {learning ? 'Click a part to learn' : 'Shift-drag for fine adjustment'} <b>·</b>
                      <button onClick={() => m.move('Bench view')}>
                        <kbd>R</kbd> Recentre
                      </button>
                    </>
                  ))}
            </div>
            <span class="release" title="SpectraLab version and build">
              v{version} <span>· {document.documentElement.dataset.build ?? 'dev'}</span>
            </span>
            <a href={repo} target="_blank" rel="noreferrer">
              GitHub <ArrowUpRight />
            </a>
            <button
              aria-label="Shortcuts"
              title="Search commands · ? or Ctrl/⌘ K"
              onClick={() => m.showCommands()}
            >
              <Keyboard />
              <span>Shortcuts</span> <kbd>?</kbd>
            </button>
            <a href={support} target="_blank" rel="noreferrer">
              <Heart />
              Support
            </a>
            <button
              title="Fullscreen"
              aria-label="Fullscreen"
              onClick={() =>
                void (document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen())
              }
            >
              <Maximize />
            </button>
          </footer>
        </div>
        {!!m.panel && <Drawer panel={m.panel} />}
        {m.hover && (m.hover.anchor || learning || !m.mobile) && <Tooltip />}
        <div role="status" class={m.message ? 'toast' : ''}>
          {m.message}
        </div>
        {m.updateReady && !m.message && (
          <section class="toast update" aria-label="App update">
            <span>Update ready</span>
            <button onClick={() => location.reload()}>Reload</button>
            <button
              onClick={() => {
                m.updateReady = false
                m.refresh()
              }}
            >
              Later
            </button>
          </section>
        )}
        {m.commandsOpen && <Shortcuts />}
      </main>
    </>
  )
}
render(<App />, document.getElementById('app') as HTMLElement)
void m.init()
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const workers = navigator.serviceWorker
  workers.addEventListener('message', ({ data }) => {
    if (data?.type !== 'spectralab:ready') return
    // Keep a live experiment intact until the user chooses to reload.
    m.updateReady = data.build !== document.documentElement.dataset.build
    m.refresh()
  })
  workers
    .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
    .then((registration) => {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine) void registration.update().catch(() => {})
      })
    })
    .catch(() => m.notice('Offline cache unavailable.'))
}
