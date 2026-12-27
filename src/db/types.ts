export interface Rec {
  id: string
  updatedAt: number
  deleted?: 1
}
export interface Setting extends Rec { value: unknown }
export interface Goal extends Rec { title: string; note: string; current: number; target: number; step: number; unit: string; order: number }
/** `created` is missing on habits made before it was recorded. `archived` is the day a habit was put away; its ticks stay. */
export interface Habit extends Rec { name: string; emoji: string; color: string; order: number; created?: string; archived?: string }
export interface Tick extends Rec { habitId: string; date: string }
export interface Todo extends Rec { text: string; date: string; done: boolean; order: number }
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
export interface BoardItem extends Rec { kind: 'photo' | 'note'; photoId: string; text: string; color: string; x: number; y: number; w: number; rot: number; z: number; ratio: number }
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
