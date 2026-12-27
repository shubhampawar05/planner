# Architecture

## Shape

```
Browser (works alone, offline)                     Optional
┌──────────────────────────────────────┐           ┌─────────────────────────┐
│ React pages → repo.ts → IndexedDB    │  HTTPS    │ Node server             │
│                    └→ outbox → sync ─┼──────────→│ encrypted rows (SQLite) │
└──────────────────────────────────────┘ encrypted │ + serves the built app  │
                                                   └─────────────────────────┘
```

IndexedDB is always the source the UI reads. The server only relays encrypted records between a person's devices.

## Decisions

| Decision | Why |
|---|---|
| React + TypeScript + Vite | Highly interactive, no need for server rendering |
| IndexedDB through Dexie | Holds photos, live queries, transactions, updates across tabs |
| All tables except photos held in memory by `DataProvider` | One person's year is small; removes per-widget loading flicker |
| Plain CSS with custom properties | Two user colours drive the entire theme at run time |
| Hash router, about 20 lines | 10 flat pages; works on any static host with no rewrites |
| Scenes as SVG components, one colour grade per time of day | 5 landscapes × 4 times without 20 separate drawings |
| Sounds generated with Web Audio | No audio files or licences |
| Server on built-in `node:http` and `node:sqlite` | No server dependencies |
| Pairing code instead of accounts | No email or password to store |
| End-to-end encryption | A journal should not be readable by whoever hosts the server |

## Data model

Every record has `id`, `updatedAt` and, once deleted, `deleted: 1` (kept so the deletion can sync). Amounts are integer hundredths. Dates are local `YYYY-MM-DD` strings.

| Table | Id | Fields |
|---|---|---|
| settings | key | value (profile, theme, scene, goals for health, jar, block layouts) |
| goals | random | title, note, current, target, step, unit, order, source |
| habits | random | name, emoji, color, order, created, archived, perWeek or days |
| ticks | `habitId:date` | habitId, date |
| todos | random, or `repeatId:date` | text, date, done, order; every, until (repeating); repeatId (a ticked day of one) |
| days | `date:kind` | date, kind (mood, journal, water, sleep, steps), value |
| plans | random | date, time, title, note, color |
| workouts | random | date, type, minutes |
| meals | `date:slot` | date, slot, text |
| groceries | random | text, done, order |
| deposits | random | date, amount |
| transactions | random | date, type, amount, category, note |
| content | random | title, platform, status, date, notes |
| board | random | kind (photo, note, sticker, word), photoId, text, color, style, x, y, w, ratio, rot, z |
| photos | random | data (resized image data URL) |
| reviews | `month:field` | month, field, value |

Relations: tick → habit, board → photo. Archiving a habit keeps its ticks; deleting an archived one deletes them; deleting a photo item deletes the photo. Local-only tables: `outbox`, `local`.

Fixed ids (`date:kind`) mean two devices filling in the same day merge rather than duplicate.

A repeating to-do is one record in `todos` with `every` set. Its days are worked out when shown (`src/lib/todos.ts`) and stored only once ticked. It lives in the same table so that no database upgrade is needed and a device on an older version still syncs.

A goal with a `source` (savings, workouts or a habit) has its progress worked out by `DataProvider`, never stored.

## Vision board downloads

`src/lib/board.ts` draws the board on a canvas from its records, not from the page, at up to 300 dpi. It uses the on-screen board's width as its unit, so text wraps in the same places. `src/lib/pdf.ts` wraps that JPEG in a one-page PDF, with no library. Because text is drawn, every language and emoji works without embedding fonts. The look is therefore written twice: a change to `.pin` in `pages.css` needs the same change in `board.ts`. Stickers and words avoid this: `src/lib/stickers.ts` describes each as a list of shapes, which the page draws as SVG and downloads draw on the canvas.

`src/lib/collage.ts` cuts the board into pieces that suit the photos' shapes, tries many cuts, and keeps the one that covers most while hiding least. Stickers and words are placed afterwards.

The `boardOnly` setting hides the menu and other pages for someone who chose only a vision board. Finishing setup (`#/setup`) turns it off.

## Reminders

`Nudges.tsx` checks once a minute while the planner is open and shows a message, plus a system notification when the browser allows it. What was shown is recorded in the `local` table, so several tabs show it once. Nothing is sent to a server, so a closed planner can't remind you.

## Write path

All writes go through `src/db/repo.ts`. In one transaction it stamps `updatedAt = max(now, previous + 1)`, stores the record and adds it to the outbox. Nothing else writes to the database.

## Sync protocol

The pairing code is 160 random bits. HKDF derives from it a space id, an access token, an encryption key and a key for naming records. The code itself never leaves the device.

| Call | Purpose |
|---|---|
| `PUT /api/spaces/:id` | Create the space |
| `GET /api/spaces/:id/changes?since=` | Records after a cursor, paged |
| `POST /api/spaces/:id/changes` | Upload; a record is stored only if newer |
| `DELETE /api/spaces/:id` | Remove the synced copy |

Each round pulls, then pushes. On an equal timestamp the server's copy wins, so devices converge. The server sees record sizes and times, not content or table names.

If the server loses its copy, devices get a 404 and Settings offers **Put my planner back**, which creates the space again under the same code. It is never automatic, because a copy deleted on purpose looks the same. Downloads carry the space's creation time; when that changes, a device starts from the beginning and queues everything it holds, so nothing is missed.

## Updates

A new version is downloaded in the background and offered in a message; the page reloads only when **Update** is pressed, in that tab only (`src/update.ts`). Otherwise it starts once every tab is closed.

## Points

10 per habit tick, 10 per workout, 5 per finished to-do, 5 per mood, 5 per journal entry, 5 for 8 glasses. Level = `floor(sqrt(points / 150)) + 1`. Always computed, never stored.

## Security

Access tokens are stored hashed and compared in constant time. Request and storage sizes are capped. New spaces can be closed with `ALLOW_NEW_SPACES=false`. The server sends a strict Content-Security-Policy, and compresses text files with Brotli or gzip. User text is only rendered through React, and backups are validated before import.
