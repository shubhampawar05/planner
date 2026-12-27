import { useState } from 'react'
import { HABIT_COLORS } from '../config'
import { repo } from '../db/repo'
import type { ContentItem, Plan } from '../db/types'
import { useData, useNow } from '../components/data'
import { PageHead } from '../components/PageHead'
import { ContentForm } from './Content'
import { Dialog, Empty, Field, removeWithUndo, save, Stepper, Swatches } from '../components/ui'
import { addMonths, fmt, longDate, monthGrid, monthName, monthOf, weekOf } from '../lib/dates'
import { play } from '../lib/sound'

export function PlanForm({ plan, date, onDone }: { plan?: Plan; date: string; onDone: () => void }) {
  const [f, setF] = useState({ title: plan?.title ?? '', time: plan?.time ?? '', date: plan?.date ?? date, note: plan?.note ?? '', color: plan?.color ?? HABIT_COLORS[3] })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const ok = f.title.trim() && f.date
  return (
    <form className="stack" onSubmit={(e) => {
      e.preventDefault()
      if (!ok) return
      const rec = { ...f, title: f.title.trim(), note: f.note.trim() }
      save(plan ? repo.patch('plans', plan.id, rec) : repo.put('plans', rec))
      play('pop')
      onDone()
    }}>
      <Field label="Plan"><input value={f.title} maxLength={120} onChange={set('title')} /></Field>
      <div className="row fields">
        <Field label="Time (optional)"><input type="time" value={f.time} onChange={set('time')} /></Field>
        <Field label="Date"><input type="date" required value={f.date} onChange={set('date')} /></Field>
      </div>
      <Field label="Note (optional)"><textarea rows={2} value={f.note} maxLength={1000} onChange={set('note')} /></Field>
      <Swatches label="Colour" value={f.color} colors={HABIT_COLORS} onChange={(color) => setF({ ...f, color })} />
      <footer className="row between">
        {plan ? <button type="button" className="btn link danger-text" onClick={() => { removeWithUndo(repo.remove({ table: 'plans', ids: [plan.id] }), 'Plan'); onDone() }}>Remove plan</button> : <span />}
        <button className="btn primary" disabled={!ok}>{plan ? 'Save' : 'Add plan'}</button>
      </footer>
    </form>
  )
}

/** Plans and dated content for any day, with the forms that edit them. */
export function useAgenda() {
  const d = useData()
  const [plan, setPlan] = useState<Plan | null>(null)
  const [post, setPost] = useState<ContentItem | null>(null)
  const on = (date: string) => [
    ...d.plans.filter((p) => p.date === date).sort((a, b) => a.time.localeCompare(b.time)).map((p) => ({ id: p.id, time: p.time, title: p.title, color: p.color, open: () => setPlan(p) })),
    ...d.content.filter((c) => c.date === date).map((c) => ({ id: c.id, time: '', title: c.title, color: '#a48fe6', open: () => setPost(c) })),
  ]
  const forms = (
    <>
      {plan && <Dialog title="Edit plan" onClose={() => setPlan(null)}><PlanForm plan={plan} date={plan.date} onDone={() => setPlan(null)} /></Dialog>}
      {post && <ContentForm item={post} onClose={() => setPost(null)} />}
    </>
  )
  return { on, forms }
}

export function AgendaList({ items }: { items: ReturnType<ReturnType<typeof useAgenda>['on']> }) {
  return <ul className="list">{items.map((p) => <li key={p.id}><button type="button" className="line-btn" onClick={p.open}><i className="dot" style={{ background: p.color }} /><span>{p.title}</span><small>{p.time}</small></button></li>)}</ul>
}

export function Calendar() {
  const d = useData()
  const { on, forms } = useAgenda()
  const { today } = useNow()
  const [month, setMonth] = useState(monthOf(today))
  const [day, setDay] = useState<string | null>(null)
  const weekStart = d.get('weekStart')
  const count = d.plans.filter((p) => monthOf(p.date) === month).length
  return (
    <>
      <PageHead title="Calendar" stat={`${count} ${count === 1 ? 'plan' : 'plans'}`} />
      <section className="card block" aria-label="Month">
        <div className="row between cal-head">
          <Stepper label={monthName(month)} prev="Previous month" next="Next month" onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} />
          <button type="button" className="btn" disabled={month === monthOf(today)} onClick={() => setMonth(monthOf(today))}>This month</button>
        </div>
        <div className="cal-week" aria-hidden="true">{weekOf(today, weekStart).map((x) => <span key={x}>{fmt(x, { weekday: 'short' })}</span>)}</div>
        <div className="cal">
          {monthGrid(month, weekStart).map((date) => {
            const items = on(date)
            return (
              <div key={date} className={`cal-day ${monthOf(date) !== month ? 'other' : ''} ${date === today ? 'today' : ''}`}>
                <button type="button" className="cal-hit" aria-label={`${longDate(date)}, ${items.length ? `${items.length} planned` : 'nothing planned'}. Add a plan`} onClick={() => setDay(date)} />
                <span className="cal-num" aria-hidden="true">{Number(date.slice(8))}</span>
                {items.slice(0, 3).map((p) => <button key={p.id} type="button" className="chip" style={{ '--chip': p.color } as React.CSSProperties} onClick={p.open}>{p.time && <b>{p.time}</b>}<span>{p.title}</span></button>)}
                {items.length > 3 && <span className="more">+{items.length - 3} more</span>}
              </div>
            )
          })}
        </div>
      </section>
      {day && (
        <Dialog title={longDate(day)} onClose={() => setDay(null)}>
          {on(day).length ? <AgendaList items={on(day).map((p) => ({ ...p, open: () => { setDay(null); p.open() } }))} /> : <Empty>Nothing planned yet.</Empty>}
          <h3>Add a plan</h3>
          <PlanForm date={day} onDone={() => setDay(null)} />
        </Dialog>
      )}
      {forms}
    </>
  )
}
