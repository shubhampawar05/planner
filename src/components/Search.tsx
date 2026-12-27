import { useEffect, useMemo, useRef, useState } from 'react'
import { fmt, monthName } from '../lib/dates'
import { MAX_HITS, search, type Hit, type Target } from '../lib/search'
import { PlanForm } from '../pages/Calendar'
import { ContentForm } from '../pages/Content'
import { useData } from './data'
import { DayDialog } from './daily'
import { Dialog, Empty } from './ui'

const when = (h: Hit) => (h.kind === 'Monthly reset' ? monthName(h.date.slice(0, 7)) : h.date && fmt(h.date, { day: 'numeric', month: 'short', year: 'numeric' }))

/** Looks through everything typed. A result opens on top, so closing it leads back to the list. */
export function Search({ onClose }: { onClose: () => void }) {
  const d = useData()
  const [text, setText] = useState('')
  const [open, setOpen] = useState<Target | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])
  const hits = useMemo(() => search(d, text), [d, text])
  const back = () => setOpen(null)
  const pick = (t: Target) => {
    if (!('hash' in t)) return setOpen(t)
    location.assign(t.hash)
    onClose()
  }
  return (
    <>
      <Dialog title="Search" onClose={onClose}>
        <input ref={input} type="search" value={text} maxLength={100} aria-label="Search your planner" placeholder="Plans, to-dos, journal, goals…" onChange={(e) => setText(e.target.value)} />
        <p className="sr-only" role="status">{text.trim().length > 1 ? `${hits.length} found` : ''}</p>
        {hits.length > 0 && (
          <ul className="list results">
            {hits.slice(0, MAX_HITS).map((h) => (
              <li key={h.id}><button type="button" className="line-btn" onClick={() => pick(h.target)}><span><small>{h.kind}{h.date && ` · ${when(h)}`}</small>{h.text}</span></button></li>
            ))}
          </ul>
        )}
        {hits.length > MAX_HITS && <p className="muted small">Showing the first {MAX_HITS} of {hits.length}. Type more to narrow it down.</p>}
        {!hits.length && <Empty>{text.trim().length > 1 ? 'Nothing found.' : 'Type at least 2 letters.'}</Empty>}
      </Dialog>
      {open && 'day' in open && <DayDialog date={open.day} onClose={back} />}
      {open && 'plan' in open && <Dialog title="Edit plan" onClose={back}><PlanForm plan={open.plan} date={open.plan.date} onDone={back} /></Dialog>}
      {open && 'post' in open && <ContentForm item={open.post} onClose={back} />}
    </>
  )
}
