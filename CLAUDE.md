# 2027 Life Planner

Built from `Planner.pdf`, the source of truth. Requirement ids (A1, B2…) are in `REQUIREMENTS.md`; design decisions in `ARCHITECTURE.md`.

## Commands

`npm run dev` · `npm run dev:sync` · `npm run lint` · `npm run typecheck` · `npm test` · `npm run build && npm run test:e2e` (tests run against `dist`, so build first)

## Map

- `src/config.ts`: year, moods, colours, option lists
- `src/db/`: tables, `repo.ts` (all writes), backup
- `src/sync/`, `server/`: encrypted sync client and server
- `src/scene/`: `lands.tsx` (5 scenes), `grade.ts` (time-of-day colour), `Scene.tsx` (layers, climber)
- `src/components/`: shared UI; `Blocks.tsx` is the movable card grid; `data.tsx` has live data, clock and routes
- `src/pages/`: one file per page

## Rules

- Write only through `repo`. It stamps, stores and queues for sync in one transaction.
- When a new value depends on the old one, pass `repo.patch` a function, or use `bumpDay`. Fast taps are otherwise lost.
- Per-day data uses fixed ids (`date:kind`) so devices merge. Keep it that way.
- New table: add it to `db/types.ts`, bump the Dexie version, add it to `REQUIRED` in `backup.ts` and to `LOADED` in `data.tsx`.
- Every delete uses `removeWithUndo`. Every save is wrapped in `save()` so failures are shown.
- Dates are local `YYYY-MM-DD` strings; use `lib/dates.ts`, never `toISOString`. Money is integer hundredths.
- Repeating to-dos: read a day's list with `todosOn`, never `todos` alone. The day's habit count comes from `dayScore`.
- No sample data. Empty pages show an `Empty` message.
- Never derive "today" from `new Date()` in a component; use `useNow()`, so midnight works.
- Scene colours are written for daylight; `makeGrade` does the rest. Climb paths stay within x 500–1100 so phones show them.
- Write `backdrop-filter` without the `-webkit-` twin: the CSS minifier drops the standard one when both are present.
- The server runs as plain TypeScript in Node: erasable syntax only, `.ts` in server imports, no dependencies.
- Update `PROGRESS.md` and `COVERAGE.md` when behaviour changes.
