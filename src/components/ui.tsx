import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { play } from '../lib/sound'
import { Icon, type IconName } from './Icon'

/* ---------- Toasts ---------- */
/** A sticky toast stays until it is answered. `dismiss` names the button that only closes it. */
interface Toast { id: number; text: string; error?: boolean; /** Replaces an earlier toast with the same name. */ name?: string; sticky?: boolean; dismiss?: string; action?: { label: string; run: () => void } }
let toasts: Toast[] = []
let nextToast = 1
const toastSubs = new Set<() => void>()
const setToasts = (t: Toast[]) => { toasts = t; toastSubs.forEach((f) => f()) }

export function toast(text: string, opts: Omit<Toast, 'id' | 'text'> = {}) {
  const id = nextToast++
  const others = toasts.filter((t) => !opts.name || t.name !== opts.name)
  const passing = others.filter((t) => !t.sticky).slice(-2)
  setToasts([...others.filter((t) => t.sticky || passing.includes(t)), { id, text, ...opts }])
  if (!opts.sticky) setTimeout(() => setToasts(toasts.filter((t) => t.id !== id)), opts.action || opts.error ? 7000 : 3500)
}

/** Runs a save and reports a failure instead of losing it silently. */
export function save(p: Promise<unknown>): void {
  p.catch((e) => {
    console.error(e)
    toast(e?.name === 'QuotaExceededError' ? 'This device is out of space, so that was not saved.' : 'That could not be saved. Please try again.', { error: true })
  })
}

/** Deletes, then offers to undo. */
export function removeWithUndo(p: Promise<() => Promise<void>>, what: string): void {
  play('untick')
  save(p.then((undo) => toast(`${what} deleted`, { action: { label: 'Undo', run: () => save(undo()) } })))
}

export function Toasts() {
  const list = useSyncExternalStore((f) => { toastSubs.add(f); return () => void toastSubs.delete(f) }, () => toasts)
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`toast ${t.error ? 'error' : ''}`}>
          <span>{t.text}</span>
          {t.action && <button onClick={() => { t.action!.run(); setToasts(toasts.filter((x) => x.id !== t.id)) }}>{t.action.label}</button>}
          {t.sticky && <button onClick={() => setToasts(toasts.filter((x) => x.id !== t.id))}>{t.dismiss ?? 'Later'}</button>}
        </div>
      ))}
    </div>
  )
}

/* ---------- Controls ---------- */
export function IconButton({ icon, label, onClick, className = '', disabled }: { icon: IconName; label: string; onClick: () => void; className?: string; disabled?: boolean }) {
  return <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} onClick={onClick} disabled={disabled}><Icon name={icon} /></button>
}

export function Tick({ on, label, onChange, color }: { on: boolean; label: string; onChange: () => void; color?: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} className="tick" style={color ? { '--tick': color } as React.CSSProperties : undefined}
      onClick={() => { play(on ? 'untick' : 'tick'); onChange() }}>
      {on && <Icon name="check" size={16} />}
    </button>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: readonly T[] | { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o } : o
        return <button key={opt.value} type="button" aria-pressed={opt.value === value} onClick={() => onChange(opt.value)}>{opt.label}</button>
      })}
    </div>
  )
}

export function Field({ label, children, hint, error }: { label: string; children: ReactNode; hint?: string; error?: string }) {
  return <label className="field"><span>{label}</span>{children}{error ? <em className="field-error">{error}</em> : hint && <em>{hint}</em>}</label>
}

export function Swatches({ value, colors, onChange, label }: { value: string; colors: readonly string[]; onChange: (c: string) => void; label: string }) {
  return (
    <div className="swatches" role="group" aria-label={label}>
      {colors.map((c, i) => <button key={c} type="button" aria-label={`Colour ${i + 1}`} aria-pressed={c === value} style={{ background: c }} onClick={() => onChange(c)} />)}
    </div>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>

export function Ring({ value, size = 44, width = 5, children }: { value: number; size?: number; width?: number; children?: ReactNode }) {
  const r = (size - width) / 2
  const c = 2 * Math.PI * r
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={width} opacity="0.15" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ring, currentColor)" strokeWidth={width} strokeLinecap="round" strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, value))} opacity={value > 0 ? 1 : 0} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset .6s' }} />
      </svg>
      <span>{children}</span>
    </span>
  )
}

