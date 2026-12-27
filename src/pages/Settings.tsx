import { useRef, useState } from 'react'
import { CURRENCIES, YEAR } from '../config'
import { importBackup, parseBackup } from '../db/backup'
import { repo } from '../db/repo'
import { downloadBackup } from '../components/backup'
import { Blocks } from '../components/Blocks'
import { useData, useNow, type SettingsShape } from '../components/data'
import { HabitEditor } from '../components/HabitEditor'
import { PageHead } from '../components/PageHead'
import { FollowTime, SceneGrid } from '../components/ScenePicker'
import { SyncPanel } from '../components/SyncPanel'
import { Confirm, Dialog, DraftInput, Field, save, Segmented, toast } from '../components/ui'
import { THEMES } from '../lib/color'
import { longDate } from '../lib/dates'
import { loadImage } from '../lib/image'
import { Climber } from '../scene/Scene'

const FACE = 260

/** Drag and zoom a photo inside a circle, then keep only that part. */
function FaceCropper({ src, onClose }: { src: { data: string; ratio: number }; onClose: () => void }) {
  const base = src.ratio > 1 ? { w: FACE, h: FACE * src.ratio } : { w: FACE / src.ratio, h: FACE }
  const [zoom, setZoom] = useState(1)
  const [at, setAt] = useState({ x: 0, y: 0 })
  const img = useRef<HTMLImageElement>(null)
  const size = { w: base.w * zoom, h: base.h * zoom }
  const fit = (p: { x: number; y: number }, s = size) => ({ x: Math.min((s.w - FACE) / 2, Math.max((FACE - s.w) / 2, p.x)), y: Math.min((s.h - FACE) / 2, Math.max((FACE - s.h) / 2, p.y)) })
  const done = () => {
    const c = document.createElement('canvas')
    c.width = c.height = FACE
    c.getContext('2d')!.drawImage(img.current!, (FACE - size.w) / 2 + at.x, (FACE - size.h) / 2 + at.y, size.w, size.h)
    save(repo.setSetting('face', c.toDataURL('image/png')))
    onClose()
  }
  return (
    <Dialog title="Place your face" onClose={onClose}>
      <div className="cropper" style={{ width: FACE, height: FACE }} onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={(e) => { if (e.buttons) setAt((p) => fit({ x: p.x + e.movementX, y: p.y + e.movementY })) }}>
        <img ref={img} src={src.data} alt="" draggable={false} style={{ width: size.w, height: size.h, left: (FACE - size.w) / 2 + at.x, top: (FACE - size.h) / 2 + at.y }} />
      </div>
      <Field label="Zoom"><input type="range" min="1" max="4" step="0.05" value={zoom} onChange={(e) => { const z = Number(e.target.value); setZoom(z); setAt((p) => fit(p, { w: base.w * z, h: base.h * z })) }} /></Field>
      <footer className="row end"><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={done}>Use this</button></footer>
    </Dialog>
  )
}

function FaceBlock() {
  const face = useData().get('face')
  const [src, setSrc] = useState<{ data: string; ratio: number } | null>(null)
  const pick = useRef<HTMLInputElement>(null)
  return (
    <div className="row face-block">
      <svg viewBox="-45 -95 90 105" width="96" height="112" aria-hidden="true"><Climber face={face || undefined} /></svg>
      <div className="stack">
        <p className="muted">Put your own face on the mountain, or keep the drawn climber.</p>
        <div className="row"><button type="button" className="btn" onClick={() => pick.current?.click()}>{face ? 'Change photo' : 'Use my face'}</button>{face && <button type="button" className="btn" onClick={() => save(repo.setSetting('face', ''))}>Use the drawn climber</button>}</div>
        <input ref={pick} type="file" accept="image/*" hidden aria-label="Face photo" onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) try { setSrc(await loadImage(file, 900)) } catch (err) { toast((err as Error).message, { error: true }) }
        }} />
      </div>
      {src && <FaceCropper src={src} onClose={() => setSrc(null)} />}
    </div>
  )
}

function BackupBlock() {
  const { today } = useNow()
  const pick = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [erasing, setErasing] = useState(false)
  const last = useData().get('lastBackup')
  return (
    <div className="stack">
      <p className="muted">Your planner lives in this browser. Clearing its website data removes it, so keep a backup or turn on sync.</p>
      <p className="muted">{last ? `Last backup: ${longDate(last)}.` : 'No backup yet.'}</p>
      <div className="row"><button type="button" className="btn" onClick={() => save(downloadBackup(today))}>Download backup</button><button type="button" className="btn" onClick={() => pick.current?.click()}>Restore backup</button></div>
      <button type="button" className="btn link danger-text" onClick={() => setErasing(true)}>Erase this device</button>
      <input ref={pick} type="file" accept="application/json,.json" hidden aria-label="Backup file" onChange={async (e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) try { const text = await file.text(); parseBackup(text); setPending(text) } catch (err) { toast((err as Error).message, { error: true }) }
      }} />
      {pending && (
        <Confirm title="Replace your planner?" action="Replace with backup" onClose={() => setPending(null)} onConfirm={() => { save(importBackup(pending).then(() => toast('Backup restored'))); setPending(null) }}>
          <p>Everything in the planner now is replaced by the backup. If sync is on, your other devices change too.</p>
        </Confirm>
      )}
      {erasing && (
        <Confirm title="Erase this device?" action="Erase everything" onClose={() => setErasing(false)} onConfirm={() => save(repo.wipe().then(() => { location.hash = '' }))}>
          <p>This deletes the planner from this browser and can't be undone. Synced copies and other devices are not affected.</p>
        </Confirm>
      )}
    </div>
  )
}

