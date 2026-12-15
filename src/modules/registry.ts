export type ModuleId =
  | 'health-calculator'
  | 'asset-allocation'
  | 'retirement-calculator'
  | 'tool-preferences'

export interface ModuleDefinition {
  id: ModuleId
  name: string
  storageKey: string
  schemaVersion: number
}

export const moduleRegistry: Record<ModuleId, ModuleDefinition> = {
  'health-calculator': {
    id: 'health-calculator',
    name: '健康计算器',
    storageKey: 'module:health-calculator',
    schemaVersion: 2,
  },
  'asset-allocation': {
    id: 'asset-allocation',
    name: '资产分配',
    storageKey: 'module:asset-allocation',
    schemaVersion: 1,
  },
  'retirement-calculator': {
    id: 'retirement-calculator',
    name: '退休计算器',
    storageKey: 'module:retirement-calculator',
    schemaVersion: 1,
  },
  'tool-preferences': {
    id: 'tool-preferences',
    name: '工具偏好设置',
    storageKey: 'module:tool-preferences',
    schemaVersion: 1,
  },
}

export const getModuleDefinition = (id: ModuleId): ModuleDefinition => moduleRegistry[id]
