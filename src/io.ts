import { z } from 'zod'
import { schema, type Patch } from './state'
import type { Samples } from './dsp/engine'
import type { Scope, Trace } from './dsp/scope'
import { labs, type Reading } from './lessons'
import type { Camera } from './scene/bench'

type SampleRecord = { data: Samples; start: number; fs: number; count: number }
type Screen = Trace & Pick<Reading, 'locked' | 'epoch' | 'revision' | 'fs'>

// A frame already owns its arrays. Retain only the trace, not the live FFT
// or a pointer back to the ring. Older IndexedDB snapshots have just the tail.
export function screenRecord({ data, start, offset, trigger, locked, epoch, revision, fs }: Screen) {
  return { data, start, offset, trigger, locked, epoch, revision, fs }
}
export function pinCapture(record: ReturnType<Scope['capture']>, screen: Screen, preset: Patch) {
  const { measurementRange, fftRange, ...tail } = record
  const left = screen.start + screen.offset
  const trace = {
    ...screenRecord(screen),
    count: screen.data.result.length,
    preset: structuredClone(preset),
    displayRange: [left, left + 10 * preset.time * screen.fs],
    measurementRange,
    fftRange,
  }
  return { ...tail, trace }
}
export type Capture = SampleRecord & {
  trace?: ReturnType<typeof pinCapture>['trace']
  legacyPreset?: Patch
  effectiveIdeal?: boolean
}
export type LastCapture = {
  capture: ReturnType<typeof pinCapture>
  id: number
  beatDemo: boolean
  date: number
}
export type RecordEntry = {
  name: string
  notes: string
  p: Patch
  id: number
  beatDemo?: boolean
  date: number
  camera: Camera
  capture?: Capture
}
// Older builds list every record in spectralab-v1 as a named snapshot. Keep
// the recovery slot separate so they can still open the same notebook.
const snapshots = 'spectralab-v1'
const recovery = 'spectralab-recovery-v1'
function storage<T>(database: string, mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const request = indexedDB.open(database, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('sessions')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      try {
        const tx = db.transaction('sessions', mode)
        const action = op(tx.objectStore('sessions'))
        tx.oncomplete = () => resolve(action.result)
        tx.onabort = () => reject(tx.error)
      } catch (error) {
        // A blocked write can also throw before a request is returned.
        reject(error)
      } finally {
        // IDB finishes outstanding transactions before closing the connection.
        db.close()
      }
    }
  })
}
export const all = () => storage<RecordEntry[]>(snapshots, 'readonly', (s) => s.getAll())
// A reload can destroy the document before indexedDB.open succeeds. Bridge
// only that in-flight autosave in the same tab, never a named snapshot or samples.
const pendingKey = 'spectralab-pending-autosave-1'
const pendingSettings = z.object({
  date: z.number(),
  id: z
    .int()
    .min(-1)
    .max(labs.length - 1),
  beatDemo: z.boolean(),
  notes: z.string(),
  p: schema,
})
export function interruptedAutosave() {
  try {
    const pending = sessionStorage.getItem(pendingKey)
    if (!pending) return
    sessionStorage.removeItem(pendingKey)
    return pendingSettings.parse(JSON.parse(pending))
  } catch {}
}
export async function save(entry: RecordEntry) {
  const pending = entry.name === 'Autosave' && !entry.capture && JSON.stringify(entry)
  if (pending) {
    try {
      sessionStorage.setItem(pendingKey, pending)
    } catch {}
  }
  try {
    await storage(snapshots, 'readwrite', (s) => s.put(entry, entry.name))
  } finally {
    if (pending) {
      try {
        // An older write may settle after a second autosave started.
        if (sessionStorage.getItem(pendingKey) === pending) sessionStorage.removeItem(pendingKey)
      } catch {}
    }
  }
}
export const remove = (name: string) => storage(snapshots, 'readwrite', (s) => s.delete(name))
export const readLastCapture = () =>
  storage<LastCapture | undefined>(recovery, 'readonly', (s) => s.get('last'))
