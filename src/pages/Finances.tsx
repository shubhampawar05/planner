import { useState } from 'react'
import { EXPENSE_CATEGORIES, HABIT_COLORS, INCOME_CATEGORIES } from '../config'
import { repo } from '../db/repo'
import type { Deposit, Transaction } from '../db/types'
import { Blocks } from '../components/Blocks'
import { useData, useNow, useWhen } from '../components/data'
import { useGoalCheer } from '../components/daily'
import { PageHead } from '../components/PageHead'
import { Dialog, Empty, Field, removeWithUndo, save, Segmented, Stepper } from '../components/ui'
import { celebrate } from '../lib/confetti'
import { addMonths, monthName, monthOf, shortDate } from '../lib/dates'
import { formatMoney, parseAmount, toInput } from '../lib/money'
import { play } from '../lib/sound'

const COINS = 60
const PER_ROW = 7

function Jar({ pct }: { pct: number }) {
  const n = pct > 0 ? Math.max(1, Math.floor(pct * COINS)) : 0
  return (
    <svg className="jar" viewBox="0 0 200 230" role="img" aria-label={`Savings jar, ${Math.floor(pct * 100)}% full`}>
      <path d="M46 34H154Q152 48 166 58 180 68 180 90V196Q180 220 156 220H44Q20 220 20 196V90Q20 68 34 58 48 48 46 34Z" fill="#ffffff70" />
      {Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / PER_ROW)
        const x = 37 + (i % PER_ROW) * 21 + (row % 2 ? 4 : -4) + ((i * 13) % 5) - 2
        return (
          <g key={i} transform={`translate(${x} ${204 - row * 15.500})`}><g className="coin-drop" style={{ animationDelay: `${Math.min(i * 14, 700)}ms` }}>
            <circle r="11.500" fill="#d99a2b" /><circle r="10.500" cy="-1" fill="#f6c84c" /><circle r="7" cy="-1" fill="none" stroke="#e0a834" strokeWidth="1.500" />
          </g></g>
        )
      })}
      <path d="M46 34H154Q152 48 166 58 180 68 180 90V196Q180 220 156 220H44Q20 220 20 196V90Q20 68 34 58 48 48 46 34Z" fill="none" stroke="#fff" strokeWidth="3" />
      <rect x="40" y="16" width="120" height="20" rx="8" fill="var(--accent)" opacity="0.85" /><rect x="84" y="22" width="32" height="5" rx="2.500" fill="#fff" opacity="0.8" />
      <path d="M34 96V180" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
    </svg>
  )
}

function JarGoal({ onClose }: { onClose: () => void }) {
  const d = useData()
  const [name, setName] = useState(d.get('jarName'))
  const [target, setTarget] = useState(d.get('jarTarget') ? toInput(d.get('jarTarget')) : '')
  const amount = parseAmount(target)
  return (
    <Dialog title="Savings goal" onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!amount) return; save(Promise.all([repo.setSetting('jarName', name.trim()), repo.setSetting('jarTarget', amount)])); onClose() }}>
        <Field label="Saving for"><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={`Goal (${d.get('currency')})`} hint="You can change this at any time."><input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
        <button className="btn primary" disabled={!amount}>Save goal</button>
      </form>
    </Dialog>
  )
}

function DepositForm({ deposit, onClose }: { deposit: Deposit; onClose: () => void }) {
  const [text, setText] = useState(toInput(Math.abs(deposit.amount)))
  const [date, setDate] = useState(deposit.date)
  const amount = parseAmount(text)
  const cheer = useGoalCheer()
  return (
    <Dialog title={deposit.amount > 0 ? 'Edit saving' : 'Edit withdrawal'} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!amount || !date) return; cheer('savings', (Math.sign(deposit.amount) * amount - deposit.amount) / 100); save(repo.patch('deposits', deposit.id, { amount: Math.sign(deposit.amount) * amount, date })); onClose() }}>
        <Field label="Amount"><input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <Field label="Date"><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <footer className="row between"><button type="button" className="btn link danger-text" onClick={() => { removeWithUndo(repo.remove({ table: 'deposits', ids: [deposit.id] }), 'Entry'); onClose() }}>Delete</button><button className="btn primary" disabled={!amount}>Save</button></footer>
      </form>
    </Dialog>
  )
}

