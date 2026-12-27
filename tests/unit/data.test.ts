import 'fake-indexeddb/auto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../server/app'
import { exportBackup, importBackup } from '../../src/db/backup'
import { PlannerDB } from '../../src/db/db'
import { createRepo } from '../../src/db/repo'
import { createSync } from '../../src/sync/client'
import { formatCode, isCode, newCode } from '../../src/sync/crypto'

let n = 0
const device = () => {
  const db = new PlannerDB(`test-${n++}`)
  return { db, repo: createRepo(db), sync: createSync(db) }
}
const todo = (text: string) => ({ text, date: '2027-01-01', done: false, order: 1 })
const live = async (db: PlannerDB, t: 'todos' | 'days' | 'ticks' | 'photos') => (await db.rows(t).toArray()).filter((r) => !r.deleted)

describe('repository', () => {
  it('counts every tap when taps overlap', async () => {
    const { db, repo } = device()
    await Promise.all(Array.from({ length: 12 }, () => repo.bumpDay('2027-01-01', 'water', 1, 8)))
    expect(((await db.rows('days').get('2027-01-01:water')) as unknown as { value: number }).value).toBe(8)
  })
  it('restores a delete exactly', async () => {
    const { db, repo } = device()
    const id = await repo.put('todos', todo('a'))
    const undo = await repo.remove({ table: 'todos', ids: [id] })
    expect(await live(db, 'todos')).toHaveLength(0)
    await undo()
    expect(await live(db, 'todos')).toMatchObject([{ text: 'a', done: false }])
  })
  it('ticks a day of a repeating to-do once, and two devices agree on its id', async () => {
    const { db, repo } = device()
    await repo.put('todos', { ...todo('Bins'), id: 'r', every: 'day' })
    await repo.toggleRepeat('r', '2027-01-02')
    expect(await db.rows('todos').get('r:2027-01-02')).toMatchObject({ text: 'Bins', date: '2027-01-02', done: true, repeatId: 'r' })
    await Promise.all([repo.toggleRepeat('r', '2027-01-02'), repo.toggleRepeat('r', '2027-01-02'), repo.toggleRepeat('r', '2027-01-02')])
    expect(await db.rows('todos').get('r:2027-01-02')).toMatchObject({ done: false })
    expect(await db.outbox.get('todos:r:2027-01-02')).toBeTruthy()
  })
  it('round-trips a backup and removes what is not in it', async () => {
    const a = device()
    await a.repo.put('todos', todo('keep'))
    const file = await exportBackup(a.db)
    const b = device()
    await b.repo.put('todos', todo('gone'))
    await importBackup(file, b.db)
    expect(await live(b.db, 'todos')).toMatchObject([{ text: 'keep' }])
  })
  it('refuses damaged backups without changing anything', async () => {
    const { db, repo } = device()
    await repo.put('todos', todo('safe'))
    await expect(importBackup('nope', db)).rejects.toThrow('not a planner backup')
    await expect(importBackup(JSON.stringify({ app: 'life-planner', version: 1, tables: { todos: [{ id: 'x' }] } }), db)).rejects.toThrow('damaged')
    await expect(importBackup(JSON.stringify({ app: 'life-planner', version: 1, tables: { photos: [{ id: 'x', data: 'javascript:1' }] } }), db)).rejects.toThrow('damaged')
    expect(await live(db, 'todos')).toHaveLength(1)
  })
})

