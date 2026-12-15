// Parse a single quantity. Bare angles are degrees; π expressions are radians.
// This is deliberately a small grammar, with no evaluation of arbitrary text.
export function quantity(text: string, unit: string) {
  const s = text.trim().toLowerCase().replaceAll('µ', 'u').replaceAll('μ', 'u').replace('π', 'pi')
  if (unit === '°') {
    const ratio = /^([+-]?(?:\d+(?:\.\d+)?)?)\s*pi(?:\s*\/\s*(\d+(?:\.\d+)?))?(?:\s*rad)?$/.exec(s)
    if (ratio) {
      const multiple = ratio[1] === '-' ? -1 : ratio[1] === '+' || !ratio[1] ? 1 : Number(ratio[1])
      return (180 * multiple) / Number(ratio[2] ?? 1)
    }
  }
  if (!unit && /^1\s*\/\s*sqrt\(\s*2\s*\)$/.test(s)) return Math.SQRT1_2
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z°%]*)$/.exec(s)
  if (!match) return NaN
  const n = Number(match[1]),
    suffix = match[2]
  if (!suffix || suffix === unit.toLowerCase()) return n
  if (unit === 'Hz' && (suffix === 'k' || suffix === 'khz')) return n * 1000
  if (unit === 's' && suffix === 'ms') return n / 1000
  if (unit === 's' && suffix === 'us') return n / 1e6
  if (unit === '°' && suffix === 'deg') return n
  if (unit === '°' && suffix === 'rad') return (n * 180) / Math.PI
  return NaN
}
