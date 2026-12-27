import { useState } from 'react'
import { guessCurrency, HABIT_COLORS, YEAR } from '../config'
import { importBackup } from '../db/backup'
import { newId, repo } from '../db/repo'
import type { TableName } from '../db/types'
import { THEMES } from '../lib/color'
import { phaseAt } from '../lib/dates'
import { play } from '../lib/sound'
import { Scene } from '../scene/Scene'
import { applyTheme } from './theme'
import { useData, useNow } from './data'
import { Icon } from './Icon'
import { JoinForm } from './SyncPanel'
import { Dialog, Field, save, toast } from './ui'

const EMOJI_HINTS: [RegExp, string][] = [
  [/walk|steps|outside/i, '🌿'], [/water|drink|hydrat/i, '💧'], [/read|book|pages/i, '📖'], [/journal|write|diary/i, '✏️'], [/yoga|stretch|meditat|breath/i, '🧘'],
  [/run|jog/i, '🏃'], [/gym|workout|exercise|lift|train/i, '💪'], [/sleep|bed|nap/i, '😴'], [/vitamin|pill|medic/i, '💊'], [/phone|screen|scroll|social/i, '📵'],
  [/eat|veg|fruit|salad|cook/i, '🥗'], [/clean|tidy|laundry/i, '🧹'], [/draw|paint|art/i, '🎨'], [/guitar|piano|music|practi/i, '🎸'], [/spanish|french|language|german|duolingo/i, '🌍'],
  [/save|money|budget/i, '💰'], [/pray|gratitude|thank/i, '🙏'], [/dog/i, '🐕'], [/plant|garden/i, '🪴'], [/study|learn|code/i, '🧠'], [/call/i, '☎️'], [/cycle|bike/i, '🚲'],
]
export const emojiFor = (name: string) => EMOJI_HINTS.find(([r]) => r.test(name))?.[1] ?? '✨'

const ORDINALS = ['First', 'Second', 'Third', 'Fourth']

