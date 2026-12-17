import type { Lab, Section } from './lab'
import { format, sampleNumber, spec, time, value, type Key } from './state'

export const groups = [
  ['Screens', ['scope', 'spectrum']],
  ['Channel A', ['a', 'shapeA', 'a.hz', 'a.peak', 'a.phase', 'a.offset']],
  ['Channel B', ['b', 'shapeB', 'b.hz', 'b.peak', 'b.phase', 'b.offset']],
  ['Scale & trigger', ['time', 'gain', 'trigger', 'level']],
  ['Mix & monitor', ['mix', 'mute', 'volume', 'meter']],
  ['Power & samples', ['power', 'run', 'rate', 'step', 'capture', 'inspect']],
] as const
export type Part = (typeof groups)[number][1][number]
export type Knob = Extract<Part, Key>
const ids = new Set<string>(groups.flatMap(([, parts]) => [...parts]))
export const isPart = (id: string): id is Part => ids.has(id)
export const isKnob = (id: Part): id is Knob =>
  id.includes('.') || id === 'time' || id === 'gain' || id === 'level' || id === 'volume'

type Explanation = {
  name: string
  reading: string
  summary: string
  detail: string
  tryIt: string
  target: Section | 'Inspect' | 'Notebook'
}

// Both the short hint and the full lesson describe the same part and live setting.
export function explain(id: Part, lab: Lab): Explanation {
  const { p, power, run, muted, volume, current } = lab
  const rate = current?.fs ?? (p.sampler || 48000)
  const setting = (key: Knob) => format(key, value(p, key, volume))
  switch (id) {
    case 'scope':
      return {
        name: 'Oscilloscope',
        reading: p.plot,
        summary: 'The left screen shows the shape of a signal. In Scope view, time runs to the right.',
        detail: `Read the mint line like a drawing made by a moving pen. Higher means a larger value. Each square across is ${time(p.time)}, so the ten squares show ${time(p.time * 10)} in total.`,
        tryIt:
          'Choose Scope view and solo a sine. The time between neighbouring crests is its period. For a mix, look for the whole pattern to repeat.',
        target: 'Scope',
      }
    case 'spectrum':
      return {
        name: 'Spectrum analyser',
        reading: `${p.sampler ? 'DFT' : 'FFT'} · ${p.scale}`,
        summary: 'The amber screen separates the measured result into the frequencies that make it up.',
        detail:
          'Think of picking out notes in a chord. Left to right goes from low to high pitch. Taller peaks mean stronger contributions. The FFT (fast Fourier transform) is the calculation that finds them.',
        tryIt:
          'Solo a 440 Hz sine on A. Find the bin near 440 Hz. Switch to Square, then choose Auto in FFT to see the extra peaks. Show peak brings a hidden peak into view.',
        target: 'FFT',
      }
    case 'a':
    case 'b': {
      const ch = id === 'a' ? 'A' : 'B'
      return {
        name: `Channel ${ch}`,
        reading: p[id].enabled ? 'On' : 'Off',
        summary: `Switches signal ${ch} on or off. Each channel makes its own wave.`,
        detail: `Think of A and B as two musicians. You can set their notes separately. The Mix button decides which ones reach the screens, so turning ${ch} on alone may not change the result.`,
        tryIt: `Choose Solo ${ch} to hear or see only this channel. Turn ${ch} off and watch the line go flat. Turn it back on to bring the wave back.`,
        target: ch,
      }
    }
    case 'shapeA':
    case 'shapeB': {
      const ch = id === 'shapeA' ? 'A' : 'B'
      return {
        name: `${ch} Waveform`,
        reading: p[id === 'shapeA' ? 'a' : 'b'].shape,
        summary: 'Chooses the shape of the wave, much like changing instruments on the same note.',
        detail:
          'A sine is a smooth rise and fall. A square wave jumps between two levels. Those sharp corners need extra frequencies, which is why a square sounds buzzier.',
        tryIt: `Solo ${ch}. Switch Waveform from Sine to Square without changing Frequency. Look for flat tops in place of rounded crests.`,
        target: ch,
      }
    }
    case 'time':
      return {
        name: 'Time / div',
        reading: setting(id),
        summary: 'Sets how much time fits in one horizontal grid square.',
        detail: `“Div” means division, or one large square. Ten divisions at ${time(p.time)} show ${time(p.time * 10)}. A smaller number zooms in on a shorter slice of time.`,
        tryIt:
          'In Scope view, change 500 µs to 1 ms. Twice as much time fits across the screen. Count the waves: the note itself has stayed the same.',
        target: 'Scope',
      }
    case 'gain':
      return {
        name: 'Units / div',
        reading: setting(id),
        summary: 'Sets the vertical zoom. A smaller value makes the wave look taller.',
        detail: `One large square up or down represents ${p.gain} signal units (u). Zooming changes the ruler on the screen. Peak changes the signal itself.`,
        tryIt:
          'Switch from 0.5 to 0.25 units per division. The wave takes up twice as many squares but the peak-to-peak reading (P-P) stays the same.',
        target: 'Scope',
      }
    case 'trigger':
      return {
        name: 'Trigger source',
        reading: p.trigger.toUpperCase(),
        summary: 'Chooses which wave tells the screen when to start drawing.',
        detail:
          'Imagine starting a video at the same point in every lap of a race. The trigger watches A, B or the combined result for a crossing so repeating waves look steady.',
        tryIt:
          'With a sine on A, choose A as the source and set Level to 0. Switch Edge from Rising to Falling. The trace now lines up with a downward crossing.',
        target: 'Scope',
      }
    case 'level':
      return {
        name: 'Trigger level',
        reading: setting(id),
        summary: 'Sets the height the chosen wave must cross to line up each new trace.',
        detail:
          'The trigger looks for a crossing in the chosen direction. If the level sits above every crest, the wave never reaches it. Auto mode then draws without waiting for a match.',
        tryIt:
          'Use a sine with peak 0.4 and no offset. In Auto mode, raise Level from 0 to 0.6. Watch TRIG change to FREE RUN. Return to 0 to lock again.',
        target: 'Scope',
      }
    case 'mix':
      return {
        name: 'Mix',
        reading: p.mix,
        summary: 'Picks one wave or combines A and B into the solid mint line.',
        detail:
          'At each instant, A+B adds the two heights, A−B subtracts them and A×B multiplies them. The dotted lines show the two inputs when you combine them.',
        tryIt:
          'Turn on two identical sines. Choose A+B for twice the height, then A−B. Subtracting a wave from itself leaves a flat line.',
        target: 'A',
      }
    case 'mute':
      return {
        name: 'Audio monitor',
        reading: muted ? 'Muted' : 'On',
        summary: 'Lets you listen to the result. The screens still measure it when muted.',
        detail:
          'The monitor sends a copy to your speakers. The copy removes steady offset and limits loud peaks. The original samples stay available for measurements.',
        tryIt:
          'Set Monitor level low first. Press M to listen to a sine, then M again to mute. The trace stays the same.',
        target: 'Display',
      }
    case 'volume':
      return {
        name: 'Monitor level',
        reading: setting(id),
        summary: 'Controls how loud the result sounds in your speakers or headphones.',
        detail:
          'Think of a volume knob on a radio. It changes your listening level while the original wave keeps the same height.',
        tryIt:
          'Start at 5% and enable audio. Slowly raise the level while watching the mint line. To change the height of the signal itself, adjust Peak.',
        target: 'Display',
      }
    case 'meter':
      return {
        name: 'Pocket RMS meter',
        reading: power && current ? `${current.stats.rms.toFixed(3)} u` : '—',
        summary: 'Shows the effective strength of the result over the displayed time interval.',
        detail:
          'A wave goes positive and negative, so its average can be zero even when it is strong. Root mean square (RMS) squares the values first, averages them, then takes the square root.',
        tryIt:
          'Compare Peak and RMS in Inspect. Over whole cycles, a sine with peak 1 and zero offset has an RMS of about 0.71. Press V to show or hide the meter.',
        target: 'Inspect',
      }
    case 'power':
      return {
        name: 'Power',
        reading: power ? 'On' : 'Standby',
        summary: 'Wakes the instrument or puts it in standby while keeping your settings.',
        detail:
          'Standby stops measurement and mutes audio. The screens and lamps fade as if a capacitor were discharging. Power on again to see them brighten. Pause instead to freeze a wave.',
        tryIt:
          'Switch to standby, then power on again. Check the frequency readout. The setting is still there and audio starts muted.',
        target: 'Display',
      }
    case 'run':
      return {
        name: 'Run / pause',
        reading: !power ? 'Standby' : run ? 'Running' : 'Paused',
        summary: 'The light tells you whether the instrument is collecting new values.',
        detail:
          'Green means running. Amber pauses the sample clock. Changing a generator while paused recalculates a preview. A capture in Notebook keeps its original samples.',
        tryIt:
          'Open Inspect and watch the sample number increase. Pause and check that it stops. Choose Run to continue.',
        target: 'Inspect',
      }
    case 'rate':
      return {
        name: 'Sample rate',
        reading: `${sampleNumber(rate)} Sa/s`,
        summary: 'Counts how many snapshots of the signal the instrument takes each second.',
        detail:
          'Each snapshot is a sample. At 48 kSa/s the instrument captures 48,000 values per second. Too few samples can make a fast wave look like a slower one.',
        tryIt:
          'Solo a 700 Hz sine and choose the 1 kHz teaching sampler. The samples look like 300 Hz. Switch the sampler off to recover the original peak.',
        target: 'FFT',
      }
    case 'step':
      return {
        name: 'Step one sample',
        reading: time(1 / rate),
        summary: 'Moves forward by the smallest time step the instrument records.',
        detail:
          'Each step adds one sample, about 21 millionths of a second at the normal rate. It also releases a marked or captured sweep. The next trace may use a newer trigger.',
        tryIt:
          'Pause in Inspect and watch the sample number. Choose Step one sample twice. The number goes up by two even if the wave barely moves.',
        target: 'Inspect',
      }
    case 'capture':
      return {
        name: 'Capture',
        reading: 'K',
        summary: 'Pauses the instrument and copies the latest samples to the Notebook.',
        detail:
          'Notebook keeps your last capture in this browser. Recover the original downloads after switching labs. Save a named snapshot to keep the samples when you capture again.',
        tryIt:
          'With power on, press K. Give your capture a name and save a snapshot, or choose CSV to download the values.',
        target: 'Notebook',
      }
    case 'inspect':
      return {
        name: 'Inspect',
        reading: p.mix,
        summary: 'Shows the numbers behind the wave and lets you measure between two points.',
        detail:
          'Peak is the largest distance from zero. Peak-to-peak measures the full distance from the lowest point to the highest. The time cursors work like two marks on a ruler.',
        tryIt:
          'Pause a sine wave. Place one time cursor on a crest and the other on the next crest. The time difference, Δt, is the length of one cycle.',
        target: 'Inspect',
      }
    default: {
      const target = id.startsWith('a.') ? 'A' : 'B'
      const common = { name: spec(id).name, reading: setting(id), target } as const
      if (id.endsWith('.hz'))
        return {
          ...common,
          summary: 'How often the wave repeats. A faster wave sounds higher.',
          detail:
            'One full repeat is a cycle. Hertz (Hz) means cycles per second. A 440 Hz sine repeats 440 times each second, even when you only see a few cycles on screen.',
          tryIt: `Solo ${target} and choose Sine. Change 440 Hz to 880 Hz. Twice as many cycles fit on screen and the amber peak moves to the right.`,
        }
      if (id.endsWith('.peak'))
        return {
          ...common,
          summary: 'Sets the size of the wave measured from its centre to a crest.',
          detail:
            'This size is called amplitude. For a sine with a peak of 0.4 units, the full distance from bottom to top is 0.8 units. The screen calls this P-P.',
          tryIt: `Solo ${target} and choose Sine. Raise Peak from 0.2 to 0.4. The wave doubles in height, but the spacing between crests stays the same.`,
        }
      if (id.endsWith('.phase'))
        return {
          ...common,
          summary: 'Moves a wave along its cycle so it can line up with another wave.',
          detail:
            'Picture two people on swings. At 0° difference they move together. At 180° one is forward when the other is back. After 360° they line up again.',
          tryIt: `Add two identical sines with A+B. Set ${target} Phase to 180° and leave the other at 0°. Each crest meets a trough, so the sum disappears.`,
        }
      return {
        ...common,
        summary: 'Lifts or lowers the whole wave without changing its shape.',
        detail:
          'DC means direct current. Here it is the constant amount added to every value. Think of raising the water level under a wave: the entire surface moves up.',
        tryIt: `Solo ${target}. With a sine of peak 0.4, change DC offset from 0 to 0.4. The lowest point now just touches zero.`,
      }
    }
  }
}