export function Stepper({ label, onPrev, onNext, prev, next, last }: { label: ReactNode; onPrev: () => void; onNext: () => void; prev: string; next: string; last?: boolean }) {
  return (
    <div className="stepper">
      <IconButton icon="left" label={prev} onClick={onPrev} /><strong aria-live="polite">{label}</strong><IconButton icon="right" label={next} disabled={last} onClick={onNext} />
    </div>
  )
}

/* ---------- Dialog ---------- */
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const el = ref.current!
    const back = document.activeElement as HTMLElement | null
    if (!el.open) el.showModal()
    return () => { el.close(); if (back?.isConnected) back.focus() }
  }, [])
  return (
    <dialog ref={ref} className={`dialog ${wide ? 'wide' : ''}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}
      onPointerDown={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="dialog-body">
        <header><h2 id={id}>{title}</h2><IconButton icon="x" label="Close" onClick={onClose} /></header>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm({ title, children, action, onConfirm, onClose }: { title: string; children: ReactNode; action: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="prose">{children}</div>
      <footer className="row end"><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn danger" onClick={onConfirm}>{action}</button></footer>
    </Dialog>
  )
}

/* ---------- Text that saves itself ---------- */
/** Saves shortly after typing stops, and at once when leaving the field, page or app. */
export function useDraft(stored: string, commit: (v: string) => void, delay = 500) {
  const [draft, setDraft] = useState<string | null>(null)
  const latest = useRef<{ draft: string | null; commit: (v: string) => void }>({ draft: null, commit })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => { latest.current.commit = commit })
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    if (latest.current.draft !== null) latest.current.commit(latest.current.draft)
    latest.current.draft = null
  }, [])
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') flush() }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', flush); flush() }
  }, [flush])
  return {
    value: draft ?? stored,
    onChange: (e: { target: { value: string } }) => {
      setDraft(e.target.value)
      latest.current.draft = e.target.value
      clearTimeout(timer.current)
      timer.current = setTimeout(flush, delay)
    },
    /** Also hands control back to the stored value, so edits synced from elsewhere show up. */
    onBlur: () => { flush(); setTimeout(() => setDraft(null), 150) },
  }
}

export function DraftArea({ value, onSave, ...rest }: { value: string; onSave: (v: string) => void } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  return <textarea {...rest} {...useDraft(value, onSave)} />
}
export function DraftInput({ value, onSave, ...rest }: { value: string; onSave: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return <input {...rest} {...useDraft(value, onSave)} />
}

/** Text that turns into an input when tapped. Enter saves, Escape cancels, empty keeps the old text. */
export function EditableText({ value, onSave, label, className = '' }: { value: string; onSave: (v: string) => void; label: string; className?: string }) {
  const [editing, setEditing] = useState(false)
  if (!editing) return <button type="button" className={`editable ${className}`} title="Tap to edit" aria-label={`Edit ${label}: ${value}`} onClick={() => setEditing(true)}>{value}</button>
  const done = (v: string) => { setEditing(false); if (v.trim() && v.trim() !== value) onSave(v.trim()) }
  return (
    <input className="editable-input" autoFocus defaultValue={value} maxLength={200} aria-label={label} onBlur={(e) => done(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); e.currentTarget.value = value; e.currentTarget.blur() } }} />
  )
}

export function AddRow({ placeholder, onAdd, label }: { placeholder: string; label: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState('')
  return (
    <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; onAdd(text.trim()); setText(''); play('pop') }}>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={label} maxLength={200} />
      <button className="btn primary" disabled={!text.trim()}>Add</button>
    </form>
  )
}
