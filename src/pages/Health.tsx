import { useState } from 'react'
import { GLASSES_PER_DAY, MEALS, WORKOUT_MINUTES, WORKOUTS } from '../config'
import { repo } from '../db/repo'
import { Blocks } from '../components/Blocks'
import { useData, useNow, useWhen } from '../components/data'
import { useGoalCheer, WaterGlass } from '../components/daily'
import { PageHead } from '../components/PageHead'
import { AddRow, Dialog, DraftInput, EditableText, Empty, Field, IconButton, removeWithUndo, Ring, save, Stepper, Tick } from '../components/ui'
import { addDays, fmt, shortDate, weekOf } from '../lib/dates'
import { play } from '../lib/sound'

const MIN = 4
const MAX = 12

function SleepDial({ date, goal }: { date: string; goal: number }) {
  const stored = useData().day(date, 'sleep') as number | undefined
  const [live, setLive] = useState<number | null>(null)
  const value = live ?? stored
  const shown = value ?? goal
  const R = 78
  const point = (h: number, r = R) => {
    const a = Math.PI * (1 - (h - MIN) / (MAX - MIN))
    return [110 + Math.cos(a) * r, 104 - Math.sin(a) * r]
  }
  const arc = (to: number) => { const [x, y] = point(to); return `M${110 - R} 104A${R} ${R} 0 0 1 ${x} ${y}` }
  const [hx, hy] = point(shown)
  const at = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    const a = Math.atan2(104 - ((e.clientY - b.top) / b.height) * 124, ((e.clientX - b.left) / b.width) * 220 - 110)
    const t = 1 - (a < -Math.PI / 2 ? Math.PI : Math.max(0, a)) / Math.PI
    return Math.round((MIN + t * (MAX - MIN)) * 2) / 2
  }
  const commit = (v: number) => save(repo.setDay(date, 'sleep', Math.min(MAX, Math.max(MIN, v))))
  return (
    <div className="sleep">
      <svg viewBox="0 0 220 124" role="slider" tabIndex={0} aria-label="Hours of sleep" aria-valuemin={MIN} aria-valuemax={MAX} aria-valuenow={shown} aria-valuetext={value === undefined ? 'Not set' : `${value} hours`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setLive(at(e)) }}
        onPointerMove={(e) => { if (live !== null) setLive(at(e)) }}
        onPointerUp={(e) => { if (live !== null) { commit(at(e)); play('pop'); setLive(null) } }}
        onPointerCancel={() => setLive(null)}
        onKeyDown={(e) => {
          const by = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key]
          if (by) { e.preventDefault(); commit(shown + by) }
        }}>
        <path d={arc(MAX)} className="dial-track" />
        {value !== undefined && value > MIN && <path d={arc(value)} className="dial-fill" />}
        {[MIN, 6, 8, 10, MAX].map((h) => { const [x, y] = point(h, R - 24); return <text key={h} x={x} y={y + 3}>{h}h</text> })}
        <circle cx={hx} cy={hy} r="13" fill="#fff" stroke="var(--accent)" strokeWidth={value === undefined ? 1.5 : 3} />
      </svg>
      <p><span className="big-number">{value ?? '–'}</span> <span className="muted">hours · goal {goal}</span></p>
      <button type="button" className="btn small" disabled={stored === undefined} onClick={() => removeWithUndo(repo.remove({ table: 'days', ids: [`${date}:sleep`] }), 'Sleep entry')}>Clear</button>
    </div>
  )
}

function WeekChart({ week }: { week: string[] }) {
  const d = useData()
  return (
    <>
      <ul className="week-chart">
        {week.map((x) => {
          const sleep = Number(d.day(x, 'sleep') ?? 0)
          const water = Number(d.day(x, 'water') ?? 0)
          const label = `${fmt(x, { weekday: 'long' })}: ${sleep || 'no'} hours of sleep, ${water} ${water === 1 ? 'glass' : 'glasses'} of water`
          return (
            <li key={x} title={label}>
              <span className="sr-only">{label}</span>
              <span className="tubes" aria-hidden="true"><i className="sleep-bar"><b style={{ height: `${(sleep / MAX) * 100}%` }} /></i><i className="water-bar"><b style={{ height: `${(water / GLASSES_PER_DAY) * 100}%` }} /></i></span>
              <span aria-hidden="true">{fmt(x, { weekday: 'narrow' })}</span>
            </li>
          )
        })}
      </ul>
      <p className="key"><i className="sleep-bar" />Sleep <i className="water-bar" />Water</p>
    </>
  )
}

