import type { PlannerDB } from '../db/db'
import { createRepo } from '../db/repo'
import { TABLES, type Rec, type TableName } from '../db/types'
import { deriveKeys, formatCode, isCode, newCode, open, recordKey, seal, type Keys } from './crypto'

/** `created` tells one server copy from a later one made with the same code. */
export interface SyncState { code: string; server: string; cursor: number; lastSynced: number; created?: number }
interface Change { key: string; updatedAt: number; body: string }

export class SyncError extends Error {}
/** The server answered, but holds nothing for this code. */
export class MissingError extends SyncError {}

const PUSH_BYTES = 3_000_000
const PUSH_COUNT = 400

export function createSync(db: PlannerDB, fetcher: typeof fetch = (...a) => fetch(...a)) {
  let keys: { code: string; keys: Keys } | null = null
  let running: Promise<void> | null = null

  const getState = async () => (await db.local.get('sync'))?.value as SyncState | undefined
  const setState = (s: SyncState) => db.local.put({ key: 'sync', value: s })

  async function keysFor(code: string): Promise<Keys> {
    if (keys?.code !== code) keys = { code, keys: await deriveKeys(code) }
    return keys.keys
  }

  async function call<T>(s: SyncState, method: string, path = '', body?: unknown): Promise<T> {
    const k = await keysFor(s.code)
    let res: Response
    try {
      res = await fetcher(`${s.server}/api/spaces/${k.space}${path}`, {
        method,
        headers: { authorization: `Bearer ${k.token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(60_000),
      })
    } catch {
      throw new SyncError("Can't reach the sync server. Changes are safe here and will sync later.")
    }
    const isJson = res.headers.get('content-type')?.includes('application/json')
    if (res.ok && isJson) return (await res.json()) as T
    if (!isJson) throw new SyncError('There is no sync server at this address.')
    if (res.status === 404) throw new MissingError('No synced planner was found for this code.')
    const { error } = (await res.json().catch(() => ({}))) as { error?: string }
    throw new SyncError(error ?? `The sync server answered with an error (${res.status}).`)
  }

  async function pull(): Promise<void> {
    for (;;) {
      const s = await getState()
      if (!s) return
      const k = await keysFor(s.code)
      const page = await call<{ changes: Change[]; cursor: number; more: boolean; created?: number }>(s, 'GET', `/changes?since=${s.cursor}`)
      if (page.created && page.created !== s.created && (s.created || s.cursor)) {
        // The server lost its copy and another was started: our place in the old one means nothing.
        // Read it from the beginning, and offer everything here in case the new copy lacks it.
        await db.transaction('rw', [...TABLES, 'outbox', 'local'], async () => {
          if ((await getState())?.code !== s.code) return
          await createRepo(db).queueAll()
          await setState({ ...s, cursor: 0, created: page.created })
        })
        continue
      }
      const incoming: { table: TableName; rec: Rec }[] = []
      for (const c of page.changes) {
        const { table, rec } = (await open(k, c.key, c.updatedAt, c.body)) as { table: TableName; rec: Rec }
        if (TABLES.includes(table)) incoming.push({ table, rec: { ...rec, updatedAt: c.updatedAt } })
      }
      await db.transaction('rw', [...TABLES, 'outbox', 'local'], async () => {
        // Sync may have been switched off or the device erased while we were waiting.
        if ((await getState())?.code !== s.code) return
        for (const { table, rec } of incoming) {
          const mine = await db.rows(table).get(rec.id)
          // On a tie the server's copy wins, so every device settles on the same one.
          if (mine && mine.updatedAt > rec.updatedAt) continue
          await db.rows(table).put(rec)
          await db.outbox.delete(`${table}:${rec.id}`)
        }
        await setState({ ...s, cursor: page.cursor, created: page.created })
      })
      if (!page.more) return
    }
  }

  async function push(): Promise<void> {
    const skip = new Set<string>()
    for (;;) {
      const s = await getState()
      if (!s) return
      const k = await keysFor(s.code)
      const queued = (await db.outbox.toArray()).filter((e) => !skip.has(e.key))
      const changes: Change[] = []
      const sent: { key: string; table: TableName; id: string; updatedAt: number }[] = []
      let bytes = 0
      for (const e of queued) {
        if (changes.length >= PUSH_COUNT || bytes > PUSH_BYTES) break
        const rec = await db.rows(e.table).get(e.id)
        skip.add(e.key)
        if (!rec) {
          await db.outbox.delete(e.key)
          continue
        }
        const key = await recordKey(k, e.table, e.id)
        const body = await seal(k, key, rec.updatedAt, { table: e.table, rec })
        changes.push({ key, updatedAt: rec.updatedAt, body })
        sent.push({ ...e, updatedAt: rec.updatedAt })
        bytes += body.length
      }
      if (!changes.length) return
      const { from, to } = await call<{ from: number; to: number }>(s, 'POST', '/changes', { changes })
      await db.transaction('rw', [...TABLES, 'outbox', 'local'], async () => {
        const now = await getState()
        if (now?.code !== s.code) return
        for (const e of sent) {
          // Edited again while uploading: leave it queued.
          if ((await db.rows(e.table).get(e.id))?.updatedAt === e.updatedAt) await db.outbox.delete(e.key)
        }
        // Nobody else wrote in between, so there is no need to download our own changes.
        if (from === now.cursor) await setState({ ...now, cursor: to })
      })
    }
  }

  function syncNow(): Promise<void> {
    running ??= (async () => {
      try {
        await pull()
        await push()
        const s = await getState()
        if (s) await setState({ ...s, lastSynced: Date.now() })
      } finally {
        running = null
      }
    })()
    return running
  }

  /** Starts a new synced planner from what is on this device. */
  async function enable(server: string): Promise<string> {
    const s: SyncState = { code: newCode(), server, cursor: 0, lastSynced: 0 }
    await call(s, 'PUT')
    await createRepo(db).queueAll()
    await setState(s)
    await syncNow()
    return s.code
  }

  /** Joins an existing one. `replace` drops what is here; otherwise both are combined. */
  async function join(server: string, code: string, replace: boolean): Promise<void> {
    if (!isCode(code)) throw new SyncError('That code is not complete. It has 32 letters and numbers.')
    const s: SyncState = { code: formatCode(code), server, cursor: 0, lastSynced: 0 }
    await call(s, 'GET', '/changes?since=0') // Fails before anything here is touched.
    const repo = createRepo(db)
    if (replace) await repo.wipe()
    else await repo.queueAll()
    await setState(s)
    await syncNow()
  }

  /** Puts the planner back on a server that lost it, with the same code. The next pull notices and uploads everything. */
  async function restore(): Promise<void> {
    const s = await getState()
    if (!s) return
    await running?.catch(() => {})
    await call(s, 'PUT')
    await syncNow()
  }

  /** Stops syncing here. The planner stays on this device. */
  async function disable(): Promise<void> {
    await db.local.delete('sync')
    await db.outbox.clear()
  }

  async function deleteRemote(): Promise<void> {
    const s = await getState()
    if (s) await call(s, 'DELETE')
    await disable()
  }

  return { getState, syncNow, enable, join, restore, disable, deleteRemote }
}
