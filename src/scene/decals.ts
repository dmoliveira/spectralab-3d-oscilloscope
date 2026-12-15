import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { positionSticker, sides, type Placement, type Side, type Sticker } from '../appearance'
import { printSticker } from '../stickers'
import { dragTo, margin, wrap, type Point } from './wrap'

type Editor = { selected: number; change: (index: number, p: Placement) => void }
type Layer = { p: Placement; mesh: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial> }

// Share the paper, shadow and edit corners across copies of each design.
const materials = new Map<string, T.MeshLambertMaterial>()
function paper(design: Sticker, selected: boolean) {
  const key = `${design}:${selected}`
  const cached = materials.get(key)
  if (cached) return cached
  const image = printSticker(design)
  if (!image) return
  const canvas = document.createElement('canvas')
  const pad = Math.round(image.width * margin)
  const size = image.width + 2 * pad
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
  c.shadowColor = '#070c1499'
  c.shadowBlur = 4
  c.shadowOffsetY = 2
  c.drawImage(image, pad, pad)
  if (selected) {
    c.shadowColor = 'transparent'
    c.translate(size / 2, size / 2)
    const edge = size / 2 - pad
    for (let i = 0; i < 4; i++) {
      c.beginPath()
      c.moveTo(-edge, -edge + 30)
      c.lineTo(-edge, -edge)
      c.lineTo(-edge + 30, -edge)
      c.strokeStyle = '#15161499'
      c.lineWidth = 9
      c.stroke()
      c.strokeStyle = '#ffae58'
      c.lineWidth = 6
      c.stroke()
      c.rotate(Math.PI / 2)
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshLambertMaterial({
    map,
    emissiveMap: map,
    emissive: 0x888888,
    transparent: true,
    depthWrite: false,
    alphaTest: 0.02,
  })
  materials.set(key, material)
  return material
}

function geometry(p: Placement) {
  const pieces = sides.flatMap((side) => wrap(side, p) ?? [])
  return pieces.length === 1 ? pieces[0] : mergeGeometries(pieces)
}

export class Decals {
  private layers: (Layer | undefined)[] = []
  private targets?: T.Mesh[]
  private editor?: Editor
  constructor(private scene: T.Scene) {}

  edit(editor?: Editor) {
    const previous = this.editor?.selected
    this.editor = editor
    if (previous !== editor?.selected) this.sync(this.layers.map((layer) => layer?.p))
  }
  get active() {
    return (this.editor?.selected ?? -1) >= 0
  }
  sync(prints: (Placement | undefined)[]) {
    for (const layer of this.layers.slice(prints.length)) {
      layer?.mesh.removeFromParent()
      layer?.mesh.geometry.dispose()
    }
    this.layers = prints.map((p, index) => {
      const layer = this.layers[index]
      const selected = index === this.editor?.selected
      const material = p && paper(p.design, selected)
      if (!p || !material) {
        layer?.mesh.removeFromParent()
        layer?.mesh.geometry.dispose()
        return undefined
      }
      const mesh = layer?.mesh ?? new T.Mesh(geometry(p), material)
      if (!layer) this.scene.add(mesh)
      else if (p !== layer.p) {
        mesh.geometry.dispose()
        mesh.geometry = geometry(p)
      }
      mesh.material = material
      mesh.renderOrder = selected ? 100 : index + 1
      return { p, mesh }
    })
  }
  private locate(ray: T.Raycaster): Point | undefined {
    this.targets ??= sides.map((side) => {
      const mesh = new T.Mesh(wrap(side))
      mesh.name = side
      return mesh
    })
    const hit = ray.intersectObjects(this.targets, false)[0]
    if (hit?.uv) return { side: hit.object.name as Side, x: hit.uv.x, y: hit.uv.y }
  }
  pick(ray: T.Raycaster) {
    if (!this.editor) return -1
    // A die-cut sticker's transparent corners belong to the layer below.
    let found = -1,
      order = 0
    for (const [index, layer] of this.layers.entries()) {
      if (!layer || layer.mesh.renderOrder <= order) continue
      const uv = ray.intersectObject(layer.mesh, false)[0]?.uv
      if (!uv || uv.x < 0 || uv.x > 1 || uv.y < 0 || uv.y > 1) continue
      const canvas = layer.mesh.material.map?.image as HTMLCanvasElement
      const alpha = canvas.getContext('2d')?.getImageData(uv.x * canvas.width, (1 - uv.y) * canvas.height, 1, 1)
        .data[3]
      if (alpha && alpha >= 128) {
        found = index
        order = layer.mesh.renderOrder
      }
    }
    return found
  }
  begin(ray: T.Raycaster) {
    const clicked = this.pick(ray)
    const index = clicked < 0 ? (this.editor?.selected ?? -1) : clicked
    const layer = this.layers[index]
    if (!layer) return
    const from = this.locate(ray)
    const { p, mesh } = layer
    const original = mesh.geometry
    let next = p
    return {
      move:
        clicked < 0 || !from
          ? undefined
          : (ray: T.Raycaster) => {
              const to = this.locate(ray)
              if (!to || this.layers[index]?.p !== p) return
              const target = positionSticker(dragTo(p, from, to))
              if (target.x === next.x && target.y === next.y && target.side === next.side) return
              next = target
              if (mesh.geometry !== original) mesh.geometry.dispose()
              mesh.geometry = geometry(next)
            },
      end: (moved: boolean, cancel = false) => {
        // Only commit on pointer-up. A blank drag is still an orbit.
        if (this.layers[index]?.p !== p) {
          original.dispose()
          return
        }
        if (mesh.geometry !== original) {
          mesh.geometry.dispose()
          mesh.geometry = original
        }
        if (cancel || !this.editor) return
        if (clicked >= 0) this.editor.change(index, next)
        else if (from && !moved) this.editor.change(index, positionSticker({ ...p, ...from }))
      },
    }
  }
}
