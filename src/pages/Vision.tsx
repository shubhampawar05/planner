import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { HABIT_COLORS } from '../config'
import { db } from '../db/db'
import { newId, repo } from '../db/repo'
import type { BoardItem, Photo } from '../db/types'
import { useData } from '../components/data'
import { Icon } from '../components/Icon'
import { PageHead } from '../components/PageHead'
import { Dialog, Empty, Field, IconButton, removeWithUndo, save, Swatches, toast } from '../components/ui'
import { mix } from '../lib/color'
import { loadImage } from '../lib/image'
import { play } from '../lib/sound'

/** Board height as a share of its width. */
const TALL = 0.8
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const heightOf = (it: BoardItem, w: number) => w * it.ratio

function Item({ item, board, selected, onSelect, onEdit, top }: { item: BoardItem; board: React.RefObject<HTMLDivElement | null>; selected: boolean; onSelect: () => void; onEdit: () => void; top: number }) {
  const photo = useLiveQuery(async () => (item.photoId ? ((await db.rows('photos').get(item.photoId)) as Photo | undefined) : undefined), [item.photoId])
  const [live, setLive] = useState<{ x: number; y: number; w: number } | null>(null)
  const pos = live ?? item
  // Keeps at least the middle of every item on the board, so nothing can be lost off the edge.
  const keep = (p: { x: number; y: number; w: number }) => ({ w: p.w, x: clamp(p.x, -p.w / 2, 1 - p.w / 2), y: clamp(p.y, -heightOf(item, p.w) / 2, TALL - heightOf(item, p.w) / 2) })
  const name = item.kind === 'note' ? `Note: ${item.text}` : 'Photo'

  const start = (e: React.PointerEvent<HTMLElement>, mode: 'move' | 'size') => {
    if (e.button !== 0) return
    e.stopPropagation()
    onSelect()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const width = board.current!.clientWidth
    const from = { x: e.clientX, y: e.clientY }
    let next: { x: number; y: number; w: number } | null = null
    const move = (ev: PointerEvent) => {
      const [dx, dy] = [(ev.clientX - from.x) / width, (ev.clientY - from.y) / width]
      if (!next && Math.hypot(dx, dy) * width < 4) return
      next = keep(mode === 'move' ? { x: item.x + dx, y: item.y + dy, w: item.w } : { x: item.x, y: item.y, w: clamp(item.w + dx, 0.08, 0.9) })
      setLive(next)
    }
    const end = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', end)
      el.removeEventListener('pointercancel', end)
      if (next) save(repo.patch('board', item.id, { ...next, ...(item.z < top ? { z: top + 1 } : {}) }).then(() => setLive(null)))
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
  }
  const remove = () => removeWithUndo(repo.remove({ table: 'board', ids: [item.id] }, { table: 'photos', ids: item.photoId ? [item.photoId] : [] }), item.kind === 'note' ? 'Note' : 'Photo')
  const onKey = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    const by = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key]
    if (by) { e.preventDefault(); save(repo.patch('board', item.id, (p) => keep({ x: p.x + by[0], y: p.y + by[1], w: p.w }))) }
    if (e.key === 'Delete' || e.key === 'Backspace') remove()
    if (e.key === 'Enter' && item.kind === 'note') onEdit()
  }
  return (
    <div className={`pin ${item.kind} ${selected ? 'selected' : ''} ${live ? 'moving' : ''}`} style={{ left: `${pos.x * 100}%`, top: `${(pos.y / TALL) * 100}%`, width: `${pos.w * 100}%`, aspectRatio: 1 / item.ratio, zIndex: item.z, rotate: `${item.rot}deg` }}>
      <div className="pin-body" tabIndex={0} role="group" aria-label={`${name}. Arrow keys move it, Delete removes it.`} onFocus={onSelect} onKeyDown={onKey} onPointerDown={(e) => start(e, 'move')} onDoubleClick={() => { if (item.kind === 'note') onEdit() }}>
        {item.kind === 'note' ? <p style={{ background: mix(item.color, '#ffffff', 0.55) }}>{item.text}</p> : photo?.data ? <img src={photo.data} alt="" draggable={false} /> : <span className="pin-wait" />}
      </div>
      {selected && (
        <>
          <div className="pin-tools" onPointerDown={(e) => e.stopPropagation()}>
            {item.kind === 'note' && <IconButton icon="edit" label="Edit note" onClick={onEdit} />}
            <IconButton icon="sync" label="Tilt" onClick={() => save(repo.patch('board', item.id, (p) => ({ rot: p.rot >= 9 ? -9 : p.rot + 3 })))} />
            <IconButton icon="trash" label={`Delete ${item.kind}`} onClick={remove} />
          </div>
          <button type="button" className="pin-size" aria-label="Drag to resize, or use the plus and minus keys" onPointerDown={(e) => start(e, 'size')} onKeyDown={(e) => {
            const by = { '+': 0.03, '=': 0.03, '-': -0.03 }[e.key]
            if (by) save(repo.patch('board', item.id, (p) => keep({ x: p.x, y: p.y, w: clamp(p.w + by, 0.08, 0.9) })))
          }} />
        </>
      )}
    </div>
  )
}

