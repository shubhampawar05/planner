import { createHash, timingSafeEqual } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

export interface Options {
  dbPath: string
  staticDir?: string
  allowNewSpaces: boolean
  maxSpaceBytes: number
}

const MAX_BODY = 12_000_000
const PAGE_BYTES = 4_000_000
const TOKEN = /^[\w-]{43}$/

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
}

/** Text shrinks to about a third. Pictures and fonts are compressed already. */
const COMPRESSED = new Set(['.html', '.js', '.css', '.svg', '.json', '.webmanifest'])
const PACK = {
  br: (b: Buffer) => promisify(brotliCompress)(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }),
  gzip: (b: Buffer) => promisify(gzip)(b),
}

const CSP = [
  "default-src 'self'", "img-src 'self' data: blob:", "style-src 'self' 'unsafe-inline'", "connect-src 'self' https:",
  "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ')

const sha = (s: string) => createHash('sha256').update(s).digest()

async function readJson(req: IncomingMessage): Promise<unknown> {
  const parts: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > MAX_BODY) throw new HttpError(413, 'This upload is too large.')
    parts.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'))
  } catch {
    throw new HttpError(400, 'The request was not valid JSON.')
  }
}

interface Change { key: string; updatedAt: number; body: string }
const isChange = (c: unknown): c is Change => {
  const x = c as Change
  return !!x && typeof x.key === 'string' && TOKEN.test(x.key) && Number.isSafeInteger(x.updatedAt) && x.updatedAt > 0 && typeof x.body === 'string' && x.body.length > 0
}

