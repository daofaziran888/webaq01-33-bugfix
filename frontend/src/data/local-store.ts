import { SEED_ROWS } from './seed'
import type { EntryRow } from './types'

// 本地持久化：数据放在 localStorage 里，刷新、关掉再打开都还在。
const STORAGE_KEY = 'enviro-monitor-desk:entries'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function readStorage(): Record<string, EntryRow[]> {
  const fallback = clone(SEED_ROWS)
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback
  }
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
    return fallback
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, EntryRow[]>
    return { ...fallback, ...parsed }
  } catch {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
    return fallback
  }
}

function writeStorage(rows: Record<string, EntryRow[]>): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
  }
}

let cache: Record<string, EntryRow[]> | null = null

// 另一个已经打开的页面（标签页）写入同一份存储时，本页的缓存立刻作废，
// 下次读取直接拿最新快照，列表才能跟着另一个页面同步更新。
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      cache = null
    }
  })
}

export function allRows(): Record<string, EntryRow[]> {
  if (cache === null) {
    cache = readStorage()
  }
  return cache
}

export function listRows(key: string): EntryRow[] {
  return allRows()[key] ?? []
}

export function saveRows(key: string, rows: EntryRow[]): void {
  // 跨页保存：合并前先读最新快照，只覆盖本模块，
  // 避免把另一个页面刚写入的核查、报警等模块盖回旧值。
  const next = { ...readStorage(), [key]: rows }
  cache = next
  writeStorage(next)
}

/**
 * 读-改-写一次完成：基于最新快照执行变更并落盘。
 * 并发提交（双击、另一个页面同时保存）时，判定与写入在同一个同步块里完成，
 * 不会各自拿着过期快照生成两份记录。
 */
export function mutateRows<T>(key: string, mutator: (rows: EntryRow[]) => { rows: EntryRow[]; result: T }): T {
  const latest = readStorage()
  const { rows, result } = mutator(latest[key] ?? [])
  const next = { ...latest, [key]: rows }
  cache = next
  writeStorage(next)
  return result
}

export function resetRows(key: string): EntryRow[] {
  const rows = clone(SEED_ROWS[key] ?? [])
  saveRows(key, rows)
  return rows
}

export function storageKey(): string {
  return STORAGE_KEY
}
