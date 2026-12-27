import { useMemo, useRef, useState } from 'react'
import { MOODS, YEAR } from '../config'
import { useData, useNow } from '../components/data'
import { DayDialog, Face } from '../components/daily'
import { PageHead } from '../components/PageHead'
import { daysInYear, fmt, longDate, monthOf, weekday } from '../lib/dates'

export function Year() {
  const d = useData()
  const { today } = useNow()
  const days = useMemo(() => daysInYear(YEAR), [])
  const months = useMemo(() => [...new Set(days.map(monthOf))], [days])
  const [open, setOpen] = useState<string | null>(null)
  const [focus, setFocus] = useState(days.includes(today) ? today : days[0])
  const grid = useRef<HTMLDivElement>(null)
  const weekStart = d.get('weekStart')
  const moods = new Map(days.map((x) => [x, Number(d.day(x, 'mood') ?? 0)]))
  const count = [...moods.values()].filter(Boolean).length

  // One tab stop for 365 dots; the arrow keys move between them.
  const onKey = (e: React.KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key]
    if (!by) return
    e.preventDefault()
    const next = days[Math.min(days.length - 1, Math.max(0, days.indexOf(focus) + by))]
    setFocus(next)
    grid.current?.querySelector<HTMLElement>(`[data-date="${next}"]`)?.focus()
  }
  return (
    <>
      <PageHead title="Year in dots" stat={`${count}/${days.length} days`} />
      <section className="card block" aria-label={`Every day of ${YEAR}`}>
        <div className="year" ref={grid} onKeyDown={onKey}>
          {months.map((m) => (
            <div key={m} className="year-month">
              <h2>{fmt(`${m}-01`, { month: 'long' })}</h2>
              <div className="dots">
                {days.filter((x) => monthOf(x) === m).map((x, i) => {
                  const mood = moods.get(x)!
                  return <button key={x} type="button" data-date={x} tabIndex={x === focus ? 0 : -1} className={x === today ? 'today' : ''} title={`${longDate(x)}${mood ? `: ${MOODS[mood - 1].label}` : ''}`} aria-label={`${longDate(x)}, ${mood ? MOODS[mood - 1].label : 'no mood yet'}`}
                    style={{ background: mood ? MOODS[mood - 1].color : undefined, gridColumnStart: i === 0 ? weekday(x, weekStart) + 1 : undefined }} onClick={() => { setFocus(x); setOpen(x) }} />
                })}
              </div>
            </div>
          ))}
        </div>
        <ul className="legend">
          {MOODS.map((m) => <li key={m.value}><Face mood={m.value} size={22} />{m.label} <b>{[...moods.values()].filter((v) => v === m.value).length}</b></li>)}
        </ul>
        {!count && <p className="muted center">{today < days[0] ? `The dots start on ${longDate(days[0])} ${YEAR}. Moods you pick before then are saved, but have no dot here.` : 'Pick a mood on Today and its dot fills with colour. Tap any past dot to add one you missed.'}</p>}
      </section>
      {open && <DayDialog date={open} onClose={() => setOpen(null)} />}
    </>
  )
}