export function createApp(opts: Options): Server {
  const db = new DatabaseSync(opts.dbPath)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS spaces (
      id TEXT PRIMARY KEY, token BLOB NOT NULL, seq INTEGER NOT NULL DEFAULT 0, bytes INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS records (
      space TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
      key TEXT NOT NULL, updated INTEGER NOT NULL, seq INTEGER NOT NULL, body TEXT NOT NULL,
      PRIMARY KEY (space, key)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS records_seq ON records (space, seq);
  `)
  const q = {
    space: db.prepare('SELECT token, seq, bytes, created FROM spaces WHERE id = ?'),
    addSpace: db.prepare('INSERT INTO spaces (id, token, created) VALUES (?, ?, ?)'),
    dropSpace: db.prepare('DELETE FROM spaces WHERE id = ?'),
    setSpace: db.prepare('UPDATE spaces SET seq = ?, bytes = ? WHERE id = ?'),
    record: db.prepare('SELECT updated, length(body) AS size FROM records WHERE space = ? AND key = ?'),
    since: db.prepare('SELECT key, updated, seq, body FROM records WHERE space = ? AND seq > ? ORDER BY seq'),
    save: db.prepare(`INSERT INTO records (space, key, updated, seq, body) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (space, key) DO UPDATE SET updated = excluded.updated, seq = excluded.seq, body = excluded.body`),
  }

  function authorise(req: IncomingMessage, id: string) {
    const token = req.headers.authorization?.replace(/^Bearer /, '') ?? ''
    const space = q.space.get(id) as { token: Uint8Array; seq: number; bytes: number; created: number } | undefined
    // The same answer for "missing" and "wrong token" gives nothing away.
    if (!space || !timingSafeEqual(sha(token), space.token)) throw new HttpError(404, 'Not found.')
    return space
  }

  async function api(req: IncomingMessage, url: URL): Promise<unknown> {
    if (url.pathname === '/api/health') return { ok: true }
    const m = url.pathname.match(/^\/api\/spaces\/([\w-]{43})(\/changes)?$/)
    if (!m) throw new HttpError(404, 'Not found.')
    const [, id, changes] = m

    if (!changes && req.method === 'PUT') {
      const token = req.headers.authorization?.replace(/^Bearer /, '') ?? ''
      if (!TOKEN.test(token)) throw new HttpError(400, 'Missing access token.')
      if (q.space.get(id)) return authorise(req, id) && { ok: true }
      if (!opts.allowNewSpaces) throw new HttpError(403, 'This server is not accepting new planners.')
      q.addSpace.run(id, sha(token), Date.now())
      return { ok: true }
    }
    if (!changes && req.method === 'DELETE') {
      authorise(req, id)
      q.dropSpace.run(id)
      return { ok: true }
    }
    if (changes && req.method === 'GET') {
      const { created } = authorise(req, id)
      const since = Number(url.searchParams.get('since') ?? 0)
      if (!Number.isSafeInteger(since) || since < 0) throw new HttpError(400, 'Bad cursor.')
      const out: Change[] = []
      let cursor = since
      let bytes = 0
      let more = false
      for (const r of q.since.iterate(id, since) as Iterable<{ key: string; updated: number; seq: number; body: string }>) {
        if (bytes > PAGE_BYTES) { more = true; break }
        out.push({ key: r.key, updatedAt: r.updated, body: r.body })
        bytes += r.body.length
        cursor = r.seq
      }
      return { changes: out, cursor, more, created }
    }
    if (changes && req.method === 'POST') {
      authorise(req, id)
      const body = (await readJson(req)) as { changes?: unknown }
      if (!Array.isArray(body?.changes) || !body.changes.every(isChange)) throw new HttpError(400, 'Bad changes.')
      // Read again: the space may have moved on while the upload arrived.
      const space = authorise(req, id)
      let { seq, bytes } = space
      db.exec('BEGIN IMMEDIATE')
      try {
        for (const c of body.changes) {
          const old = q.record.get(id, c.key) as { updated: number; size: number } | undefined
          if (old && old.updated >= c.updatedAt) continue
          bytes += c.body.length - (old?.size ?? 0)
          q.save.run(id, c.key, c.updatedAt, ++seq, c.body)
        }
        if (bytes > opts.maxSpaceBytes && bytes > space.bytes) throw new HttpError(413, 'The synced planner is full. Remove some photos from the vision board.')
        q.setSpace.run(seq, bytes, id)
        db.exec('COMMIT')
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
      return { from: space.seq, to: seq }
    }
    throw new HttpError(405, 'Method not allowed.')
  }

  // Each file is compressed once and kept, until it changes on disk.
  const packed = new Map<string, { version: number; body: Promise<Buffer> }>()
  function pack(path: string, version: number, encoding: keyof typeof PACK): Promise<Buffer> {
    const key = `${encoding}:${path}`
    const hit = packed.get(key)
    if (hit?.version === version) return hit.body
    const body = readFile(path).then(PACK[encoding])
    packed.set(key, { version, body })
    body.catch(() => packed.delete(key))
    return body
  }

  async function serveStatic(req: IncomingMessage, res: ServerResponse, url: URL) {
    if (!opts.staticDir || (req.method !== 'GET' && req.method !== 'HEAD')) throw new HttpError(404, 'Not found.')
    let path: string
    try {
      path = normalize(join(opts.staticDir, decodeURIComponent(url.pathname)))
    } catch {
      throw new HttpError(400, 'Bad address.')
    }
    if (path.endsWith(sep)) path = join(path, 'index.html')
    const file = path.startsWith(normalize(opts.staticDir) + sep) ? await stat(path).catch(() => null) : null
    if (!file?.isFile()) throw new HttpError(404, 'Not found.')
    const text = COMPRESSED.has(extname(path))
    const accepted = String(req.headers['accept-encoding'] ?? '').split(',').map((x) => x.trim()).filter((x) => !/;\s*q=0(\.0*)?$/.test(x)).map((x) => x.split(';')[0].trim())
    const encoding = text ? (['br', 'gzip'] as const).find((e) => accepted.includes(e)) : undefined
    const body = encoding && (await pack(path, file.mtimeMs, encoding))
    res.writeHead(200, {
      ...(text ? { vary: 'accept-encoding' } : {}),
      ...(encoding ? { 'content-encoding': encoding } : {}),
      'content-length': body ? body.length : file.size,
      'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
      'cache-control': url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      'content-security-policy': CSP,
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    })
    if (req.method === 'HEAD') return void res.end()
    if (body) return void res.end(body)
    createReadStream(path).on('error', () => res.destroy()).pipe(res)
  }

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (!url.pathname.startsWith('/api/')) return await serveStatic(req, res, url)
      // Access is by bearer token, never cookies, so any origin may ask.
      res.setHeader('access-control-allow-origin', '*')
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'access-control-allow-methods': 'GET,PUT,POST,DELETE', 'access-control-allow-headers': 'authorization,content-type', 'access-control-max-age': '86400' })
        return void res.end()
      }
      const body = JSON.stringify(await api(req, url))
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(body)
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500
      if (status === 500) console.error(e)
      if (res.headersSent) return void res.destroy()
      res.writeHead(status, { 'content-type': 'application/json', ...(status === 413 ? { connection: 'close' } : {}) })
      res.end(JSON.stringify({ error: e instanceof HttpError ? e.message : 'Something went wrong on the server.' }))
    }
  })
  server.on('close', () => db.close())
  return server
}
