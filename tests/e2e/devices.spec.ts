import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { go, open, setUp } from './helpers'

const PAGES = ['today', 'calendar', 'health', 'goals', 'finances', 'content', 'vision', 'year', 'reset', 'settings']

/** Fails if the page scrolls sideways or any two blocks overlap. */
async function layoutIsSound(page: Page, id: string) {
  await page.waitForTimeout(150)
  const issues = await page.evaluate(() => {
    const out: string[] = []
    if (document.documentElement.scrollWidth > innerWidth) out.push(`scrolls sideways by ${document.documentElement.scrollWidth - innerWidth}`)
    const boxes = [...document.querySelectorAll('.block')].map((b) => b.getBoundingClientRect())
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b, j) => {
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(`blocks ${i} and ${i + 1 + j} overlap`)
    }))
    for (const el of document.querySelectorAll('.block button, .block input, .hero button')) {
      const r = el.getBoundingClientRect()
      if (r.width && (r.right > innerWidth + 1 || r.left < -1)) out.push(`${el.getAttribute('aria-label') ?? el.textContent} is cut off`)
    }
    return out
  })
  expect(issues, id).toEqual([])
}

for (const [name, width, height] of [['small phone', 340, 640], ['phone', 390, 844], ['tablet', 820, 1100], ['laptop', 1100, 760], ['wide', 1920, 1080]] as const) {
  test(`layout on a ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await setUp(page)
    for (const id of PAGES) {
      await go(page, id)
      await layoutIsSound(page, id)
      if (width < 640) {
        const lefts = await page.locator('.block').evaluateAll((b) => new Set(b.map((x) => Math.round(x.getBoundingClientRect().left))).size)
        expect(lefts, `${id} is one column`).toBe(1)
      }
    }
  })
}

test('phone: menu reaches every page and calendar works by touch', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  await setUp(page)
  await page.getByRole('button', { name: 'Menu' }).tap()
  await page.locator('.side').getByRole('link', { name: 'Vision board' }).tap()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vision board')
  await page.locator('.tabs').getByRole('link', { name: 'Calendar' }).tap()
  await page.getByRole('button', { name: /^Friday 15 January/ }).tap()
  await page.getByLabel('Plan', { exact: true }).fill('Run')
  await page.getByRole('button', { name: 'Add plan' }).tap()
  await page.getByRole('button', { name: /^Friday 15 January, 1 planned/ }).tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Run' }).tap()
  await page.getByRole('button', { name: 'Remove plan' }).tap()
  await expect(page.getByRole('button', { name: /^Friday 15 January, nothing/ })).toBeVisible()
  await ctx.close()
})

for (const [phase, time] of [['morning', '2027-01-13T09:20:00'], ['night', '2027-01-13T23:00:00']]) {
  for (const [half, pages] of [['first pages', PAGES.slice(0, 5)], ['last pages', PAGES.slice(5)]] as const) test(`accessibility scan, ${phase}, ${half}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, time)
    const scan = async (where: string) => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(violations.map((v) => `${where}: ${v.id} ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
    }
    await scan('setup')
    await setUp(page, time)
    for (const id of pages) { await go(page, id); await scan(id) }
    await go(page, 'calendar')
    await page.getByRole('button', { name: /^Friday 15 January/ }).click()
    await scan('dialog')
    await page.keyboard.press('Escape')
    await page.keyboard.press('ControlOrMeta+k')
    await page.getByLabel('Search your planner').fill('Learn')
    await expect(page.locator('.results li')).toHaveCount(1)
    await scan('search')
  })
}

test('keyboard: skip link, tick, dialog focus', async ({ page }) => {
  await setUp(page)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible() // Tab does nothing until the planner has loaded.
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()
  await page.getByRole('checkbox', { name: /Morning walk/ }).press('Space')
  await expect(page.getByRole('checkbox', { name: /Morning walk/ })).toBeChecked()
  const edit = page.getByRole('button', { name: 'Edit', exact: true })
  await edit.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(edit).toBeFocused()
})

test('sync: pair a phone, edit on both, delete the synced copy', async ({ browser }) => {
  const [laptop, phone] = await Promise.all([browser.newContext(), browser.newContext({ viewport: { width: 390, height: 844 } })])
  const a = await laptop.newPage()
  const b = await phone.newPage()
  await setUp(a)
  await a.getByLabel('New to-do').fill('From laptop'); await a.keyboard.press('Enter')
  await go(a, 'settings')
  await a.getByRole('button', { name: 'Turn on sync' }).click()
  const code = (await a.getByTestId('pair-code').textContent())!
  await expect(a.getByText(/Up to date/)).toBeVisible()

  await open(b)
  await b.getByRole('button', { name: 'I already have a planner' }).click()
  await b.getByLabel('Pairing code').fill('WRONG')
  await b.getByRole('button', { name: 'Connect' }).click()
  await expect(b.getByText('That code is not complete.')).toBeVisible()
  await b.getByLabel('Pairing code').fill(code)
  await b.getByRole('button', { name: 'Connect' }).click()
  await expect(b.getByRole('checkbox', { name: 'From laptop' })).toBeVisible()
  await b.getByRole('checkbox', { name: 'From laptop' }).click()
  await b.waitForResponse((r) => r.request().method() === 'POST' && r.ok())

  await a.getByRole('button', { name: 'Sync now' }).click()
  await go(a, 'today')
  await expect(a.getByRole('checkbox', { name: 'From laptop' })).toBeChecked()
  await go(a, 'settings')
  await a.getByRole('button', { name: 'Delete synced copy' }).click()
  await a.getByRole('dialog').getByRole('button', { name: 'Delete synced copy' }).click()
  await expect(a.getByRole('button', { name: 'Turn on sync' })).toBeVisible()
  await go(b, 'settings')
  await b.getByRole('button', { name: 'Sync now' }).click()
  await expect(b.getByText('No synced planner was found for this code.')).toBeVisible()
  await Promise.all([laptop.close(), phone.close()])
})

test('opens offline after the first visit', async ({ page, context }) => {
  await setUp(page)
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.waitForFunction(async () => (await caches.keys()).length > 0 && !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Gabs')
})
