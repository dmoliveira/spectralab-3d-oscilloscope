import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, dialTravel, normal, position, spec, value, type Key } from '../state'
import type { Displays, View } from '../displays'
import { finishesByName, type Appearance, type Finish, type Side } from '../appearance'
import { author, profile } from '../links'
import { Decals } from './decals'
import { isKnob, isPart, type Knob, type Part } from '../parts'
import { buttonFace, buttons, knobs, partAt, plate, readouts, screens, surface, text } from './panel'

export type Camera = 'Bench view' | 'Orbit' | 'Main CRT' | 'Spectrum' | 'Controls' | Side
export type Actions = {
  button: (id: string) => void
  dial: (key: Key, n: number, stage: 'start' | 'drag' | 'end' | 'cancel') => void
  hover: (id: Part | undefined, x: number, y: number) => void
  explain: (id: Part) => void
  focus: (key: Key) => void
  camera: (camera: Camera) => void
  manual: (sideChanged?: boolean) => void
  expand: (id: 'scope' | 'spectrum') => void
  point: (id: string, x: number, y: number, stage: 'start' | 'move' | 'end' | 'cancel') => boolean
  nudge: (key: Key, delta: number) => void
}
const front = 180
const maxPitch = Math.PI / 2 - 0.0001
// The switch bodies and their labels are scene children, not children of the faceplate.
const buttonDepth = front + 3
const faceDepth = 6.2
const buttonTravel = 1.8
const blank = new T.Vector3()
const vector = (x: number, y: number, z = 0) => new T.Vector3(x - 290, 150 - y, z + front)
// The orbit profiler can isolate the cost of specular/metallic shading on the painted parts.
const diffuseOnly = new URLSearchParams(location.search).get('diagnostics') === 'lambert'
const paint = (color: string, metalness = 0.12, roughness = 0.55) =>
  diffuseOnly
    ? new T.MeshLambertMaterial({ color })
    : new T.MeshStandardMaterial({ color, roughness, metalness })
const solid = (color: string) => new T.MeshBasicMaterial({ color })
const steel = paint('#a9aca7', 0.44, 0.33),
  black = paint('#242726'),
  ivory = paint('#ddd7be'),
  rubber = paint('#131719')
const enamel = paint('#c4c1b1'),
  silver = paint('#e1e2da', 0.31, 0.35)
