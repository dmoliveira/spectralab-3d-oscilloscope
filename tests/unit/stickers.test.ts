import { expect, it } from 'vitest'
import { bounds, original, parseAppearance, place, sides, type Placement } from '../../src/appearance'
import { dragTo, wrap } from '../../src/scene/wrap'

it('restores both old print positions without bringing back a removed sticker on the next load', () => {
  const legacy = { finish: 'Orchid', room: 'Daylight', volume: 73, noise: 0.1, front: 'Bolt', rear: 'Studio' }
  const look = parseAppearance(legacy)
  expect(look).toMatchObject({ finish: 'Orchid', room: 'Daylight', volume: 73, noise: 0.1, meter: false })
  expect(look.stickers).toEqual([
    { design: 'Bolt', side: 'Front', x: 38, y: -133, size: 28, angle: -8 },
    { design: 'Studio', side: 'Rear', x: 180, y: 98, size: 58, angle: -3 },
  ])
  expect(parseAppearance({ ...look, stickers: [] }).stickers).toEqual([])
  expect(parseAppearance({ ...legacy, front: 'None' }).stickers).toEqual(look.stickers.slice(1))
  expect(parseAppearance(original)).toEqual(original)
})

it('preserves the off-centre grab and rotation when the print and the pointer cross at different times', () => {
  const p: Placement = { design: 'Studio', side: 'Top', x: 280, y: 74, angle: -15, size: 106 }
  // The finger is already on the right side, 6 units past the top edge.
  const from = { side: 'Right', x: -79, y: -148 } as const
  expect(dragTo(p, from, from)).toEqual(p)
  expect(dragTo(p, from, { ...from, y: -140 })).toEqual({ ...p, x: 288 })
  const to = { ...from, x: -49, y: -80 }
  const next = dragTo(p, from, to)
  expect(next).toEqual({ ...p, side: 'Right', x: -44, y: -100, angle: 75 })
  expect(dragTo(next, to, from)).toEqual(p)
})

it('joins the artwork and shell vertices across all twelve edges without a copy on the opposite face', () => {
  for (const side of sides) {
    const { w, h } = bounds(side)
    for (const [x, y] of [
      [w, 0],
      [-w, 0],
      [0, h],
      [0, -h],
    ]) {
      const p = { ...place('Retro', side, []), x, y, angle: 37 }
      const pieces = sides.flatMap((s) => wrap(s, p) ?? [])
      expect(pieces).toHaveLength(2)
      const [a, b] = pieces.map((piece) => {
        const positions = piece.getAttribute('position')
        const uv = piece.getAttribute('uv')
        const vertices = new Map<string, number[]>()
        for (let i = 0; i < positions.count; i++) {
          const key = [positions.getX(i), positions.getY(i), positions.getZ(i)].join()
          vertices.set(key, [uv.getX(i), uv.getY(i)])
        }
        return vertices
      })
      const seam = [...a.keys()].filter((point) => b.has(point))
      expect(seam.length).toBeGreaterThanOrEqual(2)
      for (const point of seam) expect(a.get(point)).toEqual(b.get(point))
    }
  }
})
