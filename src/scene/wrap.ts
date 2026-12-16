import { BufferGeometry, Float32BufferAttribute, MathUtils, Vector3, type Camera } from 'three'
import { bounds, sides, type Placement, type Side } from '../appearance'

export type Point = Pick<Placement, 'side' | 'x' | 'y'>
const axes = {
  Front: new Vector3(0, 0, 1),
  Rear: new Vector3(0, 0, -1),
  Left: new Vector3(-1, 0, 0),
  Right: new Vector3(1, 0, 0),
  Top: new Vector3(0, 1, 0),
  Bottom: new Vector3(0, -1, 0),
}
function frame(side: Side) {
  const normal = axes[side]
  const right =
    side === 'Right' ? axes.Rear : side === 'Left' ? axes.Front : side === 'Rear' ? axes.Left : axes.Right
  const down = right.clone().cross(normal)
  const { w, h, depth } = bounds(side)
  const origin = normal.clone().multiplyScalar(depth)
  return { normal, right, down, origin, w, h, depth }
}
function point({ origin, right, down }: ReturnType<typeof frame>, x: number, y: number) {
  return origin.clone().addScaledVector(right, x).addScaledVector(down, y)
}

// Unfold the anchor into a neighbour's plane by a quarter turn about the
// shared edge. Transform the print's right axis too, so text never mirrors.
export function onSide(p: Placement, side: Side): Placement | undefined {
  if (side === p.side) return p
  const a = frame(p.side)
  const b = frame(side)
  if (a.normal.dot(b.normal)) return
  const bisector = a.normal.clone().add(b.normal)
  const centre = point(a, p.x, p.y)
  centre.addScaledVector(bisector, b.depth - centre.dot(b.normal))
  const right = a.right.clone().addScaledVector(bisector, -a.right.dot(b.normal))
  const turn = Math.atan2(right.dot(b.down), right.dot(b.right)) * (180 / Math.PI)
  const angle = ((p.angle + turn + 540) % 360) - 180
  return { ...p, side, x: centre.dot(b.right), y: centre.dot(b.down), angle }
}

// Keep the spot under the finger fixed, even when it is on the folded part.
export function dragTo(p: Placement, from: Point, to: Point): Placement {
  const start = onSide(p, from.side)
  const end = start && onSide(start, to.side)
  const grab = start && onSide({ ...start, ...from }, to.side)
  if (!end || !grab) return p
  const moved = { ...end, x: end.x + to.x - grab.x, y: end.y + to.y - grab.y }
  const { w, h, right, down } = frame(to.side)
  const dx = Math.abs(moved.x) - w
  const dy = Math.abs(moved.y) - h
  if (Math.max(dx, dy) <= 0) return moved
  const outward =
    dx > dy ? right.clone().multiplyScalar(Math.sign(moved.x)) : down.multiplyScalar(Math.sign(moved.y))
  const next = sides.find((side) => axes[side].equals(outward))
  return (next && onSide(moved, next)) || moved
}

// Draped skin of housing() in bench.ts. Round the long enamel edges, then
// follow the narrower end trims, raised front rails and inset rear plate.
function skin(v: Vector3) {
  const { smoothstep } = MathUtils
  const x = Math.abs(v.x),
    y = Math.abs(v.y),
    z = v.z
  const trim = smoothstep(Math.abs(z), 150, 158)
  const radius = 10 - 7 * trim
  const inner = new Vector3(294 - radius, 154 - radius, 180 - radius)
  const core = v.clone().clamp(inner.clone().negate(), inner)
  const out = core.add(v.sub(core).setLength(radius))
  out.x *= (293.6 + trim) / 294
  out.y *= (153.35 + trim) / 154
  const rail = smoothstep(x, 278, 282) * (1 - smoothstep(y, 148, 154))
  const rim = Math.max(smoothstep(x, 280, 284), smoothstep(y, 139, 143))
  out.z += smoothstep(z, 168, 180) * (0.25 + rail * 6.6)
  out.z -=
    smoothstep(-z, 166, 180) *
    (5.3 - rim * 5 - 3.5 * Math.max(smoothstep(x, 286, 294), smoothstep(y, 146, 154)))
  return out
}

// Keep the handles screen-sized even on a narrow or foreshortened face.
// A folded piece can still be visible after its anchor goes around the back.
export function printBox(p: Placement, camera: Camera, width: number, height: number) {
  let left = width,
    right = 0,
    top = height,
    bottom = 0
  const radius = p.size / 2
  for (const side of sides) {
    const basis = frame(side)
    if (basis.normal.dot(camera.position) <= basis.depth) continue
    const centre = onSide(p, side)
    if (!centre) continue
    const x0 = Math.max(-basis.w, centre.x - radius),
      x1 = Math.min(basis.w, centre.x + radius)
    const y0 = Math.max(-basis.h, centre.y - radius),
      y1 = Math.min(basis.h, centre.y + radius)
    if (x1 <= x0 || y1 <= y0) continue
    for (const x of [x0, x1]) {
      for (const y of [y0, y1]) {
        const v = skin(point(basis, x, y)).project(camera)
        const u = ((1 + v.x) * width) / 2,
          t = ((1 - v.y) * height) / 2
        left = Math.min(left, u)
        right = Math.max(right, u)
        top = Math.min(top, t)
        bottom = Math.max(bottom, t)
      }
    }
  }
  if (right <= left || bottom <= top || width < 104 || height < 104) return
  const w = MathUtils.clamp(right - left + 18, 64, width - 40)
  const h = MathUtils.clamp(bottom - top + 18, 64, height - 40)
  return {
    x: MathUtils.clamp((left + right - w) / 2, 20, width - w - 20),
    y: MathUtils.clamp((top + bottom - h) / 2, 20, height - h - 20),
    w,
    h,
  }
}

// Only bends need extra vertices. The centre of each flat panel is a quad.
function stops(half: number, centre: number, spread: number) {
  const lo = Math.max(-half, centre - spread),
    hi = Math.min(half, centre + spread)
  if (lo >= hi) return []
  const edge = [1, 2, 4, 6, 8, 10, 12, 14, 16, 20, 22, 26, 30].map((d) => half - d)
  const cuts = [...edge.map((n) => -n), ...edge.reverse()].filter((n) => n > lo && n < hi)
  return [lo, ...cuts, hi]
}

// A print only covers its anchor and adjacent faces. The same tessellation
// with local (x,y) UVs provides the ray target when editing the case.
export const margin = 0.06
export function wrap(side: Side, print?: Placement) {
  const p = print && onSide(print, side)
  if (print && !p) return
  const basis = frame(side)
  const { w, h } = basis
  const angle = ((p?.angle ?? 0) * Math.PI) / 180
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const span = (p?.size ?? 1) * (1 + 2 * margin)
  const spread = p ? (span / 2) * (Math.abs(c) + Math.abs(s)) : Infinity
  const xs = stops(w, p?.x ?? 0, spread),
    ys = stops(h, p?.y ?? 0, spread)
  if (!xs.length || !ys.length) return
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (const [j, y] of ys.entries()) {
    for (const [i, x] of xs.entries()) {
      skin(point(basis, x, y)).toArray(vertices, vertices.length)
      if (p) {
        const dx = x - p.x,
          dy = y - p.y
        uv.push(0.5 + (dx * c + dy * s) / span, 0.5 + (dx * s - dy * c) / span)
      } else uv.push(x, y)
      if (!i || !j) continue
      const n = j * xs.length + i,
        above = n - xs.length
      indices.push(above - 1, n - 1, above, above, n - 1, n)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
