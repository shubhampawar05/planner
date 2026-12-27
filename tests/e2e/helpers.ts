import { expect, type Page } from '@playwright/test'

export const NOW = '2027-01-13T09:20:00'

export async function open(page: Page, time = NOW) {
  page.on('pageerror', (e) => { throw e })
  await page.clock.setFixedTime(new Date(time))
  await page.goto('/')
}

export async function setUp(page: Page, time = NOW) {
  await open(page, time)
  await page.getByLabel('Your name').fill('Gabs')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByLabel('Your word').fill('Bloom')
  await page.getByRole('button', { name: 'Next' }).click()
  for (const [i, g] of ['Run a race', 'Read books', 'Learn Spanish'].entries()) await page.getByLabel(`${['First', 'Second', 'Third'][i]} goal`).fill(g)
  await page.getByRole('button', { name: 'Next' }).click()
  for (const [i, h] of ['Morning walk', 'Drink water', 'Read 10 pages', 'Journal'].entries()) await page.getByLabel(`${['First', 'Second', 'Third', 'Fourth'][i]} habit`).fill(h)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Open my planner' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Gabs')
}

export async function go(page: Page, id: string) {
  await page.goto(`/#/${id}`)
  await expect(page.locator(`.page-${id}`)).toBeVisible()
}

/** Text saves half a second after typing stops. */
export const settle = (page: Page) => page.waitForTimeout(700)

export async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 })
  await page.mouse.move(to.x, to.y, { steps: 5 })
  await page.mouse.up()
}

/** A real 60×40 PNG, drawn in the page. */
export async function picture(page: Page, name = 'photo.png') {
  const b64 = await page.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 60, height: 40 })
    const g = c.getContext('2d')!
    g.fillStyle = '#e76f51'
    g.fillRect(0, 0, 60, 40)
    return c.toDataURL('image/png').split(',')[1]
  })
  return { name, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }
}
