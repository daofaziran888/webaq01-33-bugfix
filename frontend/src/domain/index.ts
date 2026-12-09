import type { EntryRow } from '@/data/types'

// 领域模块按需加载：打开某个模块时才拉取对应的领域代码，
// 首次进入核查页不必把全部 18 个领域脚本一次性传完。
export interface DomainModule {
  MODULE: string
  ENTITY: string
  NAME: string
  OPERATION_TERM: string
  FIELDS: string[]
  REQUIRED_FIELDS: string[]
  STATUS_ORDER: string[]
  ACTION_RULES: Record<string, string>
  validate(values: Record<string, string>): string[]
  actionTarget(action: string): string | undefined
  domainSnapshot(rows: EntryRow[]): {
    module: string
    entity: string
    artifact: string
    count: number
    abnormal: number
    byStatus: Record<string, number>
  }
  [member: string]: unknown
}

const DOMAIN_LOADERS: Record<string, () => Promise<DomainModule>> = {
  station: () => import('./station') as Promise<DomainModule>,
  water: () => import('./water') as Promise<DomainModule>,
  noise: () => import('./noise') as Promise<DomainModule>,
  air: () => import('./air') as Promise<DomainModule>,
  soil: () => import('./soil') as Promise<DomainModule>,
  patrol: () => import('./patrol') as Promise<DomainModule>,
  device: () => import('./device') as Promise<DomainModule>,
  lab: () => import('./lab') as Promise<DomainModule>,
  photo: () => import('./photo') as Promise<DomainModule>,
  flow: () => import('./flow') as Promise<DomainModule>,
  plankton: () => import('./plankton') as Promise<DomainModule>,
  sediment: () => import('./sediment') as Promise<DomainModule>,
  alert: () => import('./alert') as Promise<DomainModule>,
  transfer: () => import('./transfer') as Promise<DomainModule>,
  calibration: () => import('./calibration') as Promise<DomainModule>,
  monthly: () => import('./monthly') as Promise<DomainModule>,
  handover: () => import('./handover') as Promise<DomainModule>,
  audit: () => import('./audit') as Promise<DomainModule>,
}

const loaded = new Map<string, Promise<DomainModule>>()

export async function domainFor(key: string): Promise<DomainModule> {
  const loader = DOMAIN_LOADERS[key]
  if (!loader) {
    throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  }
  let pending = loaded.get(key)
  if (!pending) {
    pending = loader()
    loaded.set(key, pending)
  }
  return pending
}

export function domainKeys(): string[] {
  return Object.keys(DOMAIN_LOADERS)
}
