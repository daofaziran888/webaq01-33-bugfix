import { MODULE_BY_KEY } from '@/data/modules'
import { allRows, listRows, mutateRows, resetRows } from '@/data/local-store'
import type { ActionResult, EntryRow, ModuleMeta, OverviewResult, PageResult } from '@/data/types'
import { domainFor } from '@/domain'

// 会写进数据的「往回走」动作：命中就把这条记录标成异常态，看板上能一眼看出来。
const NEGATIVE_ACTIONS = ['撤回', '撤销', '作废', '拒绝', '驳回', '停用', '忽略', '下线', '回滚']

// 已撤回是终态：失效的交接不能再写成已接受，被撤回的样品也不能再当作已签收。
const WITHDRAWN_STATUS = '已撤回'

export function moduleMeta(key: string): ModuleMeta {
  const meta = MODULE_BY_KEY.get(key)
  if (!meta) {
    throw new Error(`没有登记名为 ${key} 的业务模块`)
  }
  return meta
}

export function filterRows(rows: EntryRow[], filters: Record<string, string>): EntryRow[] {
  const pairs = Object.entries(filters).filter(([, value]) => value.trim() !== '')
  if (pairs.length === 0) {
    return rows
  }
  return rows.filter((row) =>
    pairs.every(([field, value]) => String(row[field] ?? '').includes(value.trim())),
  )
}

export function listEntries(key: string, filters: Record<string, string> = {}): PageResult {
  const matched = filterRows(listRows(key), filters)
  return { items: matched, total: matched.length, page: 1, size: matched.length }
}

export async function createEntry(key: string, values: Record<string, string>): Promise<ActionResult> {
  const meta = moduleMeta(key)
  const domain = await domainFor(key)
  const missing = domain.validate(values)
  if (missing.length) {
    return { ok: false, message: `缺少必填字段：${missing.join('、')}` }
  }
  const entry = mutateRows(key, (rows) => {
    const id = Math.max(0, ...rows.map((row) => Number(row.id) || 0)) + 1
    const created: EntryRow = {
      id,
      ...Object.fromEntries(meta.fields.map((field) => [field, values[field]?.trim() ?? ''])),
      status: meta.statuses[0],
      pending: true,
      abnormal: false,
    }
    return { rows: [...rows, created], result: created }
  })
  return { ok: true, message: `${meta.entity}已登记`, row: entry }
}

export async function runAction(key: string, id: number, action: string): Promise<ActionResult> {
  const meta = moduleMeta(key)
  const domain = await domainFor(key)
  const target = domain.actionTarget(action)
  if (!target) {
    return { ok: false, message: `${meta.entity}没有登记「${action}」这个动作` }
  }
  const hold = meta.hold
  const lastStatus = meta.statuses[meta.statuses.length - 1]
  return mutateRows(key, (rows): { rows: EntryRow[]; result: ActionResult } => {
    const index = rows.findIndex((row) => Number(row.id) === id)
    if (index < 0) {
      return { rows, result: { ok: false, message: `没有找到编号为 ${id} 的${meta.entity}` } }
    }
    const current = rows[index]
    if (String(current.status) === WITHDRAWN_STATUS) {
      return {
        rows,
        result: { ok: false, message: `${meta.entity}#${id}已撤回，失效的交接不能再执行「${action}」` },
      }
    }
    if (hold && action === hold.action) {
      const link = current[hold.match_field]
      if (!link || listRows(hold.source).some(row => row[hold.match_field] === link && row.status === hold.source_status)) {
        return { rows, result: { ok: false, message: hold.message } }
      }
    }
    const updated: EntryRow = {
      ...current,
      status: target,
      pending: target !== lastStatus && target !== '已确认',
      abnormal: NEGATIVE_ACTIONS.some((verb) => action.startsWith(verb)),
    }
    const next = [...rows]
    next[index] = updated
    return { rows: next, result: { ok: true, message: `${meta.entity}已${action}，当前状态「${target}」`, row: updated } }
  })
}

export function resetModule(key: string): PageResult {
  resetRows(key)
  return listEntries(key)
}

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+@-]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function exportEntries(
  key: string,
  filters: Record<string, string> = {},
): { filename: string; content: string } {
  const meta = moduleMeta(key)
  const header = ['id', ...meta.fields, 'status']
  const lines = [header.map(csvCell).join(',')]
  for (const row of filterRows(listRows(key), filters)) {
    lines.push([row.id, ...meta.fields.map((field) => row[field] ?? ''), row.status].map(csvCell).join(','))
  }
  return { filename: `${meta.key}.csv`, content: `﻿${lines.join('\n')}` }
}

export function downloadEntries(key: string, filters: Record<string, string> = {}): void {
  const { filename, content } = exportEntries(key, filters)
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export function loadOverview(): OverviewResult {
  const rows = allRows()
  const modules = [...MODULE_BY_KEY.values()].map((meta) => {
    const entries = rows[meta.key] ?? []
    return {
      name: meta.name,
      created: entries.length,
      pending: entries.filter((row) => row.pending).length,
      abnormal: entries.filter((row) => row.abnormal).length,
    }
  })
  const cards = [
    { label: '业务模块', value: modules.length },
    { label: '登记总量', value: modules.reduce((sum, item) => sum + item.created, 0) },
    { label: '待处理', value: modules.reduce((sum, item) => sum + item.pending, 0) },
    { label: '异常量', value: modules.reduce((sum, item) => sum + item.abnormal, 0) },
  ]
  return { cards, modules }
}
