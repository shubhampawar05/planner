import { useEffect } from 'react'
import { db } from '../db/db'
import { repo } from '../db/repo'
import { addDays, iso } from '../lib/dates'
import { plansDue } from '../lib/reminders'
import { dayScore } from '../lib/stats'
import { downloadBackup } from './backup'
import { useData, useNow } from './data'
import { save, toast } from './ui'

const BACKUP_EVERY = 30
const ASK_AGAIN = 7

async function notify(title: string, body: string, tag: string) {
  toast(`${title}: ${body}`, { sticky: true, dismiss: 'OK' })
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const opts = { body, tag, icon: '/icon-192.png' }
  try {
    const n = new Notification(title, opts)
    n.onclick = () => { window.focus(); n.close() }
  } catch {
    // Android only allows notifications through the service worker.
    await (await navigator.serviceWorker?.getRegistration())?.showNotification(title, opts)
  }
}

/** Shows a reminder once, however many tabs are open or reloads happen. Kept on this device only. */
async function once(date: string, id: string, today: string, show: () => Promise<void>) {
  const key = `reminded:${date}:${id}`
  try {
    await db.local.add({ key, value: 1 })
  } catch (e) {
    if ((e as Error).name === 'ConstraintError') return
    throw e
  }
  await db.local.where('key').between('reminded:', `reminded:${today}`).delete()
  await show()
}

/** Reminders for plans and habits, and a monthly suggestion to back up. Works while the planner is open. */
export function Nudges() {
  const d = useData()
  const { minute, today, clock } = useNow()
  const [plans, before, habits, at] = [d.get('remindPlans'), d.get('remindBefore'), d.get('remindHabits'), d.get('remindAt')]

  useEffect(() => {
    if (!plans) return
    for (const p of plansDue(d.plans, minute * 60_000, before)) once(p.date, `${p.id}:${p.time}`, today, () => notify(p.time, p.title, p.id)).catch(console.error)
  }, [plans, before, d.plans, minute, today])

  const left = habits && clock >= at ? dayScore(d.habits, d.ticks, today, d.get('weekStart')).left.map((h) => h.name).join(', ') : ''
  useEffect(() => {
    if (left) once(today, 'habits', today, () => notify('Still to do today', left, 'habits')).catch(console.error)
  }, [left, today])

  // Without a backup yet, the month runs from when the planner came to this device.
  const [last, asked] = [d.get('lastBackup'), d.get('backupAsked')]
  const since = last || iso(new Date(Math.min(...d.settings.map((s) => s.updatedAt))))
  const stale = since <= addDays(today, -BACKUP_EVERY) && asked <= addDays(today, -ASK_AGAIN)
  useEffect(() => {
    if (!stale) return
    save(repo.setSetting('backupAsked', today))
    toast(last ? "It's been a month since your last backup" : "You haven't made a backup yet", { sticky: true, action: { label: 'Back up now', run: () => save(downloadBackup(today)) } })
  }, [stale, last, today])
  return null
}