function RemindersBlock() {
  const d = useData()
  const supported = 'Notification' in window
  const [permission, setPermission] = useState(supported ? Notification.permission : 'denied')
  const turn = async (k: 'remindPlans' | 'remindHabits', on: boolean) => {
    await repo.setSetting(k, on)
    if (on && supported && permission === 'default') setPermission(await Notification.requestPermission())
  }
  const on = d.get('remindPlans') || d.get('remindHabits')
  return (
    <div className="stack">
      <label className="switch"><input type="checkbox" role="switch" checked={d.get('remindPlans')} onChange={(e) => save(turn('remindPlans', e.target.checked))} /><span>Before a plan with a time</span></label>
      {d.get('remindPlans') && <Field label="How long before"><select value={d.get('remindBefore')} onChange={(e) => save(repo.setSetting('remindBefore', Number(e.target.value)))}>{[5, 10, 30, 60].map((n) => <option key={n} value={n}>{n} minutes</option>)}</select></Field>}
      <label className="switch"><input type="checkbox" role="switch" checked={d.get('remindHabits')} onChange={(e) => save(turn('remindHabits', e.target.checked))} /><span>Habits still to do</span></label>
      {d.get('remindHabits') && <Field label="Remind me at"><input type="time" required value={d.get('remindAt')} onChange={(e) => { if (e.target.value) save(repo.setSetting('remindAt', e.target.value)) }} /></Field>}
      <p className="muted small">Reminders come while the planner is open, also in a background tab. A closed planner can't remind you.</p>
      {on && permission === 'default' && <button type="button" className="btn" onClick={() => void Notification.requestPermission().then(setPermission)}>Allow notifications here</button>}
      {on && permission === 'denied' && <p className="muted small">This browser is not allowing notifications, so reminders only show inside the planner.</p>}
    </div>
  )
}

export function Settings() {
  const d = useData()
  const [habits, setHabits] = useState(false)
  const set = <K extends keyof SettingsShape>(k: K, v: SettingsShape[K]) => save(repo.setSetting(k, v))
  const theme = d.get('theme')
  const toggle = (k: 'sound' | 'motion', label: string) => <label className="switch"><input type="checkbox" role="switch" checked={d.get(k)} onChange={(e) => set(k, e.target.checked)} /><span>{label}</span></label>
  return (
    <>
      <PageHead title="Settings" />
      <Blocks page="settings" blocks={[
        {
          id: 'you', title: 'You', size: 'm', body: (
            <div className="stack">
              <Field label="Your name"><DraftInput value={d.get('name')} maxLength={40} onSave={(v) => { if (v.trim()) set('name', v.trim()) }} /></Field>
              <Field label={`Your word for ${YEAR}`}><DraftInput value={d.get('word')} maxLength={24} onSave={(v) => { if (v.trim()) set('word', v.trim()) }} /></Field>
              <div className="row"><button type="button" className="btn" onClick={() => setHabits(true)}>Edit habits</button><a className="btn" href="#/goals">Edit goals</a></div>
            </div>
          ),
        },
        { id: 'climber', title: 'Your climber', size: 'm', body: <FaceBlock /> },
        {
          id: 'colours', title: 'Colours', size: 'm', body: (
            <div className="stack">
              <div className="theme-list" role="group" aria-label="Colour theme">
                {[{ id: 'mine', name: 'My colours', c1: d.get('c1'), c2: d.get('c2') }, ...THEMES].map((t) => <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => set('theme', t.id)}><i style={{ background: `linear-gradient(135deg, ${t.c1}, ${t.c2})` }} />{t.name}</button>)}
              </div>
              <div className="row two-colors">
                {(['c1', 'c2'] as const).map((k, i) => <Field key={k} label={`My ${i ? 'second' : 'first'} colour`}><input type="color" value={d.get(k)} onChange={(e) => { set(k, e.target.value); if (theme !== 'mine') set('theme', 'mine') }} /></Field>)}
              </div>
            </div>
          ),
        },
        { id: 'scene', title: 'Scene', size: 'm', body: <div className="stack"><SceneGrid /><FollowTime /></div> },
        { id: 'sync', title: 'Sync', size: 'm', hint: 'phone and laptop', body: <SyncPanel /> },
        { id: 'reminders', title: 'Reminders', size: 'm', body: <RemindersBlock /> },
        { id: 'backup', title: 'Backup', size: 'm', body: <BackupBlock /> },
        {
          id: 'preferences', title: 'Preferences', size: 'full', body: (
            <div className="row wrap prefs">
              {toggle('sound', 'Sounds')}{toggle('motion', 'Motion')}
              <div className="field"><span>Week starts on</span><Segmented label="Week starts on" value={String(d.get('weekStart'))} options={[{ value: '1', label: 'Monday' }, { value: '0', label: 'Sunday' }]} onChange={(v) => set('weekStart', Number(v))} /></div>
              <Field label="Currency"><select value={d.get('currency')} onChange={(e) => set('currency', e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            </div>
          ),
        },
      ]} />
      {habits && <HabitEditor onClose={() => setHabits(false)} />}
    </>
  )
}
