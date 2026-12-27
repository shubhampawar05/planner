import { useState } from 'react'
import { YEAR } from '../config'
import { repo } from '../db/repo'
import type { Habit } from '../db/types'
import { Blocks } from '../components/Blocks'
import { useData, useNow, usePhase } from '../components/data'
import { Journal, MoodPicker, useToggleHabit, WaterGlass } from '../components/daily'
import { HabitEditor } from '../components/HabitEditor'
import { Icon } from '../components/Icon'
import { ScenePicker } from '../components/ScenePicker'
import { Todos } from '../components/Todos'
import { Empty, Ring, save, Segmented } from '../components/ui'
import { mix, readable } from '../lib/color'
import { dayNames, greetingAt, longDate, PHASES, phaseAt, weekOf } from '../lib/dates'
import { play } from '../lib/sound'
import { byHabit, dayScore, habitStreak, isHabitDay, last7, level, points, streak, weekCount, weekStreak } from '../lib/stats'
import { SceneThumb } from '../scene/Scene'
import { AgendaList, useAgenda } from './Calendar'

function HabitCard({ habit, dates, today }: { habit: Habit; dates: Set<string>; today: string }) {
  const on = dates.has(today)
  const weekStart = useData().get('weekStart')
  const toggle = useToggleHabit()
  const goal = habit.perWeek
  const count = goal ? weekCount(dates, today, weekStart) : 0
  const run = goal ? weekStreak(dates, today, goal, weekStart) : habitStreak(habit, dates, today)
  const unit = goal ? 'week' : 'day'
  const style = { '--habit': habit.color, '--habit-ink': readable(mix(habit.color, '#1d1a3c', 0.5), mix(habit.color, '#ffffff', 0.25), 5) } as React.CSSProperties
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={`${habit.name}, ${goal ? `${count} of ${goal} this week, ` : ''}${run} ${unit} streak`} className="habit" style={style} onClick={() => { play(on ? 'untick' : 'tick'); toggle(habit.id, today) }}>
      <span className="habit-emoji">{habit.emoji}</span>
      <span className="habit-tick">{on && <Icon name="check" size={18} />}</span>
      <strong>{habit.name}{goal && <small>{count} of {goal} this week</small>}{habit.days && <small>{dayNames(habit.days, weekStart)}</small>}</strong>
      <span className="habit-foot"><span>🔥 {run} {run === 1 ? unit : `${unit}s`}</span><span className="week-dots">{(goal ? weekOf(today, weekStart) : last7(today)).map((x) => <i key={x} className={dates.has(x) ? 'on' : ''} />)}</span></span>
    </button>
  )
}

function Habits({ today }: { today: string }) {
  const d = useData()
  const { habits } = d
  const dates = byHabit(d.ticks)
  const of = (h: Habit) => dates.get(h.id) ?? new Set<string>()
  const [filter, setFilter] = useState<'All' | 'To do' | 'Done'>('All')
  const [editing, setEditing] = useState(false)
  // A habit on a day off, or one that has reached its number for the week, is neither done today nor to do.
  const toDo = (h: Habit) => !of(h).has(today) && isHabitDay(h, today) && (!h.perWeek || weekCount(of(h), today, d.get('weekStart')) < h.perWeek)
  const shown = habits.filter((h) => filter === 'All' || (filter === 'Done' ? of(h).has(today) : toDo(h)))
  return (
    <>
      <div className="row between">
        <Segmented label="Show habits" value={filter} options={['All', 'To do', 'Done'] as const} onChange={setFilter} />
        <button type="button" className="btn" onClick={() => setEditing(true)}>Edit</button>
      </div>
      {shown.length ? <div className="habits">{shown.map((h) => <HabitCard key={h.id} habit={h} dates={of(h)} today={today} />)}</div>
        : <Empty>{!habits.length ? 'No habits yet. Tap Edit to add one.' : filter === 'Done' ? 'Nothing ticked yet today.' : 'All done for today.'}</Empty>}
      {editing && <HabitEditor onClose={() => setEditing(false)} />}
    </>
  )
}

function Plans({ today }: { today: string }) {
  const { on, forms } = useAgenda()
  const items = on(today)
  return <>{items.length ? <AgendaList items={items} /> : <Empty>Nothing planned for today.</Empty>}{forms}</>
}

const PHASE_NAMES = { sunrise: 'Sunrise', day: 'Daytime', sunset: 'Sunset', night: 'Night' }

export function Today() {
  const d = useData()
  const { today, hour, clock } = useNow()
  const phase = usePhase()
  const [scenes, setScenes] = useState(false)
  const { done, total } = dayScore(d.habits, d.ticks, today, d.get('weekStart'))
  const run = streak(new Set(d.ticks.map((t) => t.date)), today)
  const pts = points(d)
  const count = `${done} of ${total} done`
  const natural = phaseAt(hour)

  return (
    <>
      <header className="hero on-scene">
        <div className="hero-text">
          <p className="eyebrow">{longDate(today)}<i />{clock}</p>
          <h1>{greetingAt(hour)}, <span>{d.get('name')}</span></h1>
          <p>My word for {YEAR} is <em>{d.get('word')}</em></p>
        </div>
        <div className="hero-side">
          <div className="row end">
            <p className="pill">🔥 <b>{run}</b> day streak</p>
            <p className="pill"><i className="coin" /><b>{pts.toLocaleString()}</b> points<span className="split">level {level(pts)}</span></p>
          </div>
          <div className="pill bar">
            <Ring value={total ? done / total : 0} size={36}>{done}</Ring><b className="bar-count">{count}</b>
            <div className="phases" role="group" aria-label="Time of day in the scene">
              {PHASES.map((p) => (
                <button key={p} type="button" aria-pressed={p === phase} aria-label={PHASE_NAMES[p]} title={p === natural ? `${PHASE_NAMES[p]} (now)` : PHASE_NAMES[p]} className={p === natural ? 'now' : ''} onClick={() => save(repo.setSetting('phase', p === natural ? 'auto' : p))}><Icon name={p} /></button>
              ))}
            </div>
            <button type="button" className="scene-btn" onClick={() => setScenes(true)}><SceneThumb id={d.get('scene')} phase={phase} />Scene</button>
          </div>
        </div>
      </header>
      <Blocks page="today" blocks={[
        { id: 'habits', title: "Today's habits", size: 'full', hint: <><span>every tick takes you higher</span> <span data-testid="habit-count">{count}</span></>, body: <Habits today={today} /> },
        { id: 'plans', title: "Today's plans", size: 'full', hint: <a href="#/calendar">Open calendar</a>, body: <Plans today={today} /> },
        { id: 'todos', title: 'To-do', size: 'm', body: <Todos today={today} /> },
        { id: 'mood', title: 'Mood', size: 'm', hint: 'how was today?', body: <MoodPicker date={today} /> },
        { id: 'journal', title: 'Journal', size: 'm', hint: 'saves as you type', body: <Journal date={today} /> },
        { id: 'water', title: 'Water', size: 'm', hint: 'tap the glass', body: <WaterGlass date={today} /> },
      ]} />
      {scenes && <ScenePicker onClose={() => setScenes(false)} />}
    </>
  )
}
