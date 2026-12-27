import { useState } from 'react'
import { MOODS } from '../config'
import { repo } from '../db/repo'
import { Blocks } from '../components/Blocks'
import { useData, useNow, useWhen } from '../components/data'
import { Face } from '../components/daily'
import { PageHead } from '../components/PageHead'
import { DraftArea, save, Stepper } from '../components/ui'
import { addMonths, daysInMonth, monthName, monthOf } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { habitsKept } from '../lib/stats'
import { todosOn } from '../lib/todos'

const QUESTIONS = [
  { id: 'well', q: 'What went well?' },
  { id: 'hard', q: 'What was hard?' },
  { id: 'let-go', q: 'What am I leaving behind?' },
]

export function Reset() {
  const d = useData()
  const { today } = useNow()
  const when = useWhen()
  const [month, setMonth] = useState(monthOf(when || today))
  const answer = (field: string, m = month) => d.reviews.find((r) => r.id === `${m}:${field}`)?.value ?? ''
  const area = (field: string, label: string) => (
    <DraftArea key={`${month}:${field}`} rows={4} aria-label={label} value={answer(field)} maxLength={5000} onSave={(v) => {
      const id = `${month}:${field}`
      if (v !== answer(field)) save(v.trim() ? repo.put('reviews', { id, month, field, value: v }) : repo.remove({ table: 'reviews', ids: [id] }))
    }} />
  )

  const inMonth = <T extends { date: string }>(rows: T[]) => rows.filter((r) => monthOf(r.date) === month)
  const days = daysInMonth(month).filter((x) => x <= today)
  const kept = habitsKept(d.allHabits, d.ticks, days, d.get('weekStart'))
  const todos = days.flatMap((x) => todosOn(d.todos, d.repeats, x))
  const moods = inMonth(d.days).filter((x) => x.kind === 'mood').map((x) => Number(x.value))
  const saved = inMonth(d.deposits).reduce((s, x) => s + x.amount, 0)
  const stats = [
    ['Habits kept', kept === null ? '–' : `${kept}%`],
    ['To-dos done', todos.length ? `${todos.filter((t) => t.done).length}/${todos.length}` : '–'],
    ['Workouts', String(inMonth(d.workouts).length)],
    ['Journal days', String(inMonth(d.days).filter((x) => x.kind === 'journal').length)],
    ['Plans', String(inMonth(d.plans).length)],
    ['Saved', formatMoney(saved, d.get('currency'))],
  ]
  const last = answer('focus', addMonths(month, -1))
  const next = monthName(addMonths(month, 1)).split(' ')[0]
  return (
    <>
      <PageHead title="Monthly reset" stat={monthName(month).split(' ')[0]} />
      <Blocks page="reset" blocks={[
        {
          id: 'summary', title: month === monthOf(today) ? 'The month so far' : month < monthOf(today) ? 'The month in review' : 'The month ahead', size: 'full',
          hint: <Stepper label={monthName(month)} prev="Previous month" next="Next month" onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} />,
          body: (
            <>
              {last && <blockquote><small>Your focus for this month</small>{last}</blockquote>}
              <dl className="totals">{stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              {moods.length > 0 && (
                <div className="mood-bar" role="img" aria-label={MOODS.map((m) => `${m.label}: ${moods.filter((x) => x === m.value).length} days`).join(', ')}>
                  {MOODS.map((m) => { const n = moods.filter((x) => x === m.value).length; return n > 0 && <span key={m.value} style={{ flexGrow: n, background: m.color }} title={`${m.label}: ${n}`}><Face mood={m.value} size={20} />{n}</span> })}
                </div>
              )}
            </>
          ),
        },
        ...QUESTIONS.map(({ id, q }) => ({ id, title: q, size: 's' as const, body: area(id, q) })),
        { id: 'focus', title: `Focus for ${next}`, size: 'full', hint: `shown here when ${next} starts`, body: area('focus', `Focus for ${next}`) },
      ]} />
    </>
  )
}
