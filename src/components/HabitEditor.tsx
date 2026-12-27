import { useState } from 'react'
import { HABIT_COLORS, HABIT_EMOJI } from '../config'
import { repo } from '../db/repo'
import type { Habit } from '../db/types'
import { useData, useNow } from './data'
import { emojiFor } from './Setup'
import { AddRow, Confirm, Dialog, EditableText, Empty, IconButton, removeWithUndo, save, Swatches, toast } from './ui'

export function HabitEditor({ onClose }: { onClose: () => void }) {
  const d = useData()
  const { today } = useNow()
  const [open, setOpen] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Habit | null>(null)
  const archived = d.allHabits.filter((h) => h.archived)
  const archive = (h: Habit) => save(repo.patch('habits', h.id, { archived: today }).then(() => toast(`${h.name} archived. Its history is kept.`)))
  const swap = (i: number, j: number) => {
    const next = [...d.habits]
    ;[next[i], next[j]] = [next[j], next[i]]
    save(repo.write(next.map((h, order) => ({ table: 'habits', rec: { ...h, order } }))))
  }
  const remove = (h: Habit) => removeWithUndo(repo.remove({ table: 'habits', ids: [h.id] }, { table: 'ticks', ids: d.ticks.filter((t) => t.habitId === h.id).map((t) => t.id) }), 'Habit')
  return (
    <>
      <Dialog title="Edit habits" onClose={onClose}>
        {!d.habits.length && <Empty>No habits yet. Add the first one below.</Empty>}
        <ul className="list">
          {d.habits.map((h, i) => (
            <li key={h.id} className="habit-row">
              <div className="item">
                <button type="button" className="emoji" style={{ background: h.color }} aria-expanded={open === h.id} aria-label={`Change icon and colour of ${h.name}`} onClick={() => setOpen(open === h.id ? null : h.id)}>{h.emoji}</button>
                <EditableText value={h.name} label="habit" onSave={(name) => save(repo.patch('habits', h.id, { name }))} />
                <IconButton icon="up" label={`Move ${h.name} up`} disabled={i === 0} onClick={() => swap(i, i - 1)} />
                <IconButton icon="down" label={`Move ${h.name} down`} disabled={i === d.habits.length - 1} onClick={() => swap(i, i + 1)} />
                <IconButton icon="archive" label={`Archive ${h.name}`} onClick={() => archive(h)} />
              </div>
              {open === h.id && (
                <div className="habit-look">
                  <div className="emoji-grid" role="group" aria-label="Icon">{HABIT_EMOJI.map((e) => <button key={e} type="button" aria-pressed={e === h.emoji} onClick={() => save(repo.patch('habits', h.id, { emoji: e }))}>{e}</button>)}</div>
                  <Swatches label="Colour" value={h.color} colors={HABIT_COLORS} onChange={(color) => save(repo.patch('habits', h.id, { color }))} />
                </div>
              )}
            </li>
          ))}
        </ul>
        <AddRow label="New habit" placeholder="Add a habit" onAdd={(name) => save(repo.put('habits', { name, emoji: emojiFor(name), color: HABIT_COLORS[d.habits.length % HABIT_COLORS.length], order: (d.allHabits.at(-1)?.order ?? -1) + 1, created: today }))} />
        {archived.length > 0 && (
          <>
            <h3>Archived</h3>
            <ul className="list">
              {archived.map((h) => (
                <li key={h.id} className="item">
                  <span className="grow">{h.emoji} {h.name}</span>
                  <button type="button" className="btn small" aria-label={`Restore ${h.name}`} onClick={() => save(repo.patch('habits', h.id, { archived: undefined }))}>Restore</button>
                  <IconButton icon="trash" label={`Delete ${h.name}`} onClick={() => setDeleting(h)} />
                </li>
              ))}
            </ul>
          </>
        )}
      </Dialog>
      {deleting && (
        <Confirm title={`Delete ${deleting.name}?`} action="Delete habit and history" onClose={() => setDeleting(null)} onConfirm={() => { remove(deleting); setDeleting(null) }}>
          <p>This also deletes every day you ticked it, so your streak, points and past months can go down. Leave it archived to keep them.</p>
        </Confirm>
      )}
    </>
  )
}