/** `more` carries on from the second question, for someone who started with only a vision board. */
export function Setup({ more = false }: { more?: boolean }) {
  const d = useData()
  const [step, setStep] = useState(more ? 1 : 0)
  const [name, setName] = useState(d.get('name'))
  const [word, setWord] = useState('')
  const [goals, setGoals] = useState(['', '', ''])
  const [habits, setHabits] = useState(['', '', '', ''])
  const [colors, setColors] = useState([d.get('c1'), d.get('c2')])
  const [existing, setExisting] = useState(false)
  const [busy, setBusy] = useState(false)
  const { hour, today } = useNow()

  const pick = (c: string[]) => { setColors(c); applyTheme(c[0], c[1]) }
  const list = (values: string[], set: (v: string[]) => void, noun: string, placeholders: string[]) => values.map((v, i) => (
    <Field key={i} label={`${ORDINALS[i]} ${noun}`}><input autoFocus={i === 0} value={v} maxLength={120} placeholder={placeholders[i]} onChange={(e) => set(values.map((x, j) => (j === i ? e.target.value : x)))} /></Field>
  ))

  const steps = [
    { q: "What's your name?", help: 'Your planner will greet you with it.', ok: !!name.trim(), body: <Field label="Your name"><input autoFocus autoComplete="given-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field> },
    { q: `What's your word for ${YEAR}?`, help: 'One word to come back to all year.', ok: !!word.trim(), body: <Field label="Your word"><input autoFocus value={word} maxLength={24} onChange={(e) => setWord(e.target.value)} /></Field> },
    { q: 'What are your 3 biggest goals?', help: 'You can change, add or remove goals later.', ok: goals.some((g) => g.trim()), body: list(goals, setGoals, 'goal', ['', '', '']) },
    { q: 'Which 4 habits will you track every day?', help: 'Each tick takes you further up the mountain.', ok: habits.some((h) => h.trim()), body: list(habits, setHabits, 'habit', ['', '', '', '']) },
    {
      q: 'What are your 2 favourite colours?', help: 'They become the background of your planner.', ok: true,
      body: (
        <>
          <div className="row two-colors">
            {colors.map((c, i) => <Field key={i} label={`${ORDINALS[i]} colour`}><input type="color" value={c} onChange={(e) => pick(colors.map((x, j) => (j === i ? e.target.value : x)))} /></Field>)}
          </div>
          <div className="theme-row" role="group" aria-label="Colour ideas">
            {THEMES.map((t) => <button key={t.id} type="button" title={t.name} aria-label={t.name} aria-pressed={t.c1 === colors[0] && t.c2 === colors[1]} style={{ background: `linear-gradient(135deg, ${t.c1}, ${t.c2})` }} onClick={() => pick([t.c1, t.c2])} />)}
          </div>
        </>
      ),
    },
  ]
  const s = steps[step]

  async function finish() {
    setBusy(true)
    const changes: { table: TableName; rec: { id: string } }[] = []
    goals.map((g) => g.trim()).filter(Boolean).forEach((title, order) => changes.push({ table: 'goals', rec: { id: newId(), title, note: '', current: 0, target: 100, step: 5, unit: '%', order } as never }))
    habits.map((h) => h.trim()).filter(Boolean).forEach((h, order) => changes.push({ table: 'habits', rec: { id: newId(), name: h, emoji: emojiFor(h), color: HABIT_COLORS[order], order, created: today } as never }))
    const settings = { c1: colors[0], c2: colors[1], theme: 'mine', currency: guessCurrency(navigator.language), word: word.trim(), name: name.trim(), boardOnly: false }
    for (const [id, value] of Object.entries(settings)) changes.push({ table: 'settings', rec: { id, value } as never })
    try {
      await repo.write(changes)
      if (more) location.hash = '#/today'
      play('cheer')
    } catch (e) {
      setBusy(false)
      save(Promise.reject(e))
    }
  }

  async function boardOnly() {
    setBusy(true)
    const settings = { name: name.trim(), currency: guessCurrency(navigator.language), boardOnly: true }
    try {
      await repo.write(Object.entries(settings).map(([id, value]) => ({ table: 'settings', rec: { id, value } as never })))
      location.hash = '#/vision'
      play('cheer')
    } catch (e) {
      setBusy(false)
      save(Promise.reject(e))
    }
  }

  return (
    <div className="setup">
      <Scene id="alpine" phase={phaseAt(hour)} progress={step / steps.length} />
      <main className="card setup-card">
        <p className="setup-count"><b>{step + 1}</b> of {steps.length}</p>
        <form key={step} onSubmit={(e) => { e.preventDefault(); if (!s.ok || busy) return; if (step < steps.length - 1) { play('pop'); setStep(step + 1) } else void finish() }}>
          <h1>{s.q}</h1>
          <p className="muted">{s.help}</p>
          {s.body}
          <div className="row between">
            {more && step === 1 ? <a className="btn" href="#/vision">Back to my board</a> : step > 0 ? <button type="button" className="btn" onClick={() => setStep(step - 1)}>Back</button> : <button type="button" className="btn link" onClick={() => setExisting(true)}>I already have a planner</button>}
            <button className="btn primary" disabled={!s.ok || busy}>{step < steps.length - 1 ? 'Next' : 'Open my planner'}</button>
          </div>
          {step === 0 && <button type="button" className="btn board-start" disabled={!s.ok || busy} onClick={() => void boardOnly()}><Icon name="vision" />Just make a vision board</button>}
        </form>
      </main>
      {existing && (
        <Dialog title="Bring your planner here" onClose={() => setExisting(false)}>
          <h3>From another device</h3>
          <JoinForm fresh onDone={() => setExisting(false)} />
          <h3>From a backup file</h3>
          <input type="file" accept="application/json,.json" aria-label="Backup file" onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            try { await importBackup(await file.text()) } catch (err) { toast((err as Error).message, { error: true }) }
          }} />
        </Dialog>
      )}
    </div>
  )
}