// Compare and update in a single transaction: another tab may have recorded
// while this worker was busy, or since this Notebook was opened.
function updateLastCapture(change: (s: IDBObjectStore, last?: LastCapture) => void) {
  return storage<LastCapture | undefined>(recovery, 'readwrite', (s) => {
    const request = s.get('last')
    request.onsuccess = () => {
      try {
        change(s, request.result)
      } catch {
        // A synchronous quota or cloning failure must also reject the save.
        s.transaction.abort()
      }
    }
    return request
  })
}
export async function saveLastCapture(record: LastCapture) {
  let saved = false
  await updateLastCapture((s, last) => {
    if (last && last.date >= record.date) return
    s.put(record, 'last')
    saved = true
  })
  return saved
}
export const removeLastCapture = (date: number) =>
  updateLastCapture((s, last) => {
    if (last?.date === date) s.delete('last')
  })
export function download(name: string, body: BlobPart, type = 'text/plain') {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([body], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}
export function csv({ data, start, fs, count }: SampleRecord) {
  const rows = ['sample_index,time_s,a,b,result']
  for (let i = 0; i < count; i++)
    rows.push(`${start + i},${(start + i) / fs},${data.a[i]},${data.b[i]},${data.result[i]}`)
  return rows.join('\n')
}
export function wav({ data, fs, count }: Capture) {
  const out = new ArrayBuffer(56 + count * 4),
    view = new DataView(out)
  const tag = (i: number, s: string) => {
    for (let j = 0; j < s.length; j++) view.setUint8(i + j, s.charCodeAt(j))
  }
  const u16 = (i: number, v: number) => view.setUint16(i, v, true)
  const u32 = (i: number, v: number) => view.setUint32(i, v, true)
  tag(0, 'RIFF')
  u32(4, out.byteLength - 8)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  u32(16, 16)
  u16(20, 3)
  u16(22, 1)
  u32(24, fs)
  u32(28, fs * 4)
  u16(32, 4)
  u16(34, 32)
  tag(36, 'fact')
  u32(40, 4)
  u32(44, count)
  tag(48, 'data')
  u32(52, count * 4)
  for (let i = 0; i < count; i++) view.setFloat32(56 + i * 4, data.result[i], true)
  return out
}
export function metadata(c: Capture, fallback: Patch) {
  const t = c.trace
  const preset = t?.preset ?? c.legacyPreset ?? fallback
  // Older snapshots predate the teaching override and used the preset flag.
  const effectiveIdeal = c.effectiveIdeal ?? preset.ideal
  return {
    engine: 'OS-8800/1',
    preset,
    sampling: { configuredIdeal: preset.ideal, effectiveIdeal },
    sampleRate: c.fs,
    firstSample: c.start,
    count: c.count,
    time: 'seconds from epoch start',
    ...(t && {
      epoch: t.epoch,
      revision: t.revision,
      ranges: 'Absolute sample positions; sample ranges exclude the end. Display limits are fractional.',
      visibleTrace: {
        file: 'trace.csv',
        firstSample: t.start,
        count: t.count,
        offset: t.offset,
        locked: t.locked,
        trigger: t.trigger,
      },
      displayRange: t.displayRange,
      measurementRange: t.measurementRange,
      fftRange: t.fftRange,
    }),
    gaps: [],
    channels: ['a', 'b', 'result'],
    representation: 'Float32, normalised units; WAV = unscaled result',
    transform: preset.sampler ? 'Rectangular DFT' : 'one-sided FFT, periodic window',
    spectrum:
      'Last N samples of capture.csv. Divide by sum of window; double interior bins only. Reference peak = 1.',
  }
}
export function exportData(type: 'CSV' | 'WAV' | 'Metadata', c: Capture, p: Patch) {
  if (type === 'CSV') download('capture.csv', csv(c), 'text/csv')
  if (type === 'WAV') download('result.wav', wav(c), 'audio/wav')
  if (type === 'Metadata')
    download('metadata.json', JSON.stringify(metadata(c, p), null, 2), 'application/json')
}