function Steps({ date, goal }: { date: string; goal: number }) {
  const steps = Number(useData().day(date, 'steps') ?? 0)
  const walk = () => { play(steps < goal && steps + 1000 >= goal ? 'cheer' : 'step'); save(repo.bumpDay(date, 'steps', 1000, 100_000)) }
  const pct = Math.min(1, steps / goal)
  return (
    <div className="steps">
      <Ring value={pct} size={124} width={12}><span><b className="big-number" data-testid="steps">{steps.toLocaleString('en')}</b><small>of {goal.toLocaleString('en')}</small></span></Ring>
      <div className="stack">
        <button type="button" className="btn" onClick={walk}>+1,000</button>
        <button type="button" className="btn" disabled={!steps} onClick={() => removeWithUndo(repo.remove({ table: 'days', ids: [`${date}:steps`] }), 'Step count')}>Reset</button>
      </div>
      <button type="button" className="trail" aria-label="Walk 1,000 more steps" onClick={walk}>
        <svg viewBox="0 0 300 54" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => <g key={i} opacity={i / 10 < pct ? 1 : 0.28} transform={`translate(${18 + i * 26} ${i % 2 ? 46 : 38})`}><ellipse rx="7" ry="3.500" /><circle cx="-10" r="3" /></g>)}
          <path d="M288 50V10" stroke="currentColor" strokeWidth="2" /><path d="M288 10h-15v11h15z" fill="var(--coral)" />
          <g className="shoes" style={{ transform: `translateX(${pct * 232}px)` }}><path d="M4 28V12h12l5 8 14 3q5 1 5 7v2H4z" fill="var(--accent)" /><path d="M3 31h38v4H3z" fill="#fff" stroke="var(--accent)" /><path d="M18 15l4-2M21 19l4-2" stroke="#fff" strokeWidth="1.500" /></g>
        </svg>
      </button>
    </div>
  )
}

function Workouts({ week, date, goal }: { week: string[]; date: string; goal: number }) {
  const d = useData()
  const { today } = useNow()
  const [type, setType] = useState(WORKOUTS[0])
  const [minutes, setMinutes] = useState(30)
  const cheer = useGoalCheer()
  const mine = d.workouts.filter((w) => week.includes(w.date)).sort((a, b) => a.date.localeCompare(b.date))
  return (
    <div className="workouts">
      <Ring value={mine.length / goal} size={104} width={11}><span><b className="big-number">{mine.length}</b><small>{week.includes(today) ? 'this week' : 'that week'}</small></span></Ring>
      <div className="stack">
        <div className="chips" role="group" aria-label="Workout">{WORKOUTS.map((w) => <button key={w} type="button" aria-pressed={w === type} onClick={() => setType(w)}>{w}</button>)}</div>
        <div className="chips" role="group" aria-label="Length">{WORKOUT_MINUTES.map((m) => <button key={m} type="button" aria-pressed={m === minutes} onClick={() => setMinutes(m)}>{m} min</button>)}
          <button type="button" className="btn primary" onClick={() => { play(mine.length + 1 === goal ? 'cheer' : 'tick'); cheer('workouts', 1); save(repo.put('workouts', { date, type, minutes })) }}>Log workout</button></div>
      </div>
      {mine.length ? <ul className="logged">{mine.map((w) => <li key={w.id}>{fmt(w.date, { weekday: 'short' })} · {w.type} {w.minutes}m<IconButton icon="x" label={`Delete ${w.type}, ${fmt(w.date, { weekday: 'long' })}`} onClick={() => removeWithUndo(repo.remove({ table: 'workouts', ids: [w.id] }), 'Workout')} /></li>)}</ul> : <p className="muted">No workouts logged in this week.</p>}
    </div>
  )
}

function Food({ date }: { date: string }) {
  const d = useData()
  const ticked = d.groceries.filter((g) => g.done)
  return (
    <div className="food">
      <div className="meals">
        {MEALS.map((slot) => {
          const id = `${date}:${slot}`
          const text = d.meals.find((m) => m.id === id)?.text ?? ''
          return <Field key={id} label={slot}><DraftInput value={text} maxLength={200} onSave={(v) => { if (v.trim() !== text) save(v.trim() ? repo.put('meals', { id, date, slot, text: v.trim() }) : repo.remove({ table: 'meals', ids: [id] })) }} /></Field>
        })}
      </div>
      <div>
        <h3>Groceries</h3>
        <AddRow label="New grocery item" placeholder="Add an item" onAdd={(text) => save(repo.put('groceries', { text, done: false, order: Date.now() }))} />
        {d.groceries.length ? (
          <ul className="list">{d.groceries.map((g) => (
            <li key={g.id} className={`item ${g.done ? 'done' : ''}`}><Tick on={g.done} label={g.text} onChange={() => save(repo.patch('groceries', g.id, (x) => ({ done: !x.done })))} /><EditableText value={g.text} label="item" onSave={(text) => save(repo.patch('groceries', g.id, { text }))} />
              <IconButton icon="trash" label={`Delete ${g.text}`} onClick={() => removeWithUndo(repo.remove({ table: 'groceries', ids: [g.id] }), 'Item')} /></li>
          ))}</ul>
        ) : <Empty>Your list is empty.</Empty>}
        {ticked.length > 0 && <button type="button" className="btn small" onClick={() => removeWithUndo(repo.remove({ table: 'groceries', ids: ticked.map((g) => g.id) }), 'Ticked items')}>Clear ticked</button>}
      </div>
    </div>
  )
}

