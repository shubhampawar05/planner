import { appendFileSync, cpSync, mkdtempSync, rmSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { createApp } from '../../server/app'
import { open, setUp } from './helpers'

const watchPersist = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { asked: number }
  w.asked = 0
  navigator.storage.persisted = async () => false
  navigator.storage.persist = async () => { w.asked++; return true }
})
const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked: number }).asked)

test('asks the browser to keep the planner after setup and after a restore', async ({ page, browser }) => {
  await watchPersist(page)
  await open(page)
  expect(await asked(page)).toBe(0)
  await setUp(page)
  await expect.poll(() => asked(page)).toBe(1)

  const other = await browser.newPage()
  await watchPersist(other)
  await open(other)
  await other.getByRole('button', { name: 'I already have a planner' }).click()
  const backup = { app: 'life-planner', version: 1, tables: { settings: [{ id: 'name', value: 'Gabs' }] } }
  await other.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) })
  await expect(other.getByRole('heading', { level: 1 })).toContainText('Gabs')
  await expect.poll(() => asked(other)).toBe(1)
  await other.close()
})

for (const tabs of ['one tab', 'two tabs']) test(`a new version waits to be accepted and never interrupts typing, ${tabs}`, async ({ browser }) => {
  const dir = mkdtempSync(join(tmpdir(), 'planner-update-'))
  cpSync('dist', dir, { recursive: true })
  const server = createApp({ dbPath: ':memory:', staticDir: dir, allowNewSpaces: false, maxSpaceBytes: 1 })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const context = await browser.newContext({ baseURL: `http://localhost:${(server.address() as AddressInfo).port}` })
  try {
    const page = await context.newPage()
    await setUp(page)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    const second = tabs === 'two tabs' ? await context.newPage() : null
    await second?.goto('/')
    const draft = page.getByLabel('New to-do')
    await draft.fill('Half typed')

    appendFileSync(join(dir, 'sw.js'), '\n// a newer version')
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update() })
    await expect(page.getByText('A new version is ready')).toBeVisible()
    await expect(draft).toHaveValue('Half typed')

    if (second) {
      // Accepting it in one tab reloads that tab only.
      await expect(second.getByText('A new version is ready')).toBeVisible()
      await Promise.all([second.waitForEvent('load'), second.getByRole('button', { name: 'Update' }).click()])
      await expect(second.getByRole('heading', { level: 1 })).toContainText('Gabs')
      await expect(second.getByText('A new version is ready')).toHaveCount(0)
      await expect(draft).toHaveValue('Half typed')
    }
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Update' }).click()])
    await expect(draft).toHaveValue('')
  } finally {
    await context.close()
    server.closeAllConnections()
    server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
