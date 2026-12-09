import { listRows, mutateRows, saveRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'

export const MODULE = 'calibration'
export const ENTITY = '标样核查'
export const NAME = '标样核查'
export const OPERATION_TERM = "完成核查"
export const FIELDS = ["标样编号", "标样浓度", "核查结果", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["标样编号", "标样浓度", "核查结果"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"完成核查": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}

// === 跨模块业务逻辑 ===

/** 获取标样关联的监测设备（消费者：calibration→device） */
export function getDeviceForCalibration(calCode: string): EntryRow[] {
  return listRows('device').filter((r) =>
    String(r['设备编号']).includes(calCode.substring(4, 8))
  )
}

/** 获取标样关联的样品流转（消费者：calibration→transfer） */
export function getTransferForCalibration(calCode: string): EntryRow[] {
  return listRows('transfer').filter((r) =>
    String(r['样品编号']).includes(calCode.substring(4, 8))
  )
}

/** 核查结果异常时触发报警（写入者：calibration→alert）
 *  同一核查只保留一条报警：已存在就把最新核查结果回写到报警台账，
 *  并发或重复提交不会产生第二份报警。 */
export function checkCalibrationAndAlert(calRow: EntryRow): EntryRow | null {
  const result = String(calRow['核查结果'] || '')
  if (!result.includes('异常') && !result.includes('不合格') && !result.includes('偏差')) return null
  const factor = `核查结果：${result}（标样浓度：${calRow['标样浓度']}）`
  const target = String(calRow['负责人'] || '质控主管')
  const alert = mutateRows('alert', (rows) => {
    const existing = rows.find((r) => String(r['附注'] || '').includes(`标样核查#${calRow.id}触发`))
    if (existing) {
      const updated: EntryRow = {
        ...existing,
        超标倍数: factor,
        通知对象: target,
        负责人: String(calRow['负责人'] || existing['负责人'] || '系统'),
      }
      return { rows: rows.map((r) => (Number(r.id) === Number(existing.id) ? updated : r)), result: updated }
    }
    const id = Math.max(0, ...rows.map((r) => Number(r.id) || 0)) + 1
    const created: EntryRow = {
      id,
      status: '草稿',
      pending: true,
      abnormal: true,
      监测项目: `标样核查-${calRow['标样编号']}`,
      超标倍数: factor,
      通知对象: target,
      登记编号: `ALRT-${String(id).padStart(4, '0')}`,
      负责人: String(calRow['负责人'] || '系统'),
      生效版本: `v1.${id}`,
      附注: `由标样核查#${calRow.id}触发`,
    }
    return { rows: [...rows, created], result: created }
  })
  // 把报警编号回写到核查记录上，核查列表与报警台账可以互相查回。
  const calRows = listRows('calibration')
  const index = calRows.findIndex((r) => Number(r.id) === Number(calRow.id))
  if (index >= 0 && !String(calRows[index]['附注'] || '').includes(`报警#${alert.id}`)) {
    const note = String(calRows[index]['附注'] || '')
    const updated = { ...calRows[index], 附注: note ? `${note}；已生成报警#${alert.id}` : `已生成报警#${alert.id}` }
    const next = [...calRows]
    next[index] = updated
    saveRows('calibration', next)
  }
  return alert
}

/** 查回核查触发的报警（消费者：calibration→alert） */
export function getAlertsForCalibration(calRow: EntryRow): EntryRow[] {
  const code = String(calRow['标样编号'] || '')
  return listRows('alert').filter((r) => {
    const note = String(r['附注'] || '')
    if (note.includes(`标样核查#${calRow.id}`)) return true
    return code !== '' && String(r['监测项目'] || '') === `标样核查-${code}`
  })
}

/** 核查确认后更新设备校准状态通知（写入者：calibration→device 反馈） */
export function updateDeviceOnCalibration(caLRow: EntryRow): { deviceCount: number; message: string } {
  const devices = getDeviceForCalibration(String(caLRow['标样编号']))
  return {
    deviceCount: devices.length,
    message: devices.length > 0
      ? `关联设备 ${devices.map((d) => d['设备编号']).join('、')} 已完成备查`
      : '无关联设备',
  }
}

/** 标样核查完成率统计（转换者：calibration→按状态聚合） */
export function calibrationCompletionRate(): { total: number; completed: number; pending: number; rate: number } {
  const recs = listRows('calibration')
  const completed = recs.filter((r) => r.status === '已确认').length
  return {
    total: recs.length,
    completed,
    pending: recs.filter((r) => r.status !== '已确认').length,
    rate: recs.length > 0 ? completed / recs.length : 0,
  }
}