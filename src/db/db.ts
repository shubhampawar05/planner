import Dexie, { type Table } from 'dexie'
import { TABLES, type Rec, type TableName } from './types'

export interface OutboxEntry { key: string; table: TableName; id: string }
export interface LocalEntry { key: string; value: unknown }

export class PlannerDB extends Dexie {
  outbox!: Table<OutboxEntry, string>
  /** Per-device state that must never sync, such as the pairing code. */
  local!: Table<LocalEntry, string>

  constructor(name = 'planner') {
    super(name)
    this.version(1).stores({
      ...Object.fromEntries(TABLES.map((t) => [t, 'id'])),
      outbox: 'key',
      local: 'key',
    })
  }

  rows(table: TableName): Table<Rec, string> {
    return this.table(table)
  }
}

export const db = new PlannerDB()
