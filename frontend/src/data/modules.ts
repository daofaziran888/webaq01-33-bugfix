import type { ModuleMeta } from './types'

// 工作台从此处读取各模块的字段、状态和可执行操作。
// 状态流转与动作目标对所有模块一致，按模块紧凑登记后统一展开。

type ModuleSpec = {
  key: string
  name: string
  entity: string
  desc: string
  fields: string[]
  /** 主行动作（登记/提交类），目标状态固定为「已确认」 */
  operation: string
  metrics: [string, string, string]
}

const BASE_STATUSES = ['草稿', '待确认', '已确认', '已撤回']
const CONFIRM_ACTION = '提交确认'
const WITHDRAW_ACTION = '撤回记录'

const MODULE_SPECS: ModuleSpec[] = [
  {
    key: 'station',
    name: '监测站点',
    entity: '监测站点',
    desc: '监测员核对站点编号与所属流域后登记站点。',
    fields: ['站点编号', '所属流域', '监测类型', '登记编号', '负责人', '生效版本', '附注'],
    operation: '登记站点',
    metrics: ['站点总数', '待确认站点', '已确认站点'],
  },
  {
    key: 'water',
    name: '水质记录',
    entity: '水质记录',
    desc: '监测员记录采样点位与溶解氧值。',
    fields: ['采样点位', '溶解氧值', '浊度读数', '登记编号', '负责人', '生效版本', '附注'],
    operation: '记录水质',
    metrics: ['水质记录数', '待确认水质', '已确认水质'],
  },
  {
    key: 'noise',
    name: '噪声监测',
    entity: '噪声监测',
    desc: '监测员在指定点位记录分贝读数与监测时段。',
    fields: ['监测点位', '分贝读数', '监测时段', '登记编号', '负责人', '生效版本', '附注'],
    operation: '记录噪声',
    metrics: ['噪声记录数', '待确认噪声', '已确认噪声'],
  },
  {
    key: 'air',
    name: '气体分析',
    entity: '气体分析',
    desc: '分析员核对点位后填入二氧化硫与氮氧化物读数。',
    fields: ['监测点位', '二氧化硫', '氮氧化物', '登记编号', '负责人', '生效版本', '附注'],
    operation: '提交分析',
    metrics: ['气体分析数', '待确认分析', '已确认分析'],
  },
  {
    key: 'soil',
    name: '土壤检测',
    entity: '土壤检测',
    desc: '检测员记录采样编号与有机质含量。',
    fields: ['采样编号', '有机质', '重金属', '登记编号', '负责人', '生效版本', '附注'],
    operation: '登记检测',
    metrics: ['土壤检测数', '待确认土壤', '已确认土壤'],
  },
  {
    key: 'patrol',
    name: '巡查路径',
    entity: '巡查路径',
    desc: '巡查员核对起点与终点后登记巡查路径。',
    fields: ['起点编号', '终点编号', '路径长度', '登记编号', '负责人', '生效版本', '附注'],
    operation: '登记路径',
    metrics: ['路径总数', '待确认路径', '已确认路径'],
  },
  {
    key: 'device',
    name: '监测设备',
    entity: '监测设备',
    desc: '设备管理员登记设备编号与校准日期。',
    fields: ['设备编号', '校准日期', '下次维护', '登记编号', '负责人', '生效版本', '附注'],
    operation: '登记设备',
    metrics: ['设备总数', '待确认设备', '已确认设备'],
  },
  {
    key: 'lab',
    name: '分析报告',
    entity: '分析报告',
    desc: '分析师填写样本编号与检测指标后生成报告。',
    fields: ['样本编号', '检测指标', '分析方法', '登记编号', '负责人', '生效版本', '附注'],
    operation: '生成报告',
    metrics: ['报告总数', '待确认报告', '已确认报告'],
  },
  {
    key: 'photo',
    name: '现场照片',
    entity: '现场照片',
    desc: '巡测员记录拍摄对象与拍摄时段并上传照片。',
    fields: ['拍摄对象', '拍摄时段', '照片序号', '登记编号', '负责人', '生效版本', '附注'],
    operation: '记录照片',
    metrics: ['照片记录数', '待确认照片', '已确认照片'],
  },
  {
    key: 'flow',
    name: '流量测定',
    entity: '流量测定',
    desc: '测定员记录断面编号与流速读数。',
    fields: ['断面编号', '流速读数', '过流面积', '登记编号', '负责人', '生效版本', '附注'],
    operation: '测定流量',
    metrics: ['流量测定数', '待确认流量', '已确认流量'],
  },
  {
    key: 'plankton',
    name: '浮游生物',
    entity: '浮游生物',
    desc: '生态员记录优势种群与密度计数。',
    fields: ['采样编号', '优势种群', '密度计数', '登记编号', '负责人', '生效版本', '附注'],
    operation: '登记观察',
    metrics: ['观测记录数', '待确认观测', '已确认观测'],
  },
  {
    key: 'sediment',
    name: '底泥记录',
    entity: '底泥记录',
    desc: '采样员记录断面编号与泥层厚度。',
    fields: ['断面编号', '泥层厚度', '有机质值', '登记编号', '负责人', '生效版本', '附注'],
    operation: '记录底泥',
    metrics: ['底泥记录数', '待确认底泥', '已确认底泥'],
  },
  {
    key: 'alert',
    name: '超标报警',
    entity: '超标报警',
    desc: '监控员发现超标后填写监测项目与通知对象。',
    fields: ['监测项目', '超标倍数', '通知对象', '登记编号', '负责人', '生效版本', '附注'],
    operation: '发出报警',
    metrics: ['报警总数', '待处理报警', '已处理报警'],
  },
  {
    key: 'transfer',
    name: '样品流转',
    entity: '样品流转',
    desc: '送样人登记样品编号与接收单位后交接。',
    fields: ['样品编号', '接收单位', '送样日期', '登记编号', '负责人', '生效版本', '附注'],
    operation: '登记流转',
    metrics: ['流转记录数', '待流转', '已流转'],
  },
  {
    key: 'calibration',
    name: '标样核查',
    entity: '标样核查',
    desc: '质控员核对标样编号与核查结果。',
    fields: ['标样编号', '标样浓度', '核查结果', '登记编号', '负责人', '生效版本', '附注'],
    operation: '完成核查',
    metrics: ['核查总数', '待核查', '已核查'],
  },
  {
    key: 'monthly',
    name: '监测月报',
    entity: '监测月报',
    desc: '负责人汇总统计月份与达标率。',
    fields: ['统计月份', '流域名称', '达标率', '登记编号', '负责人', '生效版本', '附注'],
    operation: '提交月报',
    metrics: ['月报总数', '待确认月报', '已确认月报'],
  },
  {
    key: 'handover',
    name: '班次交班',
    entity: '班次交班',
    desc: '交班人员填写待办事项后由接班人员确认。',
    fields: ['交班人员', '接班人员', '待办事项', '登记编号', '负责人', '生效版本', '附注'],
    operation: '确认交班',
    metrics: ['交班总数', '待交班', '已交班'],
  },
  {
    key: 'audit',
    name: '数据审核',
    entity: '数据审核',
    desc: '审核人核对数据并填写审核结论。',
    fields: ['审核编号', '审核结论', '审核日期', '登记编号', '负责人', '生效版本', '附注'],
    operation: '提交审核',
    metrics: ['审核总数', '待审核', '已审核'],
  },
]

function expandSpec(spec: ModuleSpec): ModuleMeta {
  return {
    key: spec.key,
    name: spec.name,
    entity: spec.entity,
    desc: spec.desc,
    fields: spec.fields,
    statuses: [...BASE_STATUSES],
    actions: [spec.operation, CONFIRM_ACTION, WITHDRAW_ACTION],
    hold: null,
    actionTargets: {
      [spec.operation]: '已确认',
      [CONFIRM_ACTION]: '待确认',
      [WITHDRAW_ACTION]: '已撤回',
    },
    metrics: [...spec.metrics],
  }
}

export const MODULES: ModuleMeta[] = MODULE_SPECS.map(expandSpec)

export const MODULE_BY_KEY: Map<string, ModuleMeta> = new Map(
  MODULES.map((item) => [item.key, item]),
)

export function moduleMeta(key: string): ModuleMeta {
  const meta = MODULE_BY_KEY.get(key)
  if (!meta) throw new Error(`没有登记名为 ${key} 的业务模块`)
  return meta
}