function JarBlock({ saved }: { saved: number }) {
  const d = useData()
  const { today } = useNow()
  const [text, setText] = useState('')
  const [goal, setGoal] = useState(false)
  const [editing, setEditing] = useState<Deposit | null>(null)
  const money = (n: number) => formatMoney(n, d.get('currency'))
  const target = d.get('jarTarget')
  const amount = parseAmount(text)
  const cheer = useGoalCheer()
  const add = (sign: 1 | -1) => {
    if (!amount) return
    save(repo.put('deposits', { date: today, amount: sign * amount }))
    if (sign > 0 && target && saved < target && saved + amount >= target) celebrate(); else play(sign > 0 ? 'coin' : 'untick')
    cheer('savings', (sign * amount) / 100)
    setText('')
  }
  const log = [...d.deposits].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
  return (
    <div className="jar-block">
      <Jar pct={target ? Math.min(1, Math.max(0, saved / target)) : saved > 0 ? 0.1 : 0} />
      <div className="stack">
        <div><p className="big-number" data-testid="saved">{money(saved)}</p>
          <p className="muted">{target ? `of ${money(target)}${d.get('jarName') ? ` for ${d.get('jarName')}` : ''}` : 'Set a goal to see the jar fill up.'}</p></div>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); add(1) }}>
          <Field label="Amount"><input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <div className="row"><button className="btn primary" disabled={!amount}>Add to jar</button><button type="button" className="btn" disabled={!amount || amount > saved} onClick={() => add(-1)}>Take out</button></div>
        </form>
        <button type="button" className="btn" onClick={() => setGoal(true)}>{target ? 'Change goal' : 'Set a goal'}</button>
      </div>
      {log.length > 0 && <ul className="list scroll">{log.map((x) => <li key={x.id}><button type="button" className="line-btn" onClick={() => setEditing(x)}><span>{x.amount > 0 ? 'Saved' : 'Took out'}</span><small>{shortDate(x.date)}</small><b>{money(Math.abs(x.amount))}</b></button></li>)}</ul>}
      {goal && <JarGoal onClose={() => setGoal(false)} />}
      {editing && <DepositForm deposit={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function EntryForm({ entry, onDone }: { entry?: Transaction; onDone?: () => void }) {
  const { today } = useNow()
  const [f, setF] = useState({ type: entry?.type ?? 'out', amount: entry ? toInput(entry.amount) : '', category: entry?.category ?? EXPENSE_CATEGORIES[0], date: entry?.date ?? today, note: entry?.note ?? '' })
  const amount = parseAmount(f.amount)
  const options = f.type === 'out' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (
    <form className="stack" onSubmit={(e) => {
      e.preventDefault()
      if (!amount || !f.date) return
      const rec = { ...f, amount, note: f.note.trim() }
      save(entry ? repo.patch('transactions', entry.id, rec) : repo.put('transactions', rec))
      play('coin')
      setF({ ...f, amount: '', note: '' })
      onDone?.()
    }}>
      <Segmented label="Kind" value={f.type} options={[{ value: 'out', label: 'Expense' }, { value: 'in', label: 'Income' }]} onChange={(type) => setF({ ...f, type, category: (type === 'out' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES)[0] })} />
      <div className="row fields">
        <Field label="Amount"><input inputMode="decimal" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Category"><select value={f.category} onChange={set('category')}>{options.map((c) => <option key={c}>{c}</option>)}</select></Field>
      </div>
      <div className="row fields">
        <Field label="Date"><input type="date" required value={f.date} onChange={set('date')} /></Field>
        <Field label="Note (optional)"><input value={f.note} maxLength={120} onChange={set('note')} /></Field>
      </div>
      <footer className="row between">
        {entry ? <button type="button" className="btn link danger-text" onClick={() => { removeWithUndo(repo.remove({ table: 'transactions', ids: [entry.id] }), 'Entry'); onDone?.() }}>Delete</button> : <span />}
        <button className="btn primary" disabled={!amount}>{entry ? 'Save' : 'Add entry'}</button>
      </footer>
    </form>
  )
}

export function Finances() {
  const d = useData()
  const { today } = useNow()
  const when = useWhen()
  const [month, setMonth] = useState(monthOf(when || today))
  const [editing, setEditing] = useState<Transaction | null>(null)
  const money = (n: number) => formatMoney(n, d.get('currency'))
  const saved = d.deposits.reduce((s, x) => s + x.amount, 0)
  const rows = d.transactions.filter((t) => monthOf(t.date) === month).sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
  const sum = (type: 'in' | 'out') => rows.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0)
  const [income, spent] = [sum('in'), sum('out')]
  const current = month === monthOf(today)
  const during = current ? 'this month' : `in ${monthName(month)}`
  const byCategory = EXPENSE_CATEGORIES.map((c, i) => ({ c, color: HABIT_COLORS[i % HABIT_COLORS.length], n: rows.filter((t) => t.type === 'out' && t.category === c).reduce((s, t) => s + t.amount, 0) })).filter((x) => x.n).sort((a, b) => b.n - a.n)
  return (
    <>
      <PageHead title="Finances" stat={d.get('jarTarget') ? `${Math.min(100, Math.max(0, Math.floor((saved / d.get('jarTarget')) * 100)))}% saved` : undefined} />
      <Blocks page="finances" blocks={[
        { id: 'jar', title: 'Savings jar', size: 'm', hint: d.get('jarName') || undefined, body: <JarBlock saved={saved} /> },
        {
          id: 'month', title: current ? 'This month' : 'Month overview', size: 'm',
          hint: <Stepper label={monthName(month)} prev="Previous month" next="Next month" onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} />,
          body: (
            <>
              <dl className="totals"><div><dt>In</dt><dd>{money(income)}</dd></div><div><dt>Out</dt><dd>{money(spent)}</dd></div><div><dt>Left</dt><dd data-testid="left">{money(income - spent)}</dd></div></dl>
              {byCategory.length ? <ul className="cat-bars">{byCategory.map((x) => <li key={x.c}><span>{x.c}</span><i><b style={{ width: `${(x.n / byCategory[0].n) * 100}%`, background: x.color }} /></i><span>{money(x.n)}</span></li>)}</ul> : <Empty>No spending {during}.</Empty>}
            </>
          ),
        },
        { id: 'add', title: 'Add an entry', size: 'm', body: <EntryForm /> },
        {
          id: 'entries', title: 'Entries', size: 'm', hint: monthName(month),
          body: rows.length ? <ul className="list scroll">{rows.map((t) => <li key={t.id}><button type="button" className="line-btn" onClick={() => setEditing(t)}><span>{t.category}{t.note && <small> {t.note}</small>}</span><small>{shortDate(t.date)}</small><b className={t.type}>{t.type === 'in' ? '+' : '−'}{money(t.amount)}</b></button></li>)}</ul> : <Empty>Nothing logged {during}.</Empty>,
        },
      ]} />
      {editing && <Dialog title="Edit entry" onClose={() => setEditing(null)}><EntryForm entry={editing} onDone={() => setEditing(null)} /></Dialog>}
    </>
  )
}
