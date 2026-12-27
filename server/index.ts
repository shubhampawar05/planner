import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createApp } from './app.ts'

const env = process.env
const port = Number(env.PORT ?? 8787)
const dbPath = resolve(env.DATABASE_PATH ?? 'data/planner.db')
mkdirSync(dirname(dbPath), { recursive: true })

const server = createApp({
  dbPath,
  staticDir: resolve(env.STATIC_DIR ?? 'dist'),
  allowNewSpaces: env.ALLOW_NEW_SPACES !== 'false',
  maxSpaceBytes: Number(env.MAX_SPACE_MB ?? 250) * 1_000_000,
})
server.listen(port, env.HOST ?? '0.0.0.0', () => console.log(`Planner running on http://localhost:${port}`))

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
    server.closeAllConnections()
  })
}
