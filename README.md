# 2027 Life Planner

A planner for habits, goals, plans, health, money and moods. It saves on your device, works offline, and can sync between your phone and laptop.

## Run it

Needs Node 24 or newer.

```bash
npm install
npm run build
npm start
```

Open http://localhost:8787. The first visit asks you five questions and builds your planner from the answers. To make only a vision board, type your name and choose **Just make a vision board**.

## Develop

| Command | What it does |
|---|---|
| `npm run dev` | App with live reload on http://localhost:5173 |
| `npm run dev:sync` | Sync server on port 8787; run it beside `npm run dev` when working on sync |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm test` | Unit and sync tests |
| `npm run build && npm run test:e2e` | Browser tests against the built app; needs Google Chrome |
| `npm run check` | All of the above |

## Where your data lives

In your browser (IndexedDB). There is no database to set up. Clearing the site's data deletes the planner, so download a backup from **Settings → Backup** or turn on sync.

## Sync

**Settings → Sync → Turn on sync** gives you a pairing code. On the other device choose **I already have a planner** and enter it.

- Records are encrypted on your device before they are sent. The server cannot read them.
- Anyone with the code can open the planner. If you lose the code and every device, the data can't be recovered.
- If the same item is edited on two devices, the newest edit wins.
- Both devices must reach the server at an **https** address. Browsers block encryption on plain http, except on `localhost`.

## Deploy

For a step-by-step guide to free hosting, see [HOSTING.md](HOSTING.md).

**With sync:** host the Node server, which also serves the app. It needs a disk that survives restarts, and https in front of it (most hosts add this for you).

```bash
docker build -t planner .
```

```bash
docker run -p 8787:8787 -v planner-data:/data planner
```

Without Docker: `npm ci && npm run build && npm start`.

**Without sync:** upload `dist/` to any static host.

The server creates its SQLite file on first start. To back it up, copy the file while the server is stopped. After pairing your devices, set `ALLOW_NEW_SPACES=false` so strangers can't store planners on your server.

### Environment variables

All optional.

| Name | Default | Meaning |
|---|---|---|
| `PORT` | 8787 | Port to listen on |
| `HOST` | 0.0.0.0 | Address to listen on |
| `DATABASE_PATH` | data/planner.db | SQLite file |
| `STATIC_DIR` | dist | Built app to serve |
| `ALLOW_NEW_SPACES` | true | Whether new planners may start syncing |
| `MAX_SPACE_MB` | 250 | Storage limit per planner |

## Documents

[Requirements](REQUIREMENTS.md) · [Architecture](ARCHITECTURE.md) · [Plan](IMPLEMENTATION_PLAN.md) · [Progress](PROGRESS.md) · [Coverage and limitations](COVERAGE.md)
