export type ModuleId = 'health-calculator' | 'finance-planner' | 'tool-preferences'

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
  'finance-planner': {
    id: 'finance-planner',
    name: '财务规划',
    storageKey: 'module:finance-planner',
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
