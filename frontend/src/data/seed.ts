import { MODULES } from './modules'
import type { EntryRow } from './types'

// 示例数据：首次打开时播种，之后浏览器里的改动优先，重置才会回到这份。
// 行内容由各模块的编号字段与日期字段紧凑生成，与逐行手写完全等价。

const SEED_STATUSES = ['草稿', '待确认', '已确认']

/** 各模块的编号字段前缀与日期字段；其余字段统一填「<实体>样例N」。 */
const SEED_SPEC: Record<string, { codes: Record<string, string>; dates: string[] }> = {
  station: { codes: { 站点编号: 'STAT', 登记编号: 'STAT' }, dates: [] },
  water: { codes: { 登记编号: 'WATE' }, dates: [] },
  noise: { codes: { 登记编号: 'NOIS' }, dates: ['监测时段'] },
  air: { codes: { 登记编号: 'AIR' }, dates: [] },
  soil: { codes: { 采样编号: 'SOIL', 登记编号: 'SOIL' }, dates: [] },
  patrol: { codes: { 起点编号: 'PATR', 终点编号: 'PATR', 登记编号: 'PATR' }, dates: [] },
  device: { codes: { 设备编号: 'DEVI', 登记编号: 'DEVI' }, dates: ['校准日期'] },
  lab: { codes: { 样本编号: 'LAB', 登记编号: 'LAB' }, dates: [] },
  photo: { codes: { 登记编号: 'PHOT' }, dates: ['拍摄时段'] },
  flow: { codes: { 断面编号: 'FLOW', 登记编号: 'FLOW' }, dates: [] },
  plankton: { codes: { 采样编号: 'PLAN', 登记编号: 'PLAN' }, dates: [] },
  sediment: { codes: { 断面编号: 'SEDI', 登记编号: 'SEDI' }, dates: [] },
  alert: { codes: { 登记编号: 'ALER' }, dates: [] },
  transfer: { codes: { 样品编号: 'SAMPLE', 登记编号: 'TRAN' }, dates: ['送样日期'] },
  calibration: { codes: { 标样编号: 'CALI', 登记编号: 'CALI' }, dates: [] },
  monthly: { codes: { 登记编号: 'MONT' }, dates: [] },
  handover: { codes: { 登记编号: 'HAND' }, dates: [] },
  audit: { codes: { 审核编号: 'AUDI', 登记编号: 'AUDI' }, dates: ['审核日期'] },
}

function buildSeedRows(key: string): EntryRow[] {
  const meta = MODULES.find((item) => item.key === key)
  if (!meta) return []
  const spec = SEED_SPEC[key] ?? { codes: {}, dates: [] }
  return SEED_STATUSES.map((status, index) => {
    const n = index + 1
    const row: EntryRow = { id: n, status, pending: n !== 3, abnormal: n === 2 }
    for (const field of meta.fields) {
      const prefix = spec.codes[field]
      if (prefix) {
        row[field] = `${prefix}-${String(n).padStart(4, '0')}`
      } else if (spec.dates.includes(field)) {
        row[field] = `2026-09-0${n}`
      } else {
        row[field] = `${meta.entity}样例${n}`
      }
    }
    return row
  })
}

export const SEED_ROWS: Record<string, EntryRow[]> = Object.fromEntries(
  MODULES.map((meta) => [meta.key, buildSeedRows(meta.key)]),
)
