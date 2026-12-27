import { useSyncExternalStore } from 'react'
import { db } from '../db/db'
import { onLocalChange } from '../db/repo'
import { createSync, MissingError } from './client'

export const sync = createSync(db)

export interface SyncStatus { busy: boolean; error: string | null; missing?: boolean }
let status: SyncStatus = { busy: false, error: null }
const subs = new Set<() => void>()
const set = (s: SyncStatus) => { status = s; subs.forEach((f) => f()) }

export const useSyncStatus = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f) }, () => status)

export async function runSync(): Promise<void> {
  if (!(await sync.getState())) return set({ busy: false, error: null })
  set({ ...status, busy: true, error: null })
  try {
    await sync.syncNow()
    set({ busy: false, error: null })
  } catch (e) {
    set({ busy: false, error: e instanceof Error ? e.message : 'Sync failed.', missing: e instanceof MissingError })
  }
}

/** Syncs shortly after edits, when the app comes back into view, and every minute while open. */
export function startSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => void runSync(), 1500) }
  const onVisible = () => { if (document.visibilityState === 'visible') void runSync() }
  const every = setInterval(onVisible, 60_000)
  const off = onLocalChange(soon)
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', soon)
  void runSync()
  return () => {
    clearTimeout(timer)
    clearInterval(every)
    off()
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('online', soon)
  }
}