function GoalDialog({ date, onClose }: { date: string; onClose: () => void }) {
  const d = useData()
  const { today } = useNow()
  const [f, setF] = useState({ sleep: String(d.get('goalSleep')), steps: String(d.get('goalSteps')), workouts: String(d.get('goalWorkouts')), today: String(d.day(date, 'steps') ?? 0) })
  const n = { sleep: Number(f.sleep), steps: Math.round(Number(f.steps)), workouts: Math.round(Number(f.workouts)), today: Math.round(Number(f.today)) }
  const ok = n.sleep >= MIN && n.sleep <= MAX && n.steps >= 100 && n.steps <= 100_000 && n.workouts >= 1 && n.workouts <= 21 && n.today >= 0 && n.today <= 100_000
  const input = (k: keyof typeof f) => <input type="number" inputMode="decimal" step="any" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
  return (
    <Dialog title="Health goals" onClose={onClose}>
      <form className="stack" noValidate onSubmit={(e) => {
        e.preventDefault()
        if (!ok) return
        save(Promise.all([repo.setSetting('goalSleep', n.sleep), repo.setSetting('goalSteps', n.steps), repo.setSetting('goalWorkouts', n.workouts), repo.setDay(date, 'steps', n.today || null)]))
        onClose()
      }}>
        <Field label="Hours of sleep a night" hint={`${MIN} to ${MAX}`}>{input('sleep')}</Field>
        <Field label="Steps a day" hint="100 to 100,000">{input('steps')}</Field>
        <Field label="Workouts a week" hint="1 to 21">{input('workouts')}</Field>
        <Field label={`Steps walked ${date === today ? 'today' : `on ${shortDate(date)}`}`} hint="For an exact number">{input('today')}</Field>
        {!ok && <p className="field-error" role="alert">One of these is outside its range.</p>}
        <button className="btn primary" disabled={!ok}>Save</button>
      </form>
    </Dialog>
  )
}

export function Health() {
  const d = useData()
  const { today } = useNow()
  const [goals, setGoals] = useState(false)
  const when = useWhen()
  const [day, setDay] = useState(when.length === 10 ? when : '') // Empty means today, so midnight still works.
  const date = day && day < today ? day : today
  const past = date < today
  const week = weekOf(date, d.get('weekStart'))
  const target = d.get('goalWorkouts')
  const done = d.workouts.filter((w) => week.includes(w.date)).length
  return (
    <>
      <PageHead title="Health" stat={`${done}/${target} workouts`} />
      <div className="row day-bar">
        <div className="pill"><Stepper label={past ? fmt(date, { weekday: 'short', day: 'numeric', month: 'long' }) : 'Today'} prev="Previous day" next="Next day" last={!past} onPrev={() => setDay(addDays(date, -1))} onNext={() => setDay(addDays(date, 1))} /></div>
        {past && <button type="button" className="btn" onClick={() => setDay('')}>Back to today</button>}
      </div>
      <Blocks page="health" blocks={[
        { id: 'water', title: 'Water', size: 's', hint: 'tap the glass', body: <WaterGlass date={date} /> },
        { id: 'sleep', title: 'Sleep', size: 's', hint: 'drag the dial', body: <SleepDial key={date} date={date} goal={d.get('goalSleep')} /> },
        { id: 'week', title: week.includes(today) ? 'This week' : `Week of ${shortDate(week[0])}`, size: 's', hint: 'sleep and water', body: <WeekChart week={week} /> },
        { id: 'steps', title: 'Steps', size: 's', hint: 'tap the shoes', body: <Steps date={date} goal={d.get('goalSteps')} /> },
        { id: 'workouts', title: 'Workouts', size: 'l', hint: `goal ${target} a week`, body: <Workouts week={week} date={date} goal={target} /> },
        { id: 'food', title: 'Meals and groceries', size: 'full', hint: past ? shortDate(date) : 'today', body: <Food date={date} /> },
      ]} />
      <div className="row page-actions"><button type="button" className="btn" onClick={() => setGoals(true)}>Change health goals</button></div>
      {goals && <GoalDialog date={date} onClose={() => setGoals(false)} />}
    </>
  )
}
