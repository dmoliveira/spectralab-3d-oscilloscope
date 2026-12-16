// Lab 06 uses a fixed test record, independent of the scope timebase.
export const beatSeconds = 3
export const maxBeatHz = 20

export function measureBeats(x: Float32Array, fs: number) {
  // Smooth the squared wave with a 40 ms Hann window every 10 ms. This
  // follows the slow envelope without counting individual carrier crests.
  const hop = Math.max(1, Math.round(fs / 100))
  const weights = Float64Array.from({ length: 4 * hop }, (_, i) => 1 - Math.cos((Math.PI * i) / (2 * hop)))
  const power: number[] = []
  for (let start = 0; start + weights.length <= x.length; start += hop) {
    let sum = 0
    for (let j = 0; j < weights.length; j++) sum += weights[j] * x[start + j] ** 2
    power.push(sum / weights.length)
  }

  const peaks: number[] = []
  const hi = Math.max(...power)
  const depth = hi - Math.min(...power)
  if (hi < 1e-12 || depth < 0.1 * hi) return { peaks, spacing: 0 }

  // Only count peaks with data on both sides and a distinct dip between
  // them. A three-second record can contain just two such peaks at 1 Hz.
  let armed = true
  for (let i = 1; i < power.length - 1; i++) {
    const left = power[i - 1],
      top = power[i],
      right = power[i + 1]
    if (top < hi - 0.5 * depth) armed = true
    if (!armed || top < hi - 0.1 * depth || top <= left || top < right) continue
    // Parabolic interpolation relative to the centre of the window.
    const offset = (right - left) / (2 * (2 * top - left - right))
    peaks.push(((i + 2 + offset) * hop) / fs)
    armed = false
  }
  if (peaks.length < 2) return { peaks, spacing: 0 }
  const spacing = (peaks[peaks.length - 1] - peaks[0]) / (peaks.length - 1)
  const steady = peaks.every((t, i) => !i || Math.abs(t - peaks[i - 1] - spacing) <= hop / fs)
  return { peaks, spacing: steady ? spacing : 0 }
}