describe('server files', () => {
  it('compresses text for browsers that accept it, and notices new versions', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'planner-'))
    const text = 'const a = 1\n'.repeat(500)
    writeFileSync(join(dir, 'a.js'), text)
    writeFileSync(join(dir, 'a.png'), 'picture')
    const app = createApp({ dbPath: ':memory:', staticDir: dir, allowNewSpaces: true, maxSpaceBytes: 1 })
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
    const get = (path: string, accept: string, method = 'GET') => new Promise<{ encoding?: string; length: number; status?: number; body: Buffer }>((done, fail) => {
      request({ port: (app.address() as AddressInfo).port, host: '127.0.0.1', path, method, headers: { 'accept-encoding': accept } }, (res) => {
        const parts: Buffer[] = []
        res.on('data', (c) => parts.push(c)).on('end', () => done({ encoding: res.headers['content-encoding'], length: Number(res.headers['content-length']), status: res.statusCode, body: Buffer.concat(parts) }))
      }).on('error', fail).end()
    })
    try {
      const br = await get('/a.js', 'gzip, deflate, br')
      expect(br.encoding).toBe('br')
      expect(br.length).toBe(br.body.length)
      expect(brotliDecompressSync(br.body).toString()).toBe(text)
      const gz = await get('/a.js', 'br;q=0, gzip')
      expect(gz.encoding).toBe('gzip')
      expect(gunzipSync(gz.body).toString()).toBe(text)
      expect(await get('/a.js', '')).toMatchObject({ encoding: undefined, length: text.length })
      expect(await get('/a.js', 'br', 'HEAD')).toMatchObject({ encoding: 'br', length: br.length, body: Buffer.alloc(0) })
      expect(await get('/a.png', 'br')).toMatchObject({ encoding: undefined, body: Buffer.from('picture') })
      expect((await get('/missing.js', 'br')).status).toBe(404)
      await new Promise((r) => setTimeout(r, 20))
      writeFileSync(join(dir, 'a.js'), 'new')
      expect(brotliDecompressSync((await get('/a.js', 'br')).body).toString()).toBe('new')
    } finally {
      await new Promise<void>((r) => { app.close(() => r()); app.closeAllConnections() })
      rmSync(dir, { recursive: true })
    }
  })
})

