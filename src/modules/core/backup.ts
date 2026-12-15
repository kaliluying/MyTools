import { loadAssetAllocationStorage, saveAssetAllocationStorage } from '@/modules/asset-allocation/storage'
import type { AssetAllocationStorageData } from '@/modules/asset-allocation/types'
import { loadHealthStorage, saveHealthStorage } from '@/modules/health-calculator/storage'
import type { HealthStorageData } from '@/modules/health-calculator/types'
import { loadRetirementStorage, saveRetirementStorage } from '@/modules/retirement-calculator/storage'
import type { RetirementStorageData } from '@/modules/retirement-calculator/types'
import { loadToolPreferencesStorage, saveToolPreferencesStorage } from '@/modules/tool-preferences/storage'
import type { ToolPreferencesStorageData } from '@/modules/tool-preferences/types'
import type { ModuleId } from '@/modules/registry'
import { getModuleDefinition } from '@/modules/registry'

interface ModuleBackupItem {
  moduleId: ModuleId
  schemaVersion: number
  data: unknown
}

export interface ModulesBackupPayload {
  app: 'mytools'
  version: 1
  createdAt: string
  modules: ModuleBackupItem[]
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return Boolean(value) && typeof value === 'object'
}

const isModulesBackupPayload = (value: unknown): value is ModulesBackupPayload => {
  if (!isRecord(value)) {
    return false
  }

  if (value.app !== 'mytools' || value.version !== 1 || !Array.isArray(value.modules)) {
    return false
  }

  return value.modules.every((moduleItem) => {
    if (!isRecord(moduleItem)) {
      return false
    }

    return (
      (moduleItem.moduleId === 'health-calculator' ||
        moduleItem.moduleId === 'asset-allocation' ||
        moduleItem.moduleId === 'retirement-calculator' ||
        moduleItem.moduleId === 'tool-preferences') &&
      typeof moduleItem.schemaVersion === 'number' &&
      Object.prototype.hasOwnProperty.call(moduleItem, 'data')
    )
  })
}

const isHealthData = (value: unknown): value is {
  formState: {
    gender: 'male' | 'female'
    age: number
    height: number
    weight: number
    activityLevel: string
    neck: number
    waist: number
    hip: number
  }
  records: unknown[]
} => {
  if (!isRecord(value) || !isRecord(value.formState) || !Array.isArray(value.records)) {
    return false
  }

  const formState = value.formState as Record<string, unknown>
  return (
    (formState.gender === 'male' || formState.gender === 'female') &&
    typeof formState.age === 'number' &&
    typeof formState.height === 'number' &&
    typeof formState.weight === 'number' &&
    typeof formState.activityLevel === 'string' &&
    typeof formState.neck === 'number' &&
    typeof formState.waist === 'number' &&
    typeof formState.hip === 'number'
  )
}

const isAssetData = (value: unknown): value is {
  totalAmount: number
  categories: unknown[]
  categoryNextId: number
  subCategoryNextId: number
} => {
  if (!isRecord(value)) {
    return false
  }

  return (
    typeof value.totalAmount === 'number' &&
    Array.isArray(value.categories) &&
    typeof value.categoryNextId === 'number' &&
    typeof value.subCategoryNextId === 'number'
  )
}

const isRetirementData = (value: unknown): value is {
  expenses: {
    housing: number
    food: number
    daily: number
    medical: number
    transport: number
    electronic: number
    subscription: number
  }
  returnRate: number
  withdrawalRate: number
  annualIncome: number
} => {
  if (!isRecord(value) || !isRecord(value.expenses)) {
    return false
  }

  const expenses = value.expenses as Record<string, unknown>

  return (
    typeof expenses.housing === 'number' &&
    typeof expenses.food === 'number' &&
    typeof expenses.daily === 'number' &&
    typeof expenses.medical === 'number' &&
    typeof expenses.transport === 'number' &&
    typeof expenses.electronic === 'number' &&
    typeof expenses.subscription === 'number' &&
    typeof value.returnRate === 'number' &&
    typeof value.withdrawalRate === 'number' &&
    typeof value.annualIncome === 'number'
  )
}

const isStringArray = (value: unknown): value is string[] => {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

const isToolPreferencesData = (
  value: unknown
): value is {
  pinnedToolIds: string[]
  recentToolIds: string[]
} => {
  if (!isRecord(value)) {
    return false
  }

  return isStringArray(value.pinnedToolIds) && isStringArray(value.recentToolIds)
}

export const createModulesBackupPayload = (): ModulesBackupPayload => {
  const healthDefinition = getModuleDefinition('health-calculator')
  const assetDefinition = getModuleDefinition('asset-allocation')
  const retirementDefinition = getModuleDefinition('retirement-calculator')
  const preferencesDefinition = getModuleDefinition('tool-preferences')

  return {
    app: 'mytools',
    version: 1,
    createdAt: new Date().toISOString(),
    modules: [
      {
        moduleId: 'health-calculator',
        schemaVersion: healthDefinition.schemaVersion,
        data: loadHealthStorage(),
      },
      {
        moduleId: 'asset-allocation',
        schemaVersion: assetDefinition.schemaVersion,
        data: loadAssetAllocationStorage(),
      },
      {
        moduleId: 'retirement-calculator',
        schemaVersion: retirementDefinition.schemaVersion,
        data: loadRetirementStorage(),
      },
      {
        moduleId: 'tool-preferences',
        schemaVersion: preferencesDefinition.schemaVersion,
        data: loadToolPreferencesStorage(),
      },
    ],
  }
}

export const importModulesBackupPayload = (payload: unknown): void => {
  if (!isModulesBackupPayload(payload)) {
    throw new Error('备份文件格式无效')
  }

  payload.modules.forEach((moduleItem) => {
    if (moduleItem.moduleId === 'health-calculator') {
      if (!isHealthData(moduleItem.data)) {
        throw new Error('健康模块数据格式无效')
      }
      saveHealthStorage(moduleItem.data as HealthStorageData)
      return
    }

    if (moduleItem.moduleId === 'asset-allocation') {
      if (!isAssetData(moduleItem.data)) {
        throw new Error('资产模块数据格式无效')
      }
      saveAssetAllocationStorage(moduleItem.data as AssetAllocationStorageData)
      return
    }

    if (moduleItem.moduleId === 'retirement-calculator') {
      if (!isRetirementData(moduleItem.data)) {
        throw new Error('退休模块数据格式无效')
      }
      saveRetirementStorage(moduleItem.data as RetirementStorageData)
      return
    }

    if (moduleItem.moduleId === 'tool-preferences') {
      if (!isToolPreferencesData(moduleItem.data)) {
        throw new Error('工具偏好数据格式无效')
      }
      saveToolPreferencesStorage(moduleItem.data as ToolPreferencesStorageData)
    }
  })
}
