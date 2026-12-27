export interface Rec {
  id: string
  updatedAt: number
  deleted?: 1
}
export interface Setting extends Rec { value: unknown }
/** `source` makes a goal count by itself: 'savings', 'workouts' or 'habit:<id>'. `current` is then only the value it had when last edited. */
export interface Goal extends Rec { title: string; note: string; current: number; target: number; step: number; unit: string; order: number; source?: string }
/** `created` is missing on habits made before it was recorded. `archived` is the day a habit was put away; its ticks stay. A habit is daily unless it has `perWeek`, a number of times on any days, or `days`, its weekdays (0 is Sunday). */
export interface Habit extends Rec { name: string; emoji: string; color: string; order: number; created?: string; archived?: string; perWeek?: number; days?: number[] }
export interface Tick extends Rec { habitId: string; date: string }
export type Repeat = 'day' | 'weekday' | 'week' | 'month'
/**
 * With `every` this is a repeating to-do: `date` is its first day and `until` the day it stopped.
 * Its ticked days are to-dos of their own, with the id `<repeat id>:<date>` so devices merge them.
 */
export interface Todo extends Rec { text: string; date: string; done: boolean; order: number; every?: Repeat; until?: string; repeatId?: string }
export type DayKind = 'mood' | 'journal' | 'water' | 'sleep' | 'steps'
export interface DayEntry extends Rec { date: string; kind: DayKind; value: number | string }
export interface Plan extends Rec { date: string; time: string; title: string; note: string; color: string }
export interface Workout extends Rec { date: string; type: string; minutes: number }
export interface Meal extends Rec { date: string; slot: string; text: string }
export interface Grocery extends Rec { text: string; done: boolean; order: number }
export interface Deposit extends Rec { date: string; amount: number }
export interface Transaction extends Rec { date: string; type: 'in' | 'out'; amount: number; category: string; note: string }
export type ContentStatus = 'Idea' | 'Draft' | 'Scheduled' | 'Posted'
export interface ContentItem extends Rec { title: string; platform: string; status: ContentStatus; date: string; notes: string; order: number }
/** x, y and w are fractions of the board's width, so a layout looks the same on every screen. */
/** A sticker's `text` is the name of a drawing in `lib/stickers.ts`, or an emoji. `style` is how a word is lettered. */
export interface BoardItem extends Rec { kind: 'photo' | 'note' | 'sticker' | 'word'; style?: string; photoId: string; text: string; color: string; x: number; y: number; w: number; rot: number; z: number; ratio: number }
export interface Photo extends Rec { data: string }
export interface Review extends Rec { month: string; field: string; value: string }

export interface Tables {
  settings: Setting
  goals: Goal
  habits: Habit
  ticks: Tick
  todos: Todo
  days: DayEntry
  plans: Plan
  workouts: Workout
  meals: Meal
  groceries: Grocery
  deposits: Deposit
  transactions: Transaction
  content: ContentItem
  board: BoardItem
  photos: Photo
  reviews: Review
}
export type TableName = keyof Tables
export const TABLES: TableName[] = [
  'settings', 'goals', 'habits', 'ticks', 'todos', 'days', 'plans', 'workouts',
  'meals', 'groceries', 'deposits', 'transactions', 'content', 'board', 'photos', 'reviews',
]
