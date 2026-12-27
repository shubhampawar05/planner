import { useMemo, useState } from 'react'
import { HABIT_COLORS } from '../config'
import type { BoardItem } from '../db/types'
import { artOf, EMOJI, stickerRatio, STICKERS, WORDS, WORD_STYLES, wordRatio, type WordStyle } from '../lib/stickers'
import { Dialog, Field, save, Segmented, Swatches } from './ui'

export type Piece = Pick<BoardItem, 'kind' | 'text' | 'color' | 'ratio' | 'style'>

export function StickerArt({ piece }: { piece: Piece }) {
  const { kind, text, color, ratio, style } = piece
  const art = useMemo(() => artOf({ kind, text, color, ratio, style }), [kind, text, color, ratio, style])
  return (
    <svg className="art" viewBox={`0 0 ${art.w} ${art.h}`} aria-hidden="true">
      {art.parts.map((p, i) => {
        const paint = { fill: p.fill ?? 'none', stroke: p.stroke, strokeWidth: p.width, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
        return 'd' in p ? <path key={i} d={p.d} {...paint} /> : <text key={i} x={p.x} y={p.y} textAnchor="middle" style={{ font: p.font }} {...paint}>{p.text}</text>
      })}
    </svg>
  )
}

const STYLES = [...WORD_STYLES]
/** Close enough to show a word in the picker; the real width is measured when it is added. */
const roughly = (text: string) => 100 / (text.length * 29 + 56)

export function StickerPicker({ onAdd, onClose }: { onAdd: (p: Piece) => Promise<unknown>; onClose: () => void }) {
  const [tab, setTab] = useState<'stickers' | 'words'>('stickers')
  const [color, setColor] = useState(HABIT_COLORS[0])
  const [style, setStyle] = useState<WordStyle>('bold')
  const [own, setOwn] = useState('')
  const [added, setAdded] = useState(0)
  const add = (piece: Piece | Promise<Piece>) => save(Promise.resolve(piece).then(onAdd).then(() => setAdded((n) => n + 1)))
  const addSticker = (text: string) => add({ kind: 'sticker', text, color, ratio: stickerRatio(text) })
  const addWord = (text: string) => add(wordRatio(text, style).then((ratio) => ({ kind: 'word' as const, text, color, style, ratio })))
  return (
    <Dialog title="Stickers and words" onClose={onClose}>
      <div className="stack">
        <Segmented label="What to add" value={tab} options={[{ value: 'stickers', label: 'Stickers' }, { value: 'words', label: 'Words' }]} onChange={setTab} />
        <Swatches label="Colour" value={color} colors={HABIT_COLORS} onChange={setColor} />
        {tab === 'stickers' ? (
          <div className="sticker-grid" role="group" aria-label="Stickers">
            {Object.entries(STICKERS).map(([id, s]) => <button key={id} type="button" aria-label={s.name} title={s.name} onClick={() => addSticker(id)}><StickerArt piece={{ kind: 'sticker', text: id, color, ratio: stickerRatio(id) }} /></button>)}
            {EMOJI.map((e) => <button key={e} type="button" aria-label={e} onClick={() => addSticker(e)}><StickerArt piece={{ kind: 'sticker', text: e, color, ratio: 1 }} /></button>)}
          </div>
        ) : (
          <>
            <Segmented label="Style" value={style} options={STYLES} onChange={setStyle} />
            <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (own.trim()) { addWord(own.trim()); setOwn('') } }}>
              <input value={own} maxLength={24} placeholder="Your own words" aria-label="Your own words" onChange={(e) => setOwn(e.target.value)} />
              <button className="btn primary" disabled={!own.trim()}>Add</button>
            </form>
            <div className="word-grid" role="group" aria-label="Words">
              {WORDS.map((w) => <button key={w} type="button" aria-label={w} onClick={() => addWord(w)}><StickerArt piece={{ kind: 'word', text: w, color, style, ratio: roughly(w) }} /></button>)}
            </div>
          </>
        )}
      </div>
      <footer className="row between sticker-foot"><p className="muted small" role="status">{added ? `${added} added to your board` : 'Tap to add. Move them on the board.'}</p><button type="button" className="btn primary" onClick={onClose}>Done</button></footer>
    </Dialog>
  )
}

/** Changes a word, or a drawn sticker's colour. */
export function PieceForm({ piece, onSave, onClose }: { piece: BoardItem; onSave: (p: Partial<BoardItem>) => Promise<unknown>; onClose: () => void }) {
  const [text, setText] = useState(piece.text)
  const [color, setColor] = useState(piece.color)
  const [style, setStyle] = useState<WordStyle>((piece.style as WordStyle) ?? 'bold')
  const word = piece.kind === 'word'
  const submit = async () => {
    if (!word) return onSave({ color })
    const ratio = await wordRatio(text.trim(), style)
    // Keeps the letters the same size when the word gets longer or shorter, growing from the middle but not off the board.
    const w = Math.min(0.9, (piece.w * piece.ratio) / ratio)
    const x = Math.min(0.99 - w, Math.max(0.01, piece.x + (piece.w - w) / 2))
    await onSave({ text: text.trim(), color, style, ratio, w, x })
  }
  return (
    <Dialog title={word ? 'Edit words' : 'Sticker colour'} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { save(submit()); onClose() } }}>
        {word && <Field label="Words"><input value={text} maxLength={24} onChange={(e) => setText(e.target.value)} /></Field>}
        {word && <Segmented label="Style" value={style} options={STYLES} onChange={setStyle} />}
        <Swatches label="Colour" value={color} colors={HABIT_COLORS} onChange={setColor} />
        <button className="btn primary" disabled={!text.trim()}>Save</button>
      </form>
    </Dialog>
  )
}
