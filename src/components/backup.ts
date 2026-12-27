import { exportBackup } from '../db/backup'
import { repo } from '../db/repo'
import { downloadFile } from '../lib/download'

export async function downloadBackup(today: string): Promise<void> {
  downloadFile(new Blob([await exportBackup()], { type: 'application/json' }), `planner-backup-${today}.json`)
  await repo.setSetting('lastBackup', today)
}