function NoteForm({ note, onSave, onClose }: { note?: BoardItem; onSave: (text: string, color: string) => void; onClose: () => void }) {
  const [text, setText] = useState(note?.text ?? '')
  const [color, setColor] = useState(note?.color ?? HABIT_COLORS[1])
  return (
    <Dialog title={note ? 'Edit note' : 'New note'} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onSave(text.trim(), color); onClose() } }}>
        <Field label="Note"><textarea rows={3} value={text} maxLength={160} onChange={(e) => setText(e.target.value)} /></Field>
        <Swatches label="Colour" value={color} colors={HABIT_COLORS} onChange={setColor} />
        <button className="btn primary" disabled={!text.trim()}>Save</button>
      </form>
    </Dialog>
  )
}

export function Vision() {
  const { board } = useData()
  const ref = useRef<HTMLDivElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [note, setNote] = useState<BoardItem | 'new' | null>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const top = Math.max(0, ...board.map((b) => b.z))

  async function addPhotos(files: File[]) {
    if (!files.length) return
    setBusy(true)
    let added = 0
    for (const file of files) {
      try {
        const { data, ratio } = await loadImage(file)
        const photoId = newId()
        const w = Math.min(0.28, 0.5 / ratio)
        const n = board.length + added
        await repo.write([
          { table: 'photos', rec: { id: photoId, data } as { id: string } },
          { table: 'board', rec: { id: newId(), kind: 'photo', photoId, text: '', color: '', ratio, w, x: 0.05 + ((n * 0.23) % 0.65), y: 0.04 + ((n * 0.17) % 0.4), rot: [-3, 0, 3][n % 3], z: top + added + 1 } as { id: string } },
        ])
        added++
      } catch (e) {
        toast((e as Error).name === 'QuotaExceededError' ? 'This device is out of space for photos.' : (e as Error).message, { error: true })
      }
    }
    if (added) play('pop')
    setBusy(false)
  }
  const saveNote = (text: string, color: string) => save(note && note !== 'new' ? repo.patch('board', note.id, { text, color })
    : repo.put('board', { kind: 'note', photoId: '', text, color, ratio: 0.7, w: 0.22, x: 0.36, y: 0.24, rot: -3, z: top + 1 }))

  return (
    <>
      <PageHead title="Vision board" stat={`${board.length} pinned`} />
      <section className="card block" aria-label="Board">
        <div className="row">
          <button type="button" className="btn primary" disabled={busy} onClick={() => picker.current?.click()}><Icon name="photo" />{busy ? 'Adding…' : 'Add photos'}</button>
          <button type="button" className="btn" onClick={() => setNote('new')}><Icon name="note" />Add a note</button>
          <input ref={picker} type="file" accept="image/*" multiple hidden aria-label="Photos" onChange={(e) => { void addPhotos([...(e.target.files ?? [])]); e.target.value = '' }} />
          <span className="muted small">Drag to move, pull the corner to resize.</span>
        </div>
        <div ref={ref} className={`board ${over ? 'over' : ''}`} style={{ aspectRatio: 1 / TALL }} onPointerDown={() => setSelected(null)}
          onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void addPhotos([...e.dataTransfer.files]) }}>
          {board.map((b) => <Item key={b.id} item={b} board={ref} top={top} selected={selected === b.id} onSelect={() => setSelected(b.id)} onEdit={() => setNote(b)} />)}
          {!board.length && <Empty>Add photos of what you want this year to hold.</Empty>}
        </div>
      </section>
      {note && <NoteForm note={note === 'new' ? undefined : note} onSave={saveNote} onClose={() => setNote(null)} />}
    </>
  )
}
