import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db/db'
import { runSync, sync, useSyncStatus } from '../sync'
import type { SyncState } from '../sync/client'
import { formatCode } from '../sync/crypto'
import { useNow } from './data'
import { Confirm, Field, Segmented, toast } from './ui'

const cleanServer = (s: string) => {
  const url = new URL(s.trim())
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error()
  return url.origin
}

function useServer() {
  const [server, setServer] = useState(location.origin)
  const field = (
    <details className="advanced"><summary>Server address</summary>
      <Field label="Sync server" hint="Leave this as it is unless you host the server somewhere else."><input type="url" value={server} onChange={(e) => setServer(e.target.value)} /></Field>
    </details>
  )
  return { server, field }
}

const showError = (message: string) => toast(message, { error: true })

async function attempt(work: () => Promise<unknown>, setBusy: (b: boolean) => void, onError = showError): Promise<boolean> {
  setBusy(true)
  try {
    await work()
    void runSync()
    return true
  } catch (e) {
    onError(e instanceof TypeError ? 'Enter a full server address, such as https://planner.example.com' : (e as Error).message)
    return false
  } finally {
    setBusy(false)
  }
}

/** `fresh` is used during setup, when there is nothing here to combine with. */
export function JoinForm({ fresh, onDone }: { fresh?: boolean; onDone?: () => void }) {
  const [code, setCode] = useState('')
  const [mode, setMode] = useState<'replace' | 'combine'>('replace')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { server, field } = useServer()
  return (
    <form className="stack" onSubmit={async (e) => {
      e.preventDefault()
      setError('')
      if (await attempt(() => sync.join(cleanServer(server), code, fresh || mode === 'replace'), setBusy, setError)) { toast('Your planner is here'); onDone?.() }
    }}>
      <Field label="Pairing code" hint="On your other device, it is in Settings, under Sync.">
        <input className="code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
      </Field>
      {!fresh && (
        <>
          <Segmented label="What to do with this device's planner" value={mode} onChange={setMode} options={[{ value: 'replace', label: 'Replace this one' }, { value: 'combine', label: 'Combine both' }]} />
          <p className="muted small">{mode === 'replace' ? 'Everything on this device is replaced by the synced planner.' : 'Goals, habits and to-dos from both are kept side by side.'}</p>
        </>
      )}
      {field}
      {/* Shown here, not as a toast: a toast sits behind the dialog this form can be in. */}
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy || !code.trim()}>{busy ? 'Connecting…' : 'Connect'}</button>
    </form>
  )
}

export function SyncPanel() {
  const row = useLiveQuery(async () => (await db.local.get('sync')) ?? null)
  const waiting = useLiveQuery(() => db.outbox.count()) ?? 0
  const status = useSyncStatus()
  const { minute } = useNow()
  const [busy, setBusy] = useState(false)
  const [joining, setJoining] = useState(false)
  const [showCode, setShowCode] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const { server, field } = useServer()
  if (row === undefined) return null
  const state = row?.value as SyncState | undefined

  if (!state) {
    return (
      <div className="stack">
        <p>Use the same planner on your phone and laptop. It is encrypted on this device first, so the server can't read it.</p>
        {joining ? (
          <><JoinForm onDone={() => setJoining(false)} /><button type="button" className="btn link" onClick={() => setJoining(false)}>Back</button></>
        ) : (
          <>
            <div className="row">
              <button type="button" className="btn primary" disabled={busy} onClick={async () => { if (await attempt(() => sync.enable(cleanServer(server)), setBusy)) setShowCode(true) }}>{busy ? 'Turning on…' : 'Turn on sync'}</button>
              <button type="button" className="btn" onClick={() => setJoining(true)}>I have a code</button>
            </div>
            {field}
          </>
        )}
      </div>
    )
  }
  const ago = minute - Math.floor(state.lastSynced / 60_000)
  return (
    <div className="stack">
      <p role="status" className={status.error ? 'field-error' : ''}>
        {status.error ?? (status.busy ? 'Syncing…' : waiting ? `${waiting} ${waiting === 1 ? 'change' : 'changes'} waiting to sync` : `Up to date. Last synced ${!state.lastSynced ? 'never' : ago < 1 ? 'just now' : `${ago} min ago`}.`)}
      </p>
      {status.missing && (
        <div className="stack">
          <p>The server no longer has your planner, but it is still on this device. If you didn't delete the synced copy, you can put it back. Your code stays the same.</p>
          <div className="row"><button type="button" className="btn primary" disabled={busy || status.busy} onClick={async () => { if (await attempt(() => sync.restore(), setBusy)) toast('Your planner is back on the server') }}>{busy ? 'Putting it back…' : 'Put my planner back'}</button></div>
        </div>
      )}
      <div>
        <p className="muted small">Enter this code on your other device. Anyone with it can open your planner, so keep it private. It can't be recovered if you lose every device.</p>
        {showCode ? <p className="code big-code" data-testid="pair-code">{formatCode(state.code)}</p> : null}
        <div className="row">
          <button type="button" className="btn" onClick={() => setShowCode(!showCode)}>{showCode ? 'Hide code' : 'Show code'}</button>
          <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(formatCode(state.code)).then(() => toast('Code copied'), () => { setShowCode(true); toast('Copy the code by hand', { error: true }) })}>Copy code</button>
        </div>
      </div>
      <div className="row">
        <button type="button" className="btn primary" disabled={status.busy} onClick={() => void runSync()}>Sync now</button>
        <button type="button" className="btn" onClick={() => void sync.disable().then(() => { void runSync(); toast('Sync is off here. Your planner stays on this device.') })}>Turn off here</button>
        <button type="button" className="btn link danger-text" onClick={() => setConfirm(true)}>Delete synced copy</button>
      </div>
      {confirm && (
        <Confirm title="Delete the synced copy?" action="Delete synced copy" onClose={() => setConfirm(false)} onConfirm={async () => { setConfirm(false); if (await attempt(() => sync.deleteRemote(), setBusy)) toast('Synced copy deleted') }}>
          <p>This removes your planner from the server and stops sync on all your devices. Each device keeps its own copy.</p>
        </Confirm>
      )}
    </div>
  )
}
