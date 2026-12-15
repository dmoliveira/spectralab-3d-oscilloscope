import type { Patch } from './state'
import type { Samples } from './dsp/engine'
import type { Camera } from './scene/bench'

export type Capture = { data: Samples; start: number; fs: number; count: number }
export type RecordEntry = {
  name: string
  notes: string
  p: Patch
  id: number
  date: number
  camera: Camera
  capture?: Capture
}
export function storage<T>(
  key: string,
  mode: IDBTransactionMode,
  op: (store: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((resolve, reject) => {
    const request = indexedDB.open('spectralab-v1', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('sessions')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result,
        tx = db.transaction('sessions', mode)
      const action = op(tx.objectStore('sessions'))
      tx.oncomplete = () => {
        resolve(action.result)
        db.close()
      }
      tx.onabort = () => {
        reject(tx.error)
        db.close()
      }
    }
  }).catch((e) => {
    throw new Error(`Local storage failed for ${key}: ${e}`)
  })
}
export const all = () => storage<RecordEntry[]>('sessions', 'readonly', (s) => s.getAll())
export const save = (entry: RecordEntry) => storage(entry.name, 'readwrite', (s) => s.put(entry, entry.name))
export const remove = (name: string) => storage(name, 'readwrite', (s) => s.delete(name))
export function download(name: string, body: BlobPart, type = 'text/plain') {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([body], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}
export function csv({ data, start, fs, count }: Capture) {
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
export function exportData(type: 'CSV' | 'WAV' | 'Metadata', c: Capture, p: Patch) {
  if (type === 'CSV') download('capture.csv', csv(c), 'text/csv')
  if (type === 'WAV') download('result.wav', wav(c), 'audio/wav')
  if (type === 'Metadata')
    download(
      'metadata.json',
      JSON.stringify(
        {
          engine: 'OS-8800/1',
          preset: p,
          sampleRate: c.fs,
          firstSample: c.start,
          count: c.count,
          time: 'seconds from epoch start',
          gaps: [],
          channels: ['a', 'b', 'result'],
          representation: 'Float32, normalised units; WAV = unscaled result',
          transform: p.sampler ? 'Rectangular DFT' : 'one-sided FFT, periodic window',
          spectrum: 'Last N samples. Divide by sum of window; double interior bins only. Reference peak = 1.',
        },
        null,
        2,
      ),
    )
}
