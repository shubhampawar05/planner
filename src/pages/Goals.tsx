import { useState } from 'react'
import { repo } from '../db/repo'
import type { Goal } from '../db/types'
import { Blocks } from '../components/Blocks'
import { useData } from '../components/data'
import { PageHead } from '../components/PageHead'
import { Dialog, Empty, Field, IconButton, removeWithUndo, save } from '../components/ui'
import { confetti } from '../lib/confetti'
import { play } from '../lib/sound'
import { goalPercent, totalProgress } from '../lib/stats'

const clean = (n: number) => Math.round(n * 100) / 100
const amount = (n: number, unit: string) => (unit === '%' ? `${n}%` : `${n.toLocaleString()} ${unit}`.trim())

function GoalForm({ goal, order, onClose }: { goal?: Goal; order: number; onClose: () => void }) {
  const d = useData()
  const [f, setF] = useState({ source: goal?.source ?? '', title: goal?.title ?? '', note: goal?.note ?? '', unit: goal?.unit ?? '%', current: String(goal?.current ?? 0), target: String(goal?.target ?? 100), step: String(goal?.step ?? 5) })
  const [tried, setTried] = useState(false)
  const n = { current: Number(f.current), target: Number(f.target), step: Number(f.step) }
  const bad = { title: !f.title.trim(), current: !(n.current >= 0), target: !(n.target > 0), step: !(n.step > 0) }
  // Linked goals start with the unit they are counted in.
  const link = (source: string) => setF({ ...f, source, unit: source === 'savings' ? d.get('currency') : source === 'workouts' ? 'workouts' : source ? 'days' : f.unit })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (
    <Dialog title={goal ? 'Edit goal' : 'New goal'} onClose={onClose}>
      <form className="stack" noValidate onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (Object.values(bad).some(Boolean)) return
        const rec = { title: f.title.trim(), note: f.note.trim(), unit: f.unit.trim(), source: f.source || undefined, ...n, current: Math.min(n.current, n.target) }
        save(goal ? repo.patch('goals', goal.id, rec) : repo.put('goals', { ...rec, order }))
        onClose()
      }}>
        <Field label="Goal" error={tried && bad.title ? 'Give the goal a name.' : undefined}><input value={f.title} maxLength={120} onChange={set('title')} /></Field>
        <Field label="Progress comes from" hint={f.source ? 'It counts by itself, from everything logged so far.' : undefined}>
          <select value={f.source} onChange={(e) => link(e.target.value)}>
            <option value="">Me, with plus and minus</option><option value="savings">My savings jar</option><option value="workouts">My workouts</option>
            {d.allHabits.map((h) => <option key={h.id} value={`habit:${h.id}`}>Ticks of {h.name}</option>)}
          </select>
        </Field>
        <div className="row fields">
          {!f.source && <Field label="Progress so far" error={tried && bad.current ? 'Enter 0 or more.' : undefined}><input type="number" min="0" step="any" inputMode="decimal" value={f.current} onChange={set('current')} /></Field>}
          <Field label="Target" error={tried && bad.target ? 'Enter a number above 0.' : undefined}><input type="number" min="0" step="any" inputMode="decimal" value={f.target} onChange={set('target')} /></Field>
        </div>
        <div className="row fields">
          <Field label="Counted in" hint="%, books, km…"><input value={f.unit} maxLength={16} onChange={set('unit')} /></Field>
          {!f.source && <Field label="Each tap adds" error={tried && bad.step ? 'Enter a number above 0.' : undefined}><input type="number" min="0" step="any" inputMode="decimal" value={f.step} onChange={set('step')} /></Field>}
        </div>
        <Field label="Why it matters"><textarea rows={2} value={f.note} maxLength={500} onChange={set('note')} /></Field>
        <footer className="row between">
          {goal ? <button type="button" className="btn link danger-text" onClick={() => { removeWithUndo(repo.remove({ table: 'goals', ids: [goal.id] }), 'Goal'); onClose() }}>Delete goal</button> : <span />}
          <button className="btn primary">Save</button>
        </footer>
      </form>
    </Dialog>
  )
}

function GoalBody({ goal, onEdit }: { goal: Goal; onEdit: () => void }) {
  const pct = goalPercent(goal)
  const bump = (dir: 1 | -1) => {
    const next = Math.min(goal.target, Math.max(0, goal.current + dir * goal.step))
    if (dir > 0 && next === goal.target && goal.current < goal.target) { confetti(); play('cheer') } else play(dir > 0 ? 'tick' : 'untick')
    save(repo.patch('goals', goal.id, (g) => ({ current: clean(Math.min(g.target, Math.max(0, g.current + dir * g.step))) })))
  }
  return (
    <div className="goal">
      {goal.note && <p className="muted">{goal.note}</p>}
      <p className="big-number">{Math.floor(pct)}%</p>
      <div className="progress" role="progressbar" aria-label={goal.title} aria-valuenow={Math.floor(pct)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
      <div className="row between">
        <span className="muted">{goal.unit === '%' ? (pct >= 100 ? 'Done' : 'So far') : goal.source ? `${goal.current.toLocaleString()} of ${amount(goal.target, goal.unit)}` : `${amount(goal.current, goal.unit)} of ${amount(goal.target, goal.unit)}`}</span>
        <span className="row">
          <IconButton icon="edit" label={`Edit ${goal.title}`} onClick={onEdit} />
          {goal.source ? <small>counts by itself</small> : <><IconButton className="round" icon="minus" label={`Less progress on ${goal.title}`} disabled={goal.current <= 0} onClick={() => bump(-1)} />
          <IconButton className="round solid" icon="plus" label={`More progress on ${goal.title}`} disabled={goal.current >= goal.target} onClick={() => bump(1)} /></>}
        </span>
      </div>
    </div>
  )
}

export function Goals() {
  const { goals } = useData()
  const [editing, setEditing] = useState<Goal | 'new' | null>(null)
  return (
    <>
      <PageHead title="Goals" stat={<span data-testid="total-progress">{totalProgress(goals)}% there</span>} />
      {goals.length ? <Blocks page="goals" blocks={goals.map((g) => ({ id: g.id, title: g.title, size: 's', body: <GoalBody goal={g} onEdit={() => setEditing(g)} /> }))} />
        : <div className="card block"><Empty>No goals yet. What would make this year a good one?</Empty></div>}
      <div className="row page-actions"><button type="button" className="btn primary" onClick={() => setEditing('new')}>Add a goal</button></div>
      {editing && <GoalForm goal={editing === 'new' ? undefined : editing} order={(goals.at(-1)?.order ?? -1) + 1} onClose={() => setEditing(null)} />}
    </>
  )
}
