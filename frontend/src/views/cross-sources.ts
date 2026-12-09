import { allRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'

// 跨模块关联与详情溯源的取数逻辑：只在展开关联面板或打开详情时按需加载。

export type CrossSection = {
  moduleKey: string
  label: string
  columns: string[]
  rows: EntryRow[]
}

export type DetailSource = {
  label: string
  testid: string
  lines: string[]
}

/** 展开「关联数据」面板时，按当前模块汇总跨模块数据 */
export async function buildCrossSections(moduleKey: string, rows: EntryRow[]): Promise<CrossSection[]> {
  const data = allRows()

  if (moduleKey === 'station') {
    const confirmedStation = rows.find((r) => r.status === '已确认')
    if (!confirmedStation) return []
    const {
      getWaterRecordsForStation,
      getAirRecordsForStation,
      getNoiseRecordsForStation,
      getPatrolPathsForStation,
      getAlertSummaryForStation,
      getDevicesForStation,
    } = await import('@/domain/station')
    const code = String(confirmedStation['站点编号'] || '')
    const sections: CrossSection[] = [
      {
        moduleKey: 'water',
        label: '关联水质记录',
        columns: ['采样点位', '溶解氧值', '浊度读数', 'status'],
        rows: getWaterRecordsForStation(code),
      },
      {
        moduleKey: 'air',
        label: '关联气体分析',
        columns: ['监测点位', '二氧化硫', '氮氧化物', 'status'],
        rows: getAirRecordsForStation(code),
      },
      {
        moduleKey: 'noise',
        label: '关联噪声监测',
        columns: ['监测点位', '分贝读数', '监测时段', 'status'],
        rows: getNoiseRecordsForStation(code),
      },
      {
        moduleKey: 'patrol',
        label: '关联巡查路径',
        columns: ['起点编号', '终点编号', '路径长度', 'status'],
        rows: getPatrolPathsForStation(code),
      },
      {
        moduleKey: 'device',
        label: '关联监测设备',
        columns: ['设备编号', '校准日期', '下次维护', 'status'],
        rows: getDevicesForStation(code),
      },
    ]
    const alertSummary = getAlertSummaryForStation(code)
    if (alertSummary.total > 0) {
      sections.push({
        moduleKey: 'alert',
        label: `超标报警汇总 (共${alertSummary.total}条)`,
        columns: [],
        rows: [],
      })
    }
    return sections
  }

  if (moduleKey === 'patrol') {
    const confirmedPatrol = rows.find((r) => r.status === '已确认')
    if (!confirmedPatrol) return []
    const start = String(confirmedPatrol['起点编号'] || '')
    const end = String(confirmedPatrol['终点编号'] || '')
    return [
      {
        moduleKey: 'water',
        label: '路径覆盖水质记录',
        columns: ['采样点位', '溶解氧值', '浊度读数', 'status'],
        rows: (data['water'] || []).filter((r) => {
          const pt = String(r['采样点位'] || '')
          return pt.includes(start) || pt.includes(end)
        }),
      },
    ]
  }

  if (moduleKey === 'flow') {
    const confirmedFlow = rows.find((r) => r.status === '已确认')
    if (!confirmedFlow) return []
    const { sectionMonitoringSnapshot } = await import('@/domain/flow')
    const section = String(confirmedFlow['断面编号'] || '')
    sectionMonitoringSnapshot(section)
    return [
      {
        moduleKey: 'summary',
        label: `断面 ${section} 综合监测`,
        columns: [],
        rows: [],
      },
    ]
  }

  if (moduleKey === 'transfer') {
    // 优先已确认的送样单；都被撤回时也取最近一条，撤回的样品照样能追溯核查与报警
    const picked = rows.find((r) => r.status === '已确认') ?? rows[rows.length - 1]
    if (!picked) return []
    const { buildSampleTrace, getCalibrationsForTransferSample, getAlertsForTransferSample } = await import('@/domain/transfer')
    const sampleCode = String(picked['样品编号'] || '')
    const trace = buildSampleTrace(sampleCode)
    return [
      {
        moduleKey: 'trace',
        label: `样品 ${sampleCode} 追溯链路 (${trace.totalTransferSteps}步流转)`,
        columns: [],
        rows: [],
      },
      {
        moduleKey: 'calibration',
        label: '关联标样核查',
        columns: ['标样编号', '标样浓度', '核查结果', 'status'],
        rows: getCalibrationsForTransferSample(sampleCode),
      },
      {
        moduleKey: 'alert',
        label: '关联超标报警',
        columns: ['监测项目', '超标倍数', '通知对象', 'status'],
        rows: getAlertsForTransferSample(sampleCode),
      },
    ]
  }

  if (moduleKey === 'calibration') {
    const { getAlertsForCalibration } = await import('@/domain/calibration')
    // 汇总当前列表里所有核查触发的报警，核查列表与报警待办同步更新
    const seen = new Set<number>()
    const linked: EntryRow[] = []
    for (const cal of rows) {
      for (const alertRow of getAlertsForCalibration(cal)) {
        const id = Number(alertRow.id)
        if (!seen.has(id)) {
          seen.add(id)
          linked.push(alertRow)
        }
      }
    }
    return [
      {
        moduleKey: 'alert',
        label: '核查触发的超标报警',
        columns: ['监测项目', '超标倍数', '通知对象', 'status'],
        rows: linked,
      },
    ]
  }

  if (moduleKey === 'alert') {
    const { getCalibrationForAlert, getSourceTransferForAlert } = await import('@/domain/alert')
    // 报警溯源：逐条查回实际已完成的核查与原来源送样单
    const traced = rows.map((alertRow) => {
      const cal = getCalibrationForAlert(alertRow)
      const source = getSourceTransferForAlert(alertRow)
      return {
        id: alertRow.id,
        报警: `#${alertRow.id} ${alertRow['监测项目'] ?? ''}`,
        来源核查: cal ? `${cal['标样编号']}（${cal.status}）` : '—',
        核查结果: cal ? String(cal['核查结果'] ?? '—') : '—',
        来源样品: source ? `${source['样品编号']}（${source.status}）` : '—',
      } as unknown as EntryRow
    })
    return [
      {
        moduleKey: 'trace',
        label: '报警来源追溯',
        columns: ['报警', '来源核查', '核查结果', '来源样品'],
        rows: traced,
      },
    ]
  }

  if (moduleKey === 'handover') {
    const handover = rows[rows.length - 1]
    if (!handover) return []
    const { handoverSummaryForPerson } = await import('@/domain/handover')
    const person = String(handover['交班人员'] || '')
    const summary = handoverSummaryForPerson(person)
    return [
      {
        moduleKey: 'summary',
        label: `交班汇总：待处理 ${summary.totalPendingItems} 项`,
        columns: [],
        rows: [],
      },
    ]
  }

  return []
}

/** 打开记录详情时，查回跨模块来源（报警→核查与样品，核查→报警，样品→核查与报警） */
export async function buildDetailSources(moduleKey: string, row: EntryRow): Promise<DetailSource[]> {
  const sources: DetailSource[] = []

  if (moduleKey === 'alert') {
    // 报警详情：查回实际已完成的核查与原来源送样单
    const { getCalibrationForAlert, getSourceTransferForAlert } = await import('@/domain/alert')
    const cal = getCalibrationForAlert(row)
    if (cal) {
      sources.push({
        label: '来源标样核查',
        testid: 'detail-source-calibration',
        lines: [
          `标样编号：${cal['标样编号'] ?? '—'}`,
          `核查结果：${cal['核查结果'] ?? '—'}`,
          `当前状态：${cal.status}`,
        ],
      })
    }
    const source = getSourceTransferForAlert(row)
    if (source) {
      sources.push({
        label: '来源样品流转',
        testid: 'detail-source-transfer',
        lines: [
          `样品编号：${source['样品编号'] ?? '—'}`,
          `接收单位：${source['接收单位'] ?? '—'}`,
          `当前状态：${source.status}`,
        ],
      })
    }
  } else if (moduleKey === 'calibration') {
    // 核查详情：进入实际触发的报警
    const { getAlertsForCalibration } = await import('@/domain/calibration')
    const alerts = getAlertsForCalibration(row)
    if (alerts.length > 0) {
      sources.push({
        label: '触发的超标报警',
        testid: 'detail-source-alert',
        lines: alerts.map(
          (alertRow) => `报警#${alertRow.id}：${alertRow['监测项目'] ?? '—'}（${alertRow.status}）`,
        ),
      })
    }
  } else if (moduleKey === 'transfer') {
    // 送样单详情：被撤回的样品也能查到关联核查与报警
    const { getCalibrationsForTransferSample, getAlertsForTransferSample } = await import('@/domain/transfer')
    const sampleCode = String(row['样品编号'] || '')
    const calibrations = getCalibrationsForTransferSample(sampleCode)
    if (calibrations.length > 0) {
      sources.push({
        label: '关联标样核查',
        testid: 'detail-source-calibration',
        lines: calibrations.map(
          (cal) => `核查#${cal.id}：${cal['标样编号'] ?? '—'}，结果 ${cal['核查结果'] ?? '—'}（${cal.status}）`,
        ),
      })
    }
    const alerts = getAlertsForTransferSample(sampleCode)
    if (alerts.length > 0) {
      sources.push({
        label: '关联超标报警',
        testid: 'detail-source-alert',
        lines: alerts.map(
          (alertRow) => `报警#${alertRow.id}：${alertRow['监测项目'] ?? '—'}（${alertRow.status}）`,
        ),
      })
    }
  }

  return sources
}