function box(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r: number,
  mat: T.Material,
) {
  const geo = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function disc(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  mat: T.Material,
  top = r,
  n = 48,
) {
  const m = new T.Mesh(new T.CylinderGeometry(top, r, h, n), mat)
  m.rotation.x = Math.PI / 2
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function texture(c: HTMLCanvasElement, dynamic = false) {
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  if (dynamic) {
    map.minFilter = T.LinearFilter
    map.generateMipmaps = false
  } else map.anisotropy = 4
  return map
}
function decal(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  canvas: HTMLCanvasElement,
  dynamic = false,
  transparent = false,
) {
  const map = texture(canvas, dynamic)
  const mat = new T.MeshBasicMaterial({ map, transparent, depthWrite: !transparent })
  const m = new T.Mesh(new T.PlaneGeometry(w, h), mat)
  m.position.copy(vector(x, y, z))
  parent.add(m)
  return m
}
function screw(parent: T.Object3D, x: number, y: number, z: number, rot = 0) {
  disc(parent, x, y, z, 3.25, 1, black)
  disc(parent, x, y, z + 0.7, 2.8, 1.2, steel, 2.1)
  box(parent, x, y, z + 1.36, 0.65, 3.7, 0.12, 0.05, rubber).rotation.z = rot + 0.7
}
// Bake only the static case into material batches. Keep the chassis as a
// separate ray occluder, and leave the control pivots independent.
function batchCase(root: T.Group, occluder: T.Mesh) {
  const batches = new Map<T.Material, T.Mesh[]>()
  root.updateMatrixWorld()
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || o === occluder || o.material.map) return
    const batch = batches.get(o.material) ?? []
    batch.push(o)
    batches.set(o.material, batch)
  })
  for (const [mat, meshes] of batches) {
    if (meshes.length < 2) continue
    const parts = meshes.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
      return g.applyMatrix4(m.matrixWorld)
    })
    const merged = mergeGeometries(parts)
    root.add(new T.Mesh(merged, mat))
    for (const m of meshes) {
      m.removeFromParent()
      m.geometry.dispose()
    }
    for (const geometry of parts) geometry.dispose()
  }
}
function rearPlate(back: T.Group) {
  const c = surface(150, 85, 4)
  c.fillStyle = '#29302e'
  c.beginPath()
  c.roundRect(0, 0, 150, 85, 3)
  c.fill()
  c.strokeStyle = '#b6b4a5'
  c.lineWidth = 0.5
  c.strokeRect(3, 3, 144, 79)
  text(c, 'SpectraLab', 75, 16, 13, '#e4e1cf')
  text(c, 'OS–8800   /   SERIES 01', 75, 31, 7, '#ddd9c3')
  text(c, 'DUAL CHANNEL OSCILLOSCOPE', 75, 44, 5.5, '#ddd9c3')
  text(c, 'S/N   SL–0001–AU', 75, 54, 5, '#ddd9c3')
  const signature = `by ${author}`
  c.font = 'italic 11px Georgia, serif'
  c.fillStyle = c.strokeStyle = '#ffca94'
  const y = 69
  c.fillText(signature, 69, y)
  const width = c.measureText(signature).width
  c.translate(69 + width / 2 + 5, y)
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(0, 3)
  c.lineTo(6, -3)
  c.moveTo(0, -3)
  c.lineTo(6, -3)
  c.lineTo(6, 3)
  c.stroke()
  const plate = decal(back, 290, 113.5, 5, 150, 85, c.canvas, false, true)
  // Keep the hit target on the printed line as the camera orbits.
  const hit = new T.Mesh(new T.PlaneGeometry(width + 22, 42))
  hit.name = 'signature'
  hit.position.y = 85 / 2 - y
  hit.visible = false
  plate.add(hit)
  return hit
}
function housing(scene: T.Scene) {
  const obj = new T.Group()
  scene.add(obj)
  const body = box(obj, 0, 0, -3, 586, 306, 354, 10, enamel)
  box(obj, 0, 0, 168, 588, 308, 18, 6, black)
  box(obj, 0, 0, 173, 586, 306, 13, 5, silver)
  box(obj, 0, 0, -160, 588, 307, 8, 3, black)
  box(obj, 0, 0, -169, 588, 307, 14, 4, enamel)
  for (const side of [-1, 1]) {
    box(obj, side * 288, 0, 179, 12, 306, 13, 3, steel)
    box(obj, side * 287, 0, 184, 8, 298, 5, 2, silver)
    for (const y of [138, -138]) screw(obj, side * 278, y, 181, (side * y) / 200)
    for (const z of [-118, 132]) {
      box(obj, side * 222, -157, z, 62, 16, 56, 3, black)
      box(obj, side * 222, -166, z, 54, 6, 47, 2, rubber)
    }
    for (let i = 0; i < 25; i++) {
      box(obj, side * 293, 62, -127 + i * 7, 0.7, 76, 3, 0, rubber)
      box(obj, side * 193, 150.1, -127 + i * 7, 78, 0.5, 3, 0, rubber)
    }
    for (const z of [147, -141]) {
      const bolt = new T.Group()
      obj.add(bolt)
      bolt.position.set(side * 293, 0, z)
      bolt.rotation.y = (side * Math.PI) / 2
      for (const y of [-121, 121]) screw(bolt, 0, y, 0)
    }
    const pivot = new T.Group()
    obj.add(pivot)
    pivot.position.set(side * 294, -8, 17)
    pivot.rotation.y = (side * Math.PI) / 2
    disc(pivot, 0, 0, 5, 23, 14, rubber)
    disc(pivot, 0, 0, 14, 19, 6, steel)
    disc(pivot, 0, 0, 18, 13, 4, black)
    box(obj, side * 304, 74, -18, 10, 193, 24, 4, black).rotation.x = -0.38
  }
  box(obj, 0, 161, -53, 614, 16, 27, 5, black)
  box(obj, 0, 163, -53, 202, 21, 32, 8, rubber)
  for (let i = -9; i <= 9; i++) box(obj, i * 10, 173, -53, 3, 1.4, 22, 0.6, black)
  const back = new T.Group()
  obj.add(back)
  back.rotation.y = Math.PI
  box(back, 0, 0, 181, 560, 278, 6, 5, steel)
  for (let i = 0; i < 18; i++) for (const x of [-166, 166]) box(back, x, 89 - i * 9, 184, 146, 4, 2, 1, rubber)
  box(back, 0, -55, 189, 62, 41, 12, 4, black)
  box(back, 0, -55, 196, 48, 31, 6, 4, rubber)
  for (const x of [-14, 0, 14]) box(back, x, x === 0 ? -49 : -61, 200, 3, 8, 5, 0.5, steel)
  for (const x of [-262, 262]) for (const y of [-119, 119]) screw(back, x, y, 185)
  batchCase(obj, body)
  return [body, rearPlate(back)]
}
function knob(scene: T.Scene, k: (typeof knobs)[number]) {
  const { x, y, r, key } = k
  const mount = new T.Group()
  scene.add(mount)
  mount.position.copy(vector(x, y, 0))
  const guide = solid('#ff8437')
  const light = new T.Mesh(new T.RingGeometry(r + 4.5, r + 5.6, 64), guide)
  light.position.z = 0.7
  mount.add(light)
  light.visible = false
  const ch = key[1] === '.' ? key[0] : null
  const collar = ch ? paint(ch === 'a' ? '#139a92' : '#d18b28') : steel
  disc(mount, 0, 0, 1.2, r + 1.1, 2.1, black)
  disc(mount, 0, 0, 3, r + 0.6, 2.8, collar, r)
  const pivot = new T.Group()
  mount.add(pivot)
  pivot.name = `${key}.pivot`
  const shell = ch ? black : ivory
  const ribs = disc(pivot, 0, 0, 8, r * 0.94, 9, shell, r * 0.9, 96)
  const pos = ribs.geometry.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const angle = Math.atan2(pos.getX(i), pos.getZ(i))
    if (Math.round((angle * 48) / Math.PI) % 2) {
      pos.setX(i, pos.getX(i) * 0.946)
      pos.setZ(i, pos.getZ(i) * 0.946)
    }
  }
  ribs.geometry.computeVertexNormals()
  disc(pivot, 0, 0, 13, r * 0.895, 1.8, shell, r * 0.8)
  disc(pivot, 0, 0, 14, r * 0.78, 0.8, ch ? paint('#393e3d') : silver, r * 0.74)
  disc(pivot, 0, 0, 14.45, r * 0.69, 0.45, ch ? paint('#262929') : ivory, r * 0.674)
  box(pivot, 0, r * 0.56, 14.85, 1.65, r * 0.76, 0.65, 0.26, ch ? solid('#faf1d4') : black)
  return { pivot, light, k }
}
export class Bench {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(12.6, 1, 10, 9000)
  dials: ReturnType<typeof knob>[] = []
  faces: { id: string; c: CanvasRenderingContext2D; face: ReturnType<typeof decal>; obj: T.Mesh }[] = []
  maps: T.Texture[] = []
  read = surface(580, 300, 3)
  panel: T.MeshBasicMaterial
  frontMap: T.Texture
  decals = new Decals(this.scene)
  endStickerEdit!: () => void
  led = solid('#67ff9b')
  off = new T.Color('#303735')
  state!: View
  mode: Camera = 'Bench view'
  yaw = 0.251
  pitch = 0.167
  zoom = 1
  target = new T.Vector3(0, 0, 104)
  width = 0
  height = 0
  ray = new T.Raycaster()
  parts: T.Mesh[] = []
  motion = 0
  dirty = false
  moving = false
  orbiting = false
  slowFrames = 0
  lastDrag = 0
  previous = ''
  observer: ResizeObserver
  constructor(
    public canvas: HTMLCanvasElement,
    public displays: Displays,
    public actions: Actions,
    public look: Appearance,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    const scene = this.scene
    const key = new T.DirectionalLight('#fff1d6', 2.16)
    key.position.set(-470, 760, 480)
    scene.add(key)
    const rim = new T.DirectionalLight('#cee7ff', 1.32)
    rim.position.set(680, 350, -520)
    scene.add(rim)
    scene.add(new T.HemisphereLight('#f9faff', '#bca586', 1.18))
    this.parts.push(...housing(scene))
    this.decals.sync(look.stickers)
    const finish = finishesByName[look.finish]
    this.finishCase(finish)
    const faceplate = decal(scene, 290, 150, 0, 580, 300, plate(finish).canvas)
    faceplate.name = 'faceplate'
    this.parts.push(faceplate)
    this.frontMap = faceplate.material.map as T.Texture
    this.panel = decal(scene, 290, 150, 0.3, 580, 300, this.read.canvas, false, true).material
    disc(scene, 144, 130.6, 181, 3.6, 1.8, rubber)
    disc(scene, 144, 130.6, 182, 2.5, 2, this.led, 2.1)
    for (const { x, y, w, h, id } of screens) {
      const bezel = new T.Group()
      scene.add(bezel)
      bezel.position.copy(vector(x, y))
      box(bezel, 0, 0, 3, w + 11, h + 11, 8, 3, black)
      box(bezel, 0, 0, 6, w + 6, h + 6, 5, 2, paint('#101616'))
      box(bezel, 0, 0, 8, w + 2, h + 2, 2, 1, rubber)
      const screen = decal(scene, x, y, 9.1, w, h, id === 'scope' ? displays.scope : displays.spectrum, true)
      screen.name = id
      this.parts.push(screen)
      this.maps.push(screen.material.map as T.Texture)
      const glass = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshPhongMaterial({
          color: 0x25302d,
          transparent: true,
          opacity: 0.044,
          shininess: 36,
          specular: 0xe5fff9,
        }),
      )
      glass.position.z = 9.4
      bezel.add(glass)
    }
    for (const k of knobs) {
      this.dials.push(knob(scene, k))
      const hit = new T.Mesh(new T.CircleGeometry(k.r + 4, 24))
      hit.position.copy(vector(k.x, k.y, 14))
      hit.name = k.key
      hit.visible = false
      scene.add(hit)
      this.parts.push(hit)
    }
    for (const b of buttons) {
      const obj = box(scene, b.x - 290, 150 - b.y, buttonDepth, b.w + 0.7, b.h + 0.7, 6.2, 1.6, black)
      const c = surface(b.w, b.h, 6)
      const face = decal(scene, b.x, b.y, faceDepth, b.w, b.h, c.canvas)
      this.faces.push({ id: b.id, c, face, obj })
      face.name = obj.name = b.id
      this.parts.push(face, obj)
    }
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    this.resize()
    this.interaction()
  }
  finishCase(finish: Finish) {
    enamel.color.set(finish.shell)
    silver.color.set(finish.trim)
    ivory.color.set(finish.keys)
  }
  customise(look: Appearance) {
    const finish = finishesByName[look.finish]
    if (look.finish !== this.look.finish) {
      this.finishCase(finish)
      this.frontMap.image = plate(finish).canvas
      this.frontMap.needsUpdate = true
      this.previous = ''
    }
    if (look.stickers !== this.look.stickers) this.decals.sync(look.stickers)
    this.look = look
  }
  resize() {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    if (!w || !h) return
    this.width = w
    this.height = h
    this.renderer.setPixelRatio(this.moving ? 0.56 : Math.min(2, Math.max(1, devicePixelRatio)))
    this.renderer.setSize(w, h, false)
    this.render()
  }
  render() {
    if (this.dirty) return
    this.dirty = true
    requestAnimationFrame(() => {
      this.dirty = false
      if (!this.width || !this.canvas.clientWidth) return
      const cam = this.camera
      cam.aspect = this.width / this.height
      const d = Math.max(361, 660 / cam.aspect) / (0.221 * this.zoom) + 76
      cam.position.setFromSphericalCoords(d, Math.PI / 2 - this.pitch, this.yaw).add(this.target)
      cam.lookAt(this.target)
      cam.updateProjectionMatrix()
      this.renderer.render(this.scene, cam)
      this.decals.position(cam, this.width, this.height)
    })
  }
  update(v: View) {
    this.state = v
    const serial = JSON.stringify([v.p, v.run, v.volume, v.muted, v.highlight, v.power, v.learning])
    if (serial !== this.previous) {
      this.previous = serial
      for (const { pivot, k, light } of this.dials) {
        pivot.rotation.z = (0.5 - position(k.key, value(v.p, k.key, v.volume))) * Math.PI * 1.5
        light.visible = v.highlight === k.key
      }
      if ((v.power || v.learning) && this.panel.map) {
        readouts(this.read, v, finishesByName[this.look.finish])
        this.panel.map.needsUpdate = true
      }
      for (const f of this.faces) {
        buttonFace(f.c, f.id, v)
        if (f.face.material.map) f.face.material.map.needsUpdate = true
        if (f.id === 'power') {
          const tilt = v.power ? 0.19 : -0.19
          f.face.rotation.x = f.obj.rotation.x = tilt
          f.face.position.y = f.obj.position.y - 3.2 * Math.sin(tilt)
        }
      }
    }
    this.panel.opacity = v.learning && !v.power ? 1 : v.charge
    this.led.color.set(v.run || !v.power ? '#57ff83' : '#ffac50').lerp(this.off, 1 - v.charge ** 2)
    for (const m of this.maps) m.needsUpdate = true
    this.render()
  }
  move(mode: Camera) {
    this.mode = mode
    const ticket = ++this.motion,
      now = performance.now()
    const { yaw, pitch, zoom } = this,
      old = this.target.clone()
    let a = 0,
      b = 0,
      z = 1,
      to = new T.Vector3(0, 0, 104)
    if (mode === 'Bench view') {
      a = 0.251
      b = 0.167
    }
    if (mode === 'Orbit') {
      a = 0.64
      b = 0.27
      z = 0.82
      to = blank
    }
    if (mode === 'Rear') {
      a = Math.PI
      to = new T.Vector3(0, 0, -88)
    }
    if (mode === 'Left' || mode === 'Right') {
      a = ((mode === 'Right' ? 1 : -1) * Math.PI) / 2
      to = blank
      z = 0.9
    }
    if (mode === 'Top' || mode === 'Bottom') {
      b = (mode === 'Top' ? 1 : -1) * maxPitch
      z = 0.86
      to = blank
    }
    if (mode === 'Main CRT') {
      z = 2.45
      to = vector(157, 119)
    }
    if (mode === 'Spectrum') {
      z = 2.66
      to = vector(377, 119)
    }
    if (mode === 'Controls') {
      z = 1.58
      to = vector(225, 242)
    }
    const step = (t: number) => {
      if (ticket !== this.motion) return
      const f = matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 1
        : 1 - (1 - clamp((t - now) / 340, 0, 1)) ** 3
      this.yaw = yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)) * f
      this.pitch = pitch + (b - pitch) * f
      this.zoom = zoom + (z - zoom) * f
      this.target.lerpVectors(old, to, f)
      this.render()
      if (f < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  magnify(factor: number) {
    ++this.motion
    this.zoom = clamp(this.zoom * factor, 0.65, 3.6)
    this.actions.manual()
    this.render()
  }
  orbit(yaw: number, pitch: number) {
    ++this.motion
    const previous = this.facing()
    this.yaw += yaw
    this.pitch = clamp(this.pitch + pitch, -maxPitch, maxPitch)
    this.actions.manual(previous !== this.facing())
    this.render()
  }
  facing(): Side {
    const v = new T.Vector3().setFromSphericalCoords(1, Math.PI / 2 - this.pitch, this.yaw)
    if (Math.abs(v.y) > Math.max(Math.abs(v.x), Math.abs(v.z))) return v.y > 0 ? 'Top' : 'Bottom'
    if (Math.abs(v.x) > Math.abs(v.z)) return v.x > 0 ? 'Right' : 'Left'
    return v.z > 0 ? 'Front' : 'Rear'
  }
  press(id: string, down: boolean) {
    const button = this.faces.find((f) => f.id === id)
    if (!button) return
    const inset = down ? buttonTravel : 0
    button.obj.position.z = buttonDepth - inset
    button.face.position.z = front + faceDepth - inset
    this.render()
  }
  quality(dragging: boolean) {
    const now = performance.now()
    this.orbiting = dragging
    if (!dragging) {
      this.slowFrames = 0
      this.lastDrag = 0
      if (this.moving) {
        this.moving = false
        this.resize()
      }
      return
    }
    if (this.lastDrag && now - this.lastDrag > 42) this.slowFrames++
    this.lastDrag = now
    if (!this.moving && this.slowFrames >= 3) {
      this.moving = true
      this.resize()
    }
  }
  project(id: string) {
    const part = this.parts.find((m) => m.name === id)
    if (!part) return
    const p = part.getWorldPosition(new T.Vector3()).project(this.camera)
    const rect = this.canvas.getBoundingClientRect()
    return {
      caseMaterial: enamel.type,
      x: rect.x + ((p.x + 1) * rect.width) / 2,
      y: rect.y + ((1 - p.y) * rect.height) / 2,
      angle: this.dials.find((d) => d.k.key === id)?.pivot.rotation.z,
    }
  }
  aim(e: MouseEvent) {
    const rect = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(
      new T.Vector2(((e.clientX - rect.x) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.y) / rect.height) * 2),
      this.camera,
    )
    return this.ray
  }
  pick(e: PointerEvent | MouseEvent, labels = this.state.learning) {
    this.aim(e)
    const hit = this.ray.intersectObjects(this.parts, false)[0]
    const name = hit?.object.name
    if (labels && name === 'faceplate' && hit.uv) {
      return { id: partAt(hit.uv.x * 580, (1 - hit.uv.y) * 300), u: hit.uv.x, v: 1 - hit.uv.y }
    }
    const u = hit?.uv?.x ?? 0,
      v = 1 - (hit?.uv?.y ?? 0)
    const signature =
      name === 'signature' &&
      !this.state.learning &&
      !this.state.customising &&
      // Fingers get the full target; a mouse only gets the signature row.
      (('pointerType' in e && e.pointerType === 'touch') || Math.abs(v - 0.5) <= 0.25) &&
      this.decals.layerAt(this.ray) < 0
    return { id: name && isPart(name) ? name : undefined, signature, u, v }
  }
  interaction() {
    const { canvas, actions } = this
    let focusTimer = 0
    let drag:
      | {
          pointer: number
          x: number
          y: number
          startY: number
          id?: Part
          signature?: boolean
          key?: Knob
          learning: boolean
          tracing: boolean
          u: number
          shift: boolean
          centre?: { x: number; y: number }
          sticker?: ReturnType<Decals['begin']>
          moved: boolean
          orig: number
        }
      | undefined
    canvas.onpointerdown = (e) => {
      if (drag || e.button !== 0) return
      clearTimeout(focusTimer)
      ++this.motion
      const hit = this.pick(e),
        sticker = this.decals.begin(this.ray, !!hit.id),
        { u, v } = hit,
        id = sticker ? undefined : hit.id,
        learning = this.state.learning,
        key = !learning && id && isKnob(id) ? id : undefined
      const orig = key ? value(this.state.p, key, this.state.volume) : 0
      drag = {
        pointer: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        startY: e.clientY,
        id,
        signature: hit.signature,
        sticker,
        key,
        learning,
        tracing: !learning && (id === 'scope' || id === 'spectrum') && actions.point(id, u, v, 'start'),
        u: key ? position(key, orig) : 0,
        shift: e.shiftKey,
        centre: key && this.state.rotary ? this.project(key) : undefined,
        moved: false,
        orig,
      }
      canvas.setPointerCapture(e.pointerId)
      if (id && !learning) this.press(id, true)
      if (key) actions.dial(key, orig, 'start')
    }
    canvas.onpointermove = (e) => {
      if (!drag) {
        const { id, signature } = this.pick(e)
        const overPrint = this.decals.pick(this.ray, !!id) >= 0
        const tip = signature
          ? `Open ${author} on GitHub in a new tab`
          : overPrint
            ? 'Click to resize, rotate or remove · Drag to move'
            : ''
        if (canvas.title !== tip) canvas.title = tip
        if (overPrint || this.decals.placing) {
          canvas.style.cursor = overPrint ? 'move' : 'crosshair'
          actions.hover(undefined, 0, 0)
          return
        }
        const learning = this.state.learning
        const dial = id && isKnob(id)
        canvas.style.cursor = !id && !signature ? 'grab' : learning ? 'help' : dial ? 'ns-resize' : 'pointer'
        if (e.pointerType !== 'touch') actions.hover(learning || dial ? id : undefined, e.clientX, e.clientY)
        return
      }
      if (e.pointerId !== drag.pointer) return
      const d = drag,
        dx = e.clientX - d.x,
        dy = e.clientY - d.y
      const tapping = (d.sticker || d.signature) && e.pointerType === 'touch'
      if (!d.moved && Math.hypot(dx, dy) < (d.learning || tapping ? 7 : 2)) return
      if (!d.moved && d.signature) canvas.removeAttribute('title')
      d.moved = true
      if (d.sticker?.move) {
        d.sticker.move(this.aim(e))
        canvas.style.cursor = 'move'
        this.render()
      } else if (d.key) {
        const key = d.key
        const travel = (fine: boolean) => dialTravel(key, this.state.sensitivity, fine)
        if (d.centre) {
          const x = d.x - d.centre.x,
            y = d.y - d.centre.y
          // atan2(cross,dot) gives the signed short arc across the ±π seam.
          if (Math.hypot(x, y) > 3 && Math.hypot(x + dx, y + dy) > 3) {
            const turn = Math.atan2(x * dy - y * dx, x * (x + dx) + y * (y + dy))
            d.u += ((turn / (Math.PI * 1.5)) * dialTravel(key, 'Normal', false)) / travel(e.shiftKey)
          }
        } else if (d.shift !== e.shiftKey) {
          d.u += (d.startY - d.y) / travel(d.shift)
          d.startY = d.y
          d.shift = e.shiftKey
        }
        const fraction = d.centre ? d.u : d.u + (d.startY - e.clientY) / travel(d.shift)
        const snap = d.key.endsWith('.hz') ? this.state.snapHz : 0
        const raw = normal(d.key, fraction)
        const n =
          Math.abs(fraction - position(d.key, d.orig)) < 1e-10
            ? d.orig
            : snap
              ? Math.round(raw / snap) * snap
              : raw
        actions.dial(d.key, n, 'drag')
        actions.hover(d.key, e.clientX, e.clientY)
      } else if (d.tracing && d.id) {
        const hit = this.pick(e)
        if (hit.id === d.id) actions.point(d.id, hit.u, hit.v, 'move')
      } else {
        this.quality(true)
        this.orbit(-dx * 0.007, dy * 0.006)
        canvas.style.cursor = 'grabbing'
      }
      d.x = e.clientX
      d.y = e.clientY
    }
    canvas.onpointerup = (e) => {
      if (!drag || drag.pointer !== e.pointerId) return
      const d = drag
      drag = undefined
      if (d.id && !d.learning) this.press(d.id, false)
      this.quality(false)
      if (d.sticker) {
        d.sticker.end(d.moved)
        this.render()
      } else if (d.key) {
        actions.dial(d.key, d.orig, 'end')
        if (!d.moved && !this.state.learning) {
          // Opening the drawer moves the instrument. Give a double click
          // time to reset the same knob before the layout changes.
          const key = d.key
          focusTimer = window.setTimeout(() => {
            if (!this.state.learning && canvas.clientWidth) actions.focus(key)
          }, 250)
        }
      } else if (d.tracing && d.id) {
        actions.point(d.id, 0, 0, 'end')
      } else if (d.signature && !d.moved && this.pick(e).signature) {
        window.open(profile, '_blank', 'noopener,noreferrer')
      } else if (!d.moved && d.id && d.learning === this.state.learning) {
        if (d.learning) actions.explain(d.id)
        else if (d.id !== 'scope' && d.id !== 'spectrum') actions.button(d.id)
      }
      canvas.releasePointerCapture(e.pointerId)
      actions.hover(undefined, 0, 0)
    }
    const cancel = () => {
      if (!drag) return
      const d = drag
      drag = undefined
      if (d.id && !d.learning) this.press(d.id, false)
      this.quality(false)
      if (d.sticker) {
        d.sticker.end(d.moved, true)
        this.render()
      }
      if (d.key) actions.dial(d.key, d.orig, 'cancel')
      if (d.tracing && d.id) actions.point(d.id, 0, 0, 'cancel')
      if (canvas.hasPointerCapture(d.pointer)) canvas.releasePointerCapture(d.pointer)
      actions.hover(undefined, 0, 0)
    }
    // A keyboard shortcut can close Customise while the canvas owns a drag.
    this.endStickerEdit = () => {
      if (drag?.sticker) cancel()
      this.decals.edit()
      canvas.removeAttribute('title')
      if (canvas.style.cursor === 'move' || canvas.style.cursor === 'crosshair') canvas.style.cursor = ''
      this.render()
    }
    canvas.onpointercancel = canvas.onlostpointercapture = cancel
    window.addEventListener('blur', cancel)
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') cancel()
    })
    canvas.onpointerleave = () => {
      if (!drag) actions.hover(undefined, 0, 0)
    }
    canvas.ondblclick = (e) => {
      clearTimeout(focusTimer)
      if (this.state.learning) return
      const { id, signature } = this.pick(e)
      if (signature || this.decals.placing || this.decals.pick(this.ray, !!id) >= 0) return
      if (id === 'scope' || id === 'spectrum') actions.expand(id)
      if (!id) {
        const printed = this.pick(e, true).id
        if (printed && isKnob(printed)) actions.focus(printed)
        else actions.camera('Bench view')
      }
      if (id && isKnob(id)) {
        actions.dial(id, spec(id).initial, 'start')
        actions.dial(id, spec(id).initial, 'drag')
        actions.dial(id, 0, 'end')
      }
    }
    canvas.onwheel = (e) => {
      e.preventDefault()
      const { id } = this.pick(e)
      if (
        !drag &&
        (!id || this.decals.placing) &&
        this.decals.wheel(this.ray, e.deltaY || e.deltaX, e.shiftKey)
      )
        return
      if (!drag && !this.state.learning && !this.decals.placing && id && isKnob(id)) {
        actions.nudge(id, -Math.sign(e.deltaY) * (e.shiftKey && id.endsWith('.hz') ? 0.1 : 1))
        actions.hover(id, e.clientX, e.clientY)
        return
      }
      this.magnify(Math.exp(clamp(-e.deltaY * 0.001, -0.17, 0.17)))
    }
  }
}
