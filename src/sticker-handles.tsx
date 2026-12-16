import { Check, MoveDiagonal2, RotateCw, Trash2 } from 'lucide-preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { stepSticker, transformSticker, type Placement } from './appearance'
import { lab as m } from './lab'
import type { Bench } from './scene/bench'

type Drag = {
  pointer: number
  print: Placement
  cx: number
  cy: number
  x: number
  y: number
}

export function StickerHandles({ bench }: { bench: Bench }) {
  const frame = useRef<HTMLFieldSetElement>(null)
  const drag = useRef<Drag>()
  const dragged = useRef(false)
  const index = m.sticker
  const print = m.look.stickers[index]
  const placing = m.panel === 'Customise'

  function finish(cancel: boolean) {
    if (!drag.current) return
    drag.current = undefined
    if (cancel) dragged.current = true
    if (frame.current) {
      delete frame.current.dataset.drag
      frame.current.style.removeProperty('--turn')
    }
    const draft = bench.decals.draft(index)
    if (!draft) return
    if (cancel) {
      bench.decals.preview(index)
      bench.render()
      m.refresh()
    } else m.editSticker(index, draft)
  }
  useLayoutEffect(() => {
    bench.decals.edit({ selected: index, placing, frame: frame.current, change: (i, p) => m.editSticker(i, p) })
    bench.render()
    const cancel = () => finish(true)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('blur', cancel)
      cancel()
      bench.decals.edit()
      bench.render()
    }
  }, [bench, index, placing])

  if (!print) return null
  const cancelPointer = (e: PointerEvent) => {
    if (e.pointerId === drag.current?.pointer) finish(true)
  }
  const gesture = (action: 'rotate' | 'resize') => ({
    onPointerDown(e: PointerEvent) {
      if (!frame.current || drag.current || e.button !== 0) return
      const box = frame.current.getBoundingClientRect()
      const cx = box.left + box.width / 2,
        cy = box.top + box.height / 2
      drag.current = { pointer: e.pointerId, print, cx, cy, x: e.clientX - cx, y: e.clientY - cy }
      dragged.current = false
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    },
    onPointerMove(e: PointerEvent) {
      const d = drag.current
      if (!d || e.pointerId !== d.pointer || !frame.current) return
      const x = e.clientX - d.cx,
        y = e.clientY - d.cy
      if (!dragged.current && Math.hypot(x - d.x, y - d.y) < 3) return
      dragged.current = true
      frame.current.dataset.drag = action
      // Measure from the original grip, so moving back undoes the whole gesture.
      let next: Placement
      if (action === 'rotate') {
        const turn = (Math.atan2(d.x * y - d.y * x, d.x * x + d.y * y) * 180) / Math.PI
        frame.current.style.setProperty('--turn', `${turn}deg`)
        next = transformSticker(d.print, 'angle', d.print.angle + turn)
      } else {
        const scale = Math.hypot(x, y) / Math.hypot(d.x, d.y)
        next = transformSticker(d.print, 'size', d.print.size * scale)
      }
      const previous = bench.decals.draft(index) ?? d.print
      if (next.size === previous.size && next.angle === previous.angle) return
      bench.decals.preview(index, next)
      bench.render()
      m.refresh()
    },
    onPointerUp(e: PointerEvent) {
      if (e.pointerId === drag.current?.pointer) finish(false)
    },
    onPointerCancel: cancelPointer,
    onLostPointerCapture: cancelPointer,
    onClick(e: MouseEvent) {
      if (e.detail && dragged.current) return
      m.editSticker(index, stepSticker(print, action === 'rotate' ? 'angle' : 'size', e.shiftKey ? -1 : 1))
    },
  })
  const draft = bench.decals.draft(index)
  return (
    <fieldset class="sticker-frame" ref={frame} aria-label={`Edit ${print.design} sticker`} hidden>
      <button
        class="turn"
        aria-label="Rotate sticker"
        data-tip={draft ? `${draft.angle}°` : 'Drag to rotate'}
        {...gesture('rotate')}
      >
        <RotateCw />
      </button>
      <button
        class="discard"
        aria-label="Remove sticker"
        data-tip="Remove sticker"
        onClick={() => m.removeSticker()}
      >
        <Trash2 />
      </button>
      <button
        class="finish"
        aria-label="Finish editing sticker"
        data-tip="Done"
        onClick={() => m.editSticker(-1)}
      >
        <Check />
      </button>
      <button
        class="scale"
        aria-label="Resize sticker"
        data-tip={draft ? `${draft.size}%` : 'Drag to resize'}
        {...gesture('resize')}
      >
        <MoveDiagonal2 />
      </button>
    </fieldset>
  )
}
