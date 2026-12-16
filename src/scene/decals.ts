import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  positionSticker,
  sides,
  transformSticker,
  type Placement,
  type Side,
  type Sticker,
} from '../appearance'
import { printSticker } from '../stickers'
import { dragTo, margin, printBox, wrap, type Point } from './wrap'

type Editor = {
  selected: number
  placing: boolean
  frame: HTMLElement | null
  change: (index: number, p?: Placement) => void
}
type Layer = { p: Placement; draft?: Placement; mesh: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial> }

// Share the paper and shadow across copies of each design.
const materials = new Map<Sticker, T.MeshLambertMaterial>()
function paper(design: Sticker) {
  const cached = materials.get(design)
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
  materials.set(design, material)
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
    const previous = this.editor?.selected ?? -1
    const old = this.layers[previous]
    if (old) {
      this.preview(previous)
      old.mesh.renderOrder = previous + 1
    }
    this.editor = editor
    const current = this.layers[editor?.selected ?? -1]
    if (current) current.mesh.renderOrder = 100
  }
  get placing() {
    return this.editor?.placing && this.editor.selected >= 0
  }
  position(camera: T.Camera, width: number, height: number) {
    const editor = this.editor
    if (!editor?.frame) return
    const layer = this.layers[editor.selected]
    const box = layer && printBox(layer.draft ?? layer.p, camera, width, height)
    const frame = editor.frame
    frame.hidden = !box
    if (!box) return
    frame.style.transform = `translate(${box.x}px, ${box.y}px) rotate(var(--turn, 0deg))`
    frame.style.width = `${box.w}px`
    frame.style.height = `${box.h}px`
  }
  draft(index: number) {
    return this.layers[index]?.draft
  }
  // Preview on the mesh without writing every pointer move to preferences.
  preview(index: number, p?: Placement) {
    const layer = this.layers[index]
    if (!layer || layer.draft === p) return
    layer.draft = p
    layer.mesh.geometry.dispose()
    layer.mesh.geometry = geometry(p ?? layer.p)
  }
  sync(prints: Placement[]) {
    for (const layer of this.layers.slice(prints.length)) {
      layer?.mesh.removeFromParent()
      layer?.mesh.geometry.dispose()
    }
    this.layers = prints.map((p, index) => {
      const layer = this.layers[index]
      const selected = index === this.editor?.selected
      const material = paper(p.design)
      if (!material) {
        layer?.mesh.removeFromParent()
        layer?.mesh.geometry.dispose()
        return undefined
      }
      const mesh = layer?.mesh ?? new T.Mesh(geometry(p), material)
      if (!layer) this.scene.add(mesh)
      else if (p !== (layer.draft ?? layer.p)) {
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
  pick(ray: T.Raycaster, control = false) {
    if (!this.editor || (control && !this.placing)) return -1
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
  wheel(ray: T.Raycaster, delta: number, rotate: boolean) {
    const index = this.editor?.selected ?? -1
    const layer = this.layers[index]
    if (!layer || this.pick(ray) !== index) return false
    const { p } = layer
    const key = rotate ? 'angle' : 'size'
    this.editor?.change(index, transformSticker(p, key, p[key] - Math.sign(delta) * (rotate ? 5 : 4)))
    return true
  }
  begin(ray: T.Raycaster, control: boolean) {
    const clicked = this.pick(ray, control)
    if (clicked < 0 && control && !this.placing) return
    const index = clicked < 0 ? (this.editor?.selected ?? -1) : clicked
    const layer = this.layers[index]
    if (!layer) return
    const from = this.locate(ray)
    const { p } = layer
    if (clicked >= 0 && clicked !== this.editor?.selected) this.editor?.change(clicked)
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
              this.preview(index, next)
            },
      end: (moved: boolean, cancel = false) => {
        // Only commit on pointer-up. A blank drag is still an orbit.
        if (this.layers[index]?.p !== p) return
        if (cancel || this.editor?.selected !== index) return this.preview(index)
        if (clicked >= 0) {
          if (next !== p) this.editor.change(index, next)
        } else if (!moved) {
          if (from && this.placing) this.editor.change(index, positionSticker({ ...p, ...from }))
          else this.editor.change(-1)
        }
      },
    }
  }
}
