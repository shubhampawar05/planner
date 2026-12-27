import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { repo } from '../db/repo'
import { useData } from './data'
import { Icon } from './Icon'
import { save } from './ui'

const SIZES = ['s', 'm', 'l', 'full'] as const
type Size = (typeof SIZES)[number]
export interface Block { id: string; title: string; size: Size; hint?: ReactNode; body: ReactNode }
interface Layout { order: string[]; size: Record<string, Size>; hidden: string[] }

/** A page made of cards that can be dragged, resized and hidden. The arrangement is saved per page. */
export function Blocks({ page, blocks }: { page: string; blocks: Block[] }) {
  const key = `layout:${page}`
  const saved = useData().raw(key) as Layout | undefined
  const layout: Layout = saved ?? { order: [], size: {}, hidden: [] }
  // Blocks missing from a saved layout (added in a later version) keep their default place at the end.
  const order = [...layout.order.filter((id) => blocks.some((b) => b.id === id)), ...blocks.map((b) => b.id).filter((id) => !layout.order.includes(id))]
  const [drag, setDrag] = useState<{ id: string; order: string[] } | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const els = useRef(new Map<string, HTMLElement>())
  const rects = useRef(new Map<string, DOMRect>())
  const pointer = useRef({ x: 0, y: 0, gx: 0, gy: 0 })
  const visible = order.filter((id) => !layout.hidden.includes(id))
  const shown = drag?.order ?? visible

  const store = (l: Partial<Layout>) => save(repo.setSetting(key, { ...layout, order, ...l }))
  const move = (id: string, by: number) => {
    const next = [...visible]
    const i = next.indexOf(id)
    next.splice(i, 1)
    next.splice(i + by, 0, id)
    store({ order: [...next, ...layout.hidden] })
  }

  const follow = (id: string) => {
    const el = els.current.get(id)
    if (!el) return
    el.style.transform = ''
    const r = el.getBoundingClientRect()
    el.style.transform = `translate(${pointer.current.x - pointer.current.gx - r.left}px, ${pointer.current.y - pointer.current.gy - r.top}px)`
  }

  const signature = shown.join()
  useLayoutEffect(() => {
    if (drag) follow(drag.id)
    for (const [id, el] of els.current) {
      const from = rects.current.get(id)
      if (!from || id === drag?.id) continue
      const to = el.getBoundingClientRect()
      const [dx, dy] = [from.left - to.left, from.top - to.top]
      if ((dx || dy) && document.documentElement.dataset.motion !== 'off') el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' })
    }
    rects.current.clear()
    // Runs only when the arrangement changes; `drag` is read, not tracked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  useEffect(() => {
    if (!menu) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('.block-menu, .grip')) setMenu(null)
    }
    addEventListener('pointerdown', close)
    addEventListener('keydown', close)
    return () => { removeEventListener('pointerdown', close); removeEventListener('keydown', close) }
  }, [menu])

  function onGrip(e: React.PointerEvent<HTMLButtonElement>, id: string) {
    if (e.button !== 0) return
    const grip = e.currentTarget
    const box = els.current.get(id)!.getBoundingClientRect()
    const start = { x: e.clientX, y: e.clientY }
    pointer.current = { ...start, gx: start.x - box.left, gy: start.y - box.top }
    grip.setPointerCapture(e.pointerId)
    let current: string[] | null = null
    const onMove = (ev: PointerEvent) => {
      pointer.current.x = ev.clientX
      pointer.current.y = ev.clientY
      if (!current) {
        if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return
        current = visible
        setMenu(null)
        setDrag({ id, order: current })
      }
      const from = current.indexOf(id)
      for (const other of current) {
        if (other === id) continue
        const r = els.current.get(other)!.getBoundingClientRect()
        if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) continue
        const to = current.indexOf(other)
        // Swap only past the middle, so blocks of different sizes do not flicker back and forth.
        const mine = els.current.get(id)!
        const sameRow = Math.abs(mine.offsetTop - els.current.get(other)!.offsetTop) < 8
        const past = sameRow ? (ev.clientX - (r.left + r.right) / 2) * (to - from) > 0 : (ev.clientY - (r.top + r.bottom) / 2) * (to - from) > 0
        if (!past) break
        for (const [k, el] of els.current) rects.current.set(k, el.getBoundingClientRect())
        current = current.filter((x) => x !== id)
        current.splice(to, 0, id)
        setDrag({ id, order: current })
        break
      }
      follow(id)
      if (ev.clientY < 70) scrollBy(0, -14)
      else if (ev.clientY > innerHeight - 70) scrollBy(0, 14)
    }
    const onEnd = () => {
      grip.removeEventListener('pointermove', onMove)
      grip.removeEventListener('pointerup', onEnd)
      grip.removeEventListener('pointercancel', onEnd)
      els.current.get(id)?.style.removeProperty('transform')
      if (current) {
        const next = current
        store({ order: [...next, ...layout.hidden] })
        grip.addEventListener('click', (ev) => ev.stopPropagation(), { capture: true, once: true })
        setTimeout(() => setDrag(null), 60)
      }
    }
    grip.addEventListener('pointermove', onMove)
    grip.addEventListener('pointerup', onEnd)
    grip.addEventListener('pointercancel', onEnd)
  }

  // While dragging, only CSS order changes: moving the DOM node would drop the pointer.
  return (
    <>
      <div className={`blocks ${drag ? 'is-dragging' : ''}`}>
        {visible.map((id, i) => {
          const b = blocks.find((x) => x.id === id)!
          const size = layout.size[id] ?? b.size
          const at = SIZES.indexOf(size)
          return (
            <section key={id} ref={(el) => { if (el) els.current.set(id, el); else els.current.delete(id) }} aria-labelledby={`${page}-${id}`}
              className={`card block size-${size} ${drag?.id === id ? 'dragged' : ''}`} style={{ order: shown.indexOf(id), animationDelay: `${i * 60}ms` }}>
              <button type="button" className="grip" aria-label={`Arrange ${b.title}`} title="Drag to move, tap for options" aria-expanded={menu === id} onPointerDown={(e) => onGrip(e, id)} onClick={() => setMenu(menu === id ? null : id)} />
              {menu === id && (
                <div className="block-menu" role="group" aria-label={`Arrange ${b.title}`}>
                  <button type="button" disabled={i === 0} onClick={() => move(id, -1)}><Icon name="up" size={15} />Move earlier</button>
                  <button type="button" disabled={i === visible.length - 1} onClick={() => move(id, 1)}><Icon name="down" size={15} />Move later</button>
                  <button type="button" disabled={at === 3} onClick={() => store({ size: { ...layout.size, [id]: SIZES[at + 1] } })}><Icon name="plus" size={15} />Wider</button>
                  <button type="button" disabled={at === 0} onClick={() => store({ size: { ...layout.size, [id]: SIZES[at - 1] } })}><Icon name="minus" size={15} />Narrower</button>
                  <button type="button" disabled={visible.length === 1} onClick={() => { setMenu(null); store({ hidden: [...layout.hidden, id] }) }}><Icon name="x" size={15} />Hide</button>
                </div>
              )}
              <header className="block-head"><h2 id={`${page}-${id}`}>{b.title}</h2>{b.hint && <div className="hint">{b.hint}</div>}</header>
              <div className="block-body">{b.body}</div>
            </section>
          )
        })}
      </div>
      {layout.hidden.length > 0 && (
        <div className="hidden-blocks">
          <span>Hidden</span>
          {layout.hidden.map((id) => {
            const b = blocks.find((x) => x.id === id)
            return b && <button key={id} type="button" className="btn small" onClick={() => store({ hidden: layout.hidden.filter((x) => x !== id) })}><Icon name="plus" size={14} />{b.title}</button>
          })}
        </div>
      )}
    </>
  )
}
