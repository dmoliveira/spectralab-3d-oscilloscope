import type { Lab, Section } from './lab'
import type { Camera } from './scene/bench'

export const cameras: Camera[] = ['Bench view', 'Front', 'Orbit', 'Main CRT', 'Spectrum', 'Controls', 'Rear']
type Command = {
  group: string
  name: string
  keys: string[]
  run: (m: Lab) => void
  available?: (m: Lab) => boolean
  repeat?: boolean
}

const camera = (m: Lab) => !m.fallback
const powered = (m: Lab) => m.power
const openSection = (section: Section) => (m: Lab) => {
  m.section = section
  m.selected = undefined
  m.open('Controls')
}
function view(name: string, keys: string[], run: Command['run'], repeat = false): Command {
  return {
    group: 'Camera views',
    name,
    keys,
    run,
    repeat,
    available: (m) => camera(m) && (!repeat || !m.expanded),
  }
}
function panel(name: string, key: string, run: Command['run']): Command {
  return { group: 'Workspace', name, keys: [key], run }
}
function action(name: string, key: string, run: Command['run'], available?: Command['available']): Command {
  return { group: 'Instrument', name, keys: [key], run, available }
}

export const commands: Command[] = [
  ...cameras.map((mode, i) =>
    view(
      !i ? 'Recentre · Bench view' : mode === 'Controls' ? 'Controls close-up' : mode,
      i ? [String(i)] : ['r', '0'],
      (m) => m.move(mode),
    ),
  ),
  view('Zoom in', ['+', '='], (m) => m.bench?.magnify(1.12), true),
  view('Zoom out', ['-'], (m) => m.bench?.magnify(0.89), true),
  view('Orbit left', ['arrowleft'], (m) => m.bench?.orbit(-0.12, 0), true),
  view('Orbit right', ['arrowright'], (m) => m.bench?.orbit(0.12, 0), true),
  view('Tilt up', ['arrowup'], (m) => m.bench?.orbit(0, 0.08), true),
  view('Tilt down', ['arrowdown'], (m) => m.bench?.orbit(0, -0.08), true),
  panel('Controls', 'c', (m) => m.toggle('Controls')),
  panel('Analysis / return to bench', 'w', (m) => m.arrange(m.expanded ? 'Bench' : 'Analysis')),
  panel('Expand scope', 'shift+s', (m) => m.arrange('Analysis', 'scope')),
  panel('Expand spectrum', 'shift+f', (m) => m.arrange('Analysis', 'spectrum')),
  panel('Mathematics workspace', 'shift+w', (m) => m.arrange('Mathematics', 'scope')),
  panel('Learning workspace', 'shift+l', (m) => m.arrange('Learning')),
  action(
    'Auto Set',
    'u',
    (m) => m.fit(),
    (m) => m.power && !!m.current,
  ),
  panel('Learn · explain instrument parts', 'e', (m) => m.toggle('Learn')),
  panel('Channel A', 'a', openSection('A')),
  panel('Channel B', 'b', openSection('B')),
  panel('Scope & trigger', 's', openSection('Scope')),
  panel('FFT settings', 'f', openSection('FFT')),
  panel('Display settings', 'd', openSection('Display')),
  panel('Visual maths', 'x', (m) => m.toggle('Visual maths')),
  panel('Inspect measurements', 'i', (m) => m.toggle('Inspect')),
  panel('Guided labs', 'l', (m) => m.toggle('Guided labs')),
  panel('Notebook', 'n', (m) => m.toggle('Notebook')),
  panel('Customise · themes, stickers & sound', 't', (m) => m.toggle('Customise')),
  panel('Pocket RMS meter', 'v', (m) => m.customise({ meter: !m.look.meter })),
  panel('Guide', 'g', (m) => m.toggle('Guide')),
  ...[-15, 15].map(
    (degrees): Command => ({
      group: 'Visual maths',
      name: degrees < 0 ? 'Rewind angle 15°' : 'Advance angle 15°',
      keys: [degrees < 0 ? '[' : ']'],
      run: (m) => m.stepProjection(degrees),
      available: (m) => m.hasProjection,
      repeat: true,
    }),
  ),
  {
    group: 'Visual maths',
    name: 'Reset projection',
    keys: ['shift+x'],
    run: (m) => {
      m.resetProjection()
      m.paint()
    },
    available: (m) => m.hasProjection,
  },
  action('Run / pause', 'space', (m) => m.running(!m.run), powered),
  action('Pause & step one sample', '.', (m) => m.step(), powered),
  action(
    'Capture samples',
    'k',
    (m) => m.take(),
    (m) => m.power && !!m.current && !m.capturing,
  ),
  action('Monitor sound / mute', 'm', (m) => void m.audio(), powered),
  action('Mechanical sounds', 'shift+m', (m) => void m.toggleSounds()),
  action('Power / standby', 'p', (m) => m.button('power')),
  action('Clean precision mode', 'h', (m) => {
    m.fx.clean = !m.fx.clean
    m.paint()
  }),
  action(
    'Undo',
    'mod+z',
    (m) => m.undo(),
    (m) => !!m.history.length,
  ),
  action(
    'Redo',
    'mod+shift+z',
    (m) => m.undo(true),
    (m) => !!m.future.length,
  ),
]

const keyNames: Record<string, string> = {
  arrowleft: '←',
  arrowright: '→',
  arrowup: '↑',
  arrowdown: '↓',
  space: 'Space',
  mod: /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl',
  shift: 'Shift',
}
export const keyName = (key: string) =>
  key === '+'
    ? '+'
    : key
        .split('+')
        .map((k) => keyNames[k] ?? k.toUpperCase())
        .join(' ')

export function shortcut(m: Lab, e: KeyboardEvent) {
  if (m.commandsOpen || e.defaultPrevented || e.isComposing || e.altKey || m.start) return
  const target = e.target
  if (target instanceof Element) {
    if (target.closest('input,textarea,select,[contenteditable]')) return
    if (e.key === ' ' && target.closest('button,a,summary')) return
  }
  const mod = e.metaKey || e.ctrlKey
  const key = e.key === ' ' ? 'space' : e.key.toLowerCase()
  const chord = (mod ? 'mod+' : '') + (e.shiftKey && /^[a-z]$/.test(key) ? 'shift+' : '') + key
  if (chord === '?' || chord === 'mod+k' || chord === '/') {
    e.preventDefault()
    m.showCommands()
    return
  }
  const cmd = commands.find((c) => c.keys.includes(chord))
  if (!cmd || (cmd.available && !cmd.available(m))) return
  e.preventDefault()
  if (!e.repeat || cmd.repeat) cmd.run(m)
}