describe('sync', () => {
  let server: ReturnType<typeof createApp>
  let url: string
  const start = async (o: Partial<Parameters<typeof createApp>[0]> = {}) => {
    server = createApp({ dbPath: ':memory:', allowNewSpaces: true, maxSpaceBytes: 50_000_000, ...o })
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  }
  beforeEach(() => start())
  afterEach(() => new Promise<void>((r) => { server.close(() => r()); server.closeAllConnections() }))

  async function pair() {
    const a = device()
    const b = device()
    await a.repo.put('todos', { ...todo('shared'), id: 't' })
    const code = await a.sync.enable(url)
    await b.sync.join(url, code.toLowerCase().replaceAll('-', ' '), true)
    return { a, b, code }
  }

  it('makes readable codes', () => {
    expect(isCode(newCode())).toBe(true)
    expect(isCode('1234')).toBe(false)
    expect(formatCode('o'.repeat(32))).toMatch(/^0000-/)
  })

  it('copies edits and deletions both ways', async () => {
    const { a, b } = await pair()
    expect(await live(b.db, 'todos')).toMatchObject([{ text: 'shared' }])
    await b.repo.patch('todos', 't', { text: 'edited on phone' })
    await b.sync.syncNow()
    await a.sync.syncNow()
    expect(await live(a.db, 'todos')).toMatchObject([{ text: 'edited on phone' }])
    await a.repo.remove({ table: 'todos', ids: ['t'] })
    await a.sync.syncNow()
    await b.sync.syncNow()
    expect(await live(b.db, 'todos')).toHaveLength(0)
  })

  it('keeps offline edits to different parts of the same day', async () => {
    const { a, b } = await pair()
    await a.repo.setDay('2027-01-02', 'mood', 5)
    await b.repo.setDay('2027-01-02', 'journal', 'hello')
    await a.sync.syncNow(); await b.sync.syncNow(); await a.sync.syncNow()
    expect(await live(a.db, 'days')).toHaveLength(2)
    expect(await live(b.db, 'days')).toHaveLength(2)
  })

  it('settles conflicts on the newest edit, and ties on one copy', async () => {
    const { a, b } = await pair()
    await a.repo.patch('todos', 't', { text: 'older' })
    await new Promise((r) => setTimeout(r, 5))
    await b.repo.patch('todos', 't', { text: 'newer' })
    await b.sync.syncNow(); await a.sync.syncNow(); await b.sync.syncNow()
    expect(await live(a.db, 'todos')).toMatchObject([{ text: 'newer' }])
    expect(await live(b.db, 'todos')).toMatchObject([{ text: 'newer' }])

    for (const [d, text] of [[a, 'tie a'], [b, 'tie b']] as const) {
      await d.db.rows('todos').put({ ...todo(text), id: 't', updatedAt: Date.now() + 60_000 - (Date.now() % 60_000) } as never)
      await d.db.outbox.put({ key: 'todos:t', table: 'todos', id: 't' })
    }
    await a.sync.syncNow(); await b.sync.syncNow(); await a.sync.syncNow()
    expect((await live(a.db, 'todos'))[0]).toEqual((await live(b.db, 'todos'))[0])
  })

  it('combines two planners when asked', async () => {
    const { code } = await pair()
    const c = device()
    await c.repo.put('todos', todo('mine'))
    await c.sync.join(url, code, false)
    expect(await live(c.db, 'todos')).toHaveLength(2)
  })

  it('pages through large photos', async () => {
    const { a, b } = await pair()
    for (let i = 0; i < 6; i++) await a.repo.put('photos', { data: 'data:image/png;base64,' + 'A'.repeat(1_500_000) })
    await a.sync.syncNow()
    await b.sync.syncNow()
    expect(await live(b.db, 'photos')).toHaveLength(6)
  })

  it('never sends readable text, and rejects strangers', async () => {
    const seen: string[] = []
    const db = new PlannerDB(`test-${n++}`)
    const spy = createSync(db, (u, i) => { seen.push(String(u) + String(i?.body ?? '')); return fetch(u, i) })
    await createRepo(db).setDay('2027-01-01', 'journal', 'my secret')
    const code = await spy.enable(url)
    expect(seen.join()).not.toMatch(/secret|journal|2027-01-01/)
    expect(seen.join()).not.toContain(code.replaceAll('-', ''))
    const space = seen[0].match(/spaces\/([\w-]+)/)![1]
    expect((await fetch(`${url}/api/spaces/${space}/changes`, { headers: { authorization: 'Bearer wrong' } })).status).toBe(404)
    await expect(device().sync.join(url, newCode(), true)).rejects.toThrow('No synced planner')
  })

  it('leaves the device alone when joining fails, and queues edits while offline', async () => {
    const { a, b } = await pair()
    const c = device()
    await c.repo.put('todos', todo('mine'))
    await expect(c.sync.join(url, newCode(), true)).rejects.toThrow()
    expect(await live(c.db, 'todos')).toHaveLength(1)

    const offline = createSync(a.db, () => Promise.reject(new Error('offline')))
    await a.repo.patch('todos', 't', { text: 'on a plane' })
    await expect(offline.syncNow()).rejects.toThrow("Can't reach")
    await a.sync.syncNow(); await b.sync.syncNow()
    expect(await live(b.db, 'todos')).toMatchObject([{ text: 'on a plane' }])
  })

  it('puts a lost planner back with the same code, and other devices catch up', async () => {
    const { a, b, code } = await pair()
    await a.repo.put('todos', { ...todo('only on laptop'), id: 'l' })
    await a.sync.syncNow()
    // The server restarts without its disk. Keep the address, since devices remember it.
    const port = Number(new URL(url).port)
    await new Promise<void>((r) => { server.close(() => r()); server.closeAllConnections() })
    server = createApp({ dbPath: ':memory:', allowNewSpaces: true, maxSpaceBytes: 50_000_000 })
    await new Promise<void>((r) => server.listen(port, '127.0.0.1', r))
    await expect(b.sync.syncNow()).rejects.toThrow('No synced planner')

    await b.repo.put('todos', { ...todo('new on phone'), id: 'p' })
    await b.sync.restore()
    const c = device()
    await c.sync.join(url, code, true)
    expect(await live(c.db, 'todos')).toHaveLength(2)

    await a.sync.syncNow(); await b.sync.syncNow(); await c.sync.syncNow()
    for (const d of [a, b, c]) expect((await live(d.db, 'todos')).map((t) => t.id).sort()).toEqual(['l', 'p', 't'])
    expect(await a.db.outbox.count()).toBe(0)
    await a.sync.syncNow()
    expect(await a.db.outbox.count()).toBe(0)
  })

  it('can remove the synced copy and enforce limits', async () => {
    const { a, b } = await pair()
    await a.sync.deleteRemote()
    expect(await live(a.db, 'todos')).toHaveLength(1)
    await expect(b.sync.syncNow()).rejects.toThrow('No synced planner')
    await new Promise<void>((r) => { server.close(() => r()); server.closeAllConnections() })
    await start({ allowNewSpaces: false })
    await expect(device().sync.enable(url)).rejects.toThrow('not accepting')
  })
})
