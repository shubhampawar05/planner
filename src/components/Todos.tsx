import { useState } from 'react'
import { repo } from '../db/repo'
import type { Repeat } from '../db/types'
import { shortDate } from '../lib/dates'
import { play } from '../lib/sound'
import { active, nextDay, REPEATS, repeatText, todosOn } from '../lib/todos'
import { useData } from './data'
import { stopRepeat, TodoItem } from './daily'
import { EditableText, Empty, Field, IconButton, save, toast } from './ui'

function TodoForm({ today }: { today: string }) {
  const [text, setText] = useState('')
  const [day, setDay] = useState('') // Empty means today, so it stays right past midnight.
  const [every, setEvery] = useState<Repeat | ''>('')
  const date = day || today
  return (
    <form className="todo-form" onSubmit={(e) => {
      e.preventDefault()
      if (!text.trim()) return
      save(repo.put('todos', { text: text.trim(), date, done: false, order: Date.now(), ...(every ? { every } : {}) }).then(() => { if (date > today) toast(`Added for ${shortDate(date)}`) }))
      setText(''); setDay(''); setEvery('')
      play('pop')
    }}>
      <div className="add-row">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a to-do" aria-label="New to-do" maxLength={200} />
        <button className="btn primary" disabled={!text.trim()}>Add</button>
      </div>
      <div className="row fields">
        <Field label="Day"><input type="date" min={today} value={date} onChange={(e) => setDay(e.target.value)} /></Field>
        <Field label="Repeat"><select value={every} onChange={(e) => setEvery(e.target.value as Repeat | '')}><option value="">Never</option>{REPEATS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select></Field>
      </div>
    </form>
  )
}

export function Todos({ today }: { today: string }) {
  const { todos, repeats } = useData()
  const mine = todosOn(todos, repeats, today)
  // A repeating to-do that was missed comes round again, so it does not pile up here.
  const earlier = todos.filter((t) => t.date < today && !t.done && !t.repeatId)
  const later = todos.filter((t) => t.date > today).sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
  const rules = active(repeats, today)
  return (
    <>
      <TodoForm today={today} />
      {mine.length ? <ul className="list">{mine.map((t) => <TodoItem key={t.id} todo={t} />)}</ul> : <Empty>Nothing on the list for today.</Empty>}
      {earlier.length > 0 && <><h3>From earlier days</h3><ul className="list">{earlier.map((t) => <TodoItem key={t.id} todo={t} move />)}</ul></>}
      {later.length + rules.length > 0 && (
        <details className="later">
          <summary>Later and repeating ({later.length + rules.length})</summary>
          <ul className="list">
            {later.map((t) => <TodoItem key={t.id} todo={t} move when={shortDate(t.date)} />)}
            {rules.map((r) => {
              const next = nextDay(r, today)
              return (
                <li key={r.id} className="item">
                  <EditableText value={r.text} label="repeating to-do" onSave={(text) => save(repo.patch('todos', r.id, { text }))} />
                  <small>{repeatText(r)}{next && next > today && `, next ${shortDate(next)}`}</small>
                  <IconButton icon="trash" label={`Stop repeating ${r.text}`} onClick={() => stopRepeat(r.id, today)} />
                </li>
              )
            })}
          </ul>
        </details>
      )}
    </>
  )
}
