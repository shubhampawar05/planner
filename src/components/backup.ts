import { exportBackup } from '../db/backup'
import { repo } from '../db/repo'

export async function downloadBackup(today: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([await exportBackup()], { type: 'application/json' }))
  Object.assign(document.createElement('a'), { href: url, download: `planner-backup-${today}.json` }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  await repo.setSetting('lastBackup', today)
}
