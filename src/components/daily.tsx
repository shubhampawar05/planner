import { useState } from 'react'
import { GLASSES_PER_DAY, MOODS } from '../config'
import { repo } from '../db/repo'
import type { Plan, Todo } from '../db/types'
import { play } from '../lib/sound'
import { celebrate } from '../lib/confetti'
import { longDate } from '../lib/dates'
import { dayScore, goalsReached, reachesSummit } from '../lib/stats'
import { todosOn } from '../lib/todos'
import { AgendaList, PlanForm } from '../pages/Calendar'
import { useData, useNow } from './data'
import { Dialog, DraftArea, EditableText, Empty, IconButton, removeWithUndo, save, Tick, toast } from './ui'

const MOUTHS = ['M8 17Q12 12 16 17', 'M8.500 16.500Q12 14.500 15.500 16.500', 'M8.500 15.500H15.500', 'M8 14.500Q12 18 16 14.500', 'M7.500 13.500Q12 20.500 16.500 13.500Z']
export const Face = ({ mood, size = 40 }: { mood: number; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill={MOODS[mood - 1].color} />
    <circle cx="8.500" cy="10" r="1.300" fill="#232858" /><circle cx="15.500" cy="10" r="1.300" fill="#232858" />
    <path d={MOUTHS[mood - 1]} stroke="#232858" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" fill={mood === 5 ? '#fff' : 'none'} />
  </svg>
)

/** Celebrates goals that count by themselves. Call it with what is being added, before it is saved. */
export function useGoalCheer() {
  const { goals } = useData()
  return (source: string, by: number) => {
    const reached = goalsReached(goals, source, by)
    if (reached.length) celebrate()
    for (const g of reached) toast(`Goal reached: ${g.title}`)
  }
}

/** Ticks or unticks a habit, and celebrates today's summit and any goal the tick completes. */
export function useToggleHabit() {
  const d = useData()
  const { today } = useNow()
  const cheer = useGoalCheer()
  return (id: string, date: string) => {
    if (!d.ticks.some((t) => t.id === `${id}:${date}`)) {
      if (date === today && reachesSummit(dayScore(d.habits, d.ticks, today, d.get('weekStart')), id)) celebrate()
      cheer(`habit:${id}`, 1)
    }
    save(repo.toggleTick(id, date))
  }
}

export function MoodPicker({ date }: { date: string }) {
  const mood = useData().day(date, 'mood')
  return (
    <div className="moods" role="group" aria-label="Mood">
      {MOODS.map((m) => (
        <button key={m.value} type="button" aria-pressed={mood === m.value} onClick={() => { play('pop'); save(repo.setDay(date, 'mood', mood === m.value ? null : m.value)) }}>
          <Face mood={m.value} /><span>{m.label}</span>
        </button>
      ))}
    </div>
  )
}

export function Journal({ date, rows = 5 }: { date: string; rows?: number }) {
  const text = String(useData().day(date, 'journal') ?? '')
  return <DraftArea key={date} className="journal" rows={rows} value={text} aria-label="Journal" placeholder="A few lines about the day" maxLength={5000} onSave={(v) => { if (v !== text) save(repo.setDay(date, 'journal', v.trim() ? v : null)) }} />
}

/** Ends a repeating to-do from today on. Days already ticked keep their record. */
export function stopRepeat(id: string, today: string) {
  play('untick')
  save(repo.patch('todos', id, { until: today }).then(() => toast('It will not repeat again', { action: { label: 'Undo', run: () => save(repo.patch('todos', id, { until: undefined })) } })))
}

export function TodoItem({ todo, move, when }: { todo: Todo; move?: boolean; when?: string }) {
  const d = useData()
  const { today } = useNow()
  const toggle = () => {
    save(todo.repeatId ? repo.toggleRepeat(todo.repeatId, todo.date) : repo.patch('todos', todo.id, (t) => ({ done: !t.done })))
    const mine = todosOn(d.todos, d.repeats, today)
    if (!todo.done && todo.date === today && mine.every((t) => t.done || t.id === todo.id)) celebrate()
  }
  const stored = todo.updatedAt > 0
  const rule = d.repeats.find((r) => r.id === todo.repeatId && !r.until)
  const rename = async (text: string) => {
    if (rule) await repo.patch('todos', rule.id, { text })
    if (stored) await repo.patch('todos', todo.id, { text })
  }
  return (
    <li className={`item ${todo.done ? 'done' : ''}`}>
      <Tick on={todo.done} label={todo.text} onChange={toggle} />
      <EditableText value={todo.text} label="to-do" onSave={(text) => save(rename(text))} />
      {rule && <small>repeats</small>}{when && <small>{when}</small>}
      {move && <button type="button" className="btn small" onClick={() => save(repo.patch('todos', todo.id, { date: today }))}>Move to today</button>}
      {rule ? todo.date >= today && <IconButton icon="trash" label={`Stop repeating ${todo.text}`} onClick={() => stopRepeat(rule.id, today)} />
        : stored && <IconButton icon="trash" label={`Delete ${todo.text}`} onClick={() => removeWithUndo(repo.remove({ table: 'todos', ids: [todo.id] }), 'To-do')} />}
    </li>
  )
}

export function WaterGlass({ date }: { date: string }) {
  const count = Number(useData().day(date, 'water') ?? 0)
  const { today } = useNow()
  const full = count >= GLASSES_PER_DAY
  const level = 112 - (count / GLASSES_PER_DAY) * 92
  const add = () => { if (!full) { play(count + 1 === GLASSES_PER_DAY ? 'cheer' : 'water'); save(repo.bumpDay(date, 'water', 1, GLASSES_PER_DAY)) } }
  return (
    <div className="water">
      <button type="button" className="glass" aria-label={full ? `Glass is full for ${date === today ? 'today' : 'this day'}` : 'Add a glass of water'} aria-disabled={full} onClick={add}>
        <svg viewBox="0 0 110 132" aria-hidden="true">
          <defs>
            <clipPath id="glass-in"><path d="M15 16H95L87 114Q86 120 80 120H30Q24 120 23 114Z" /></clipPath>
            <linearGradient id="water-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#a9d8f8" /><stop offset="1" stopColor="#5b9fe8" /></linearGradient>
          </defs>
          <path d="M10 12H100L91 116Q90 124 82 124H28Q20 124 19 116Z" fill="#ffffff66" stroke="#ffffff" strokeWidth="2.500" />
          <g clipPath="url(#glass-in)">
            <g className="water-level" style={{ transform: `translateY(${count ? level : 134}px)` }}>
              <path className="water-wave" d="M-40 6Q-25 0-10 6T20 6 50 6 80 6 110 6 140 6V140H-40Z" fill="url(#water-fill)" />
            </g>
          </g>
          <path d="M60 104 74-4" stroke="#f29bb0" strokeWidth="6" strokeLinecap="round" /><path d="M60 104 74-4" stroke="#fff" strokeWidth="6" strokeDasharray="7 9" />
          <g transform="translate(94 14)"><circle r="13" fill="#f9c63f" /><circle r="10" fill="#fff3bf" /><path d="M0-9V9M-8-4.500 8 4.500M-8 4.500 8-4.500" stroke="#f9c63f" strokeWidth="2" /></g>
          <path d="M26 30 32 96" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        </svg>
      </button>
      <div>
        <p className="big-number" data-testid="water-count">{count}</p>
        <p className="muted">of {GLASSES_PER_DAY} glasses</p>
        <button type="button" className="btn small" disabled={!count} onClick={() => { play('untick'); save(repo.bumpDay(date, 'water', -1)) }}>Undo</button>
        <div className="beads" aria-hidden="true">{Array.from({ length: GLASSES_PER_DAY }, (_, i) => <i key={i} className={i < count ? 'on' : ''} />)}</div>
      </div>
    </div>
  )
}

/** Everything about one day, so past days can be read and corrected. */
export function DayDialog({ date, onClose }: { date: string; onClose: () => void }) {
  const d = useData()
  const { today } = useNow()
  const todos = todosOn(d.todos, d.repeats, date)
  const [plan, setPlan] = useState<Plan | null>(null)
  const toggleHabit = useToggleHabit()
  const plans = d.plans.filter((p) => p.date === date).sort((a, b) => a.time.localeCompare(b.time))
  const ticked = (id: string) => d.ticks.some((t) => t.id === `${id}:${date}`)
  const habits = d.allHabits.filter((h) => !h.archived || date < h.archived || ticked(h.id))
  return (
    <>
      <Dialog title={longDate(date)} onClose={onClose}>
        {date > today ? <Empty>This day hasn't happened yet. You can add its mood and journal when it comes.</Empty> : (
          <>
            <h3>Mood</h3><MoodPicker date={date} />
            <h3>Journal</h3><Journal date={date} rows={4} />
            {habits.length > 0 && <h3>Habits</h3>}
            <ul className="list">
              {habits.map((h) => (
                <li key={h.id} className="item"><Tick color={h.color} on={ticked(h.id)} label={h.name} onChange={() => toggleHabit(h.id, date)} /><span>{h.emoji} {h.name}</span></li>
              ))}
            </ul>
            <a className="btn small" href={`#/health/${date}`} onClick={onClose}>Water, sleep, steps and meals</a>
          </>
        )}
        {todos.length > 0 && <><h3>To-dos</h3><ul className="list">{todos.map((t) => <TodoItem key={t.id} todo={t} />)}</ul></>}
        {plans.length > 0 && <><h3>Plans</h3><AgendaList items={plans.map((p) => ({ ...p, open: () => setPlan(p) }))} /></>}
      </Dialog>
      {plan && <Dialog title="Edit plan" onClose={() => setPlan(null)}><PlanForm plan={plan} date={plan.date} onDone={() => setPlan(null)} /></Dialog>}
    </>
  )
}
