import type { Category, SubCategory } from '@/types/asset'
import { loadVersionedStorage, saveVersionedStorage } from '@/modules/core/persistence'
import { getModuleDefinition } from '@/modules/registry'
import {
  assetAllocationDefaultCategories,
  cloneAssetCategories,
  createDefaultAllocationData,
  createDefaultFinancePlannerData,
  createDefaultRetirementData,
  createDefaultRetirementExpenses,
} from './defaults'
import type {
  AssetAllocationStorageData,
  FinancePlannerStorageData,
  RetirementExpenses,
  RetirementStorageData,
} from './types'

const moduleDefinition = getModuleDefinition('finance-planner')

const isFiniteNumber = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isFinite(value)
}

const isSubCategory = (value: unknown): value is SubCategory => {
  if (!value || typeof value !== 'object') {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    isFiniteNumber(candidate.id) &&
    typeof candidate.name === 'string' &&
    (candidate.type === 'percentage' || candidate.type === 'amount') &&
    isFiniteNumber(candidate.value)
  )
}

const isCategory = (value: unknown): value is Category => {
  if (!value || typeof value !== 'object') {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    isFiniteNumber(candidate.id) &&
    typeof candidate.name === 'string' &&
    isFiniteNumber(candidate.percentage) &&
    typeof candidate.color === 'string' &&
    Array.isArray(candidate.children) &&
    candidate.children.every(isSubCategory)
  )
}

const normalizeCategories = (value: unknown): Category[] => {
  if (!Array.isArray(value)) {
    return cloneAssetCategories(assetAllocationDefaultCategories)
  }

  const filtered = value.filter(isCategory)
  if (filtered.length === 0) {
    return cloneAssetCategories(assetAllocationDefaultCategories)
  }

  return cloneAssetCategories(filtered)
}

const normalizeAllocationData = (value: unknown): AssetAllocationStorageData => {
  const defaults = createDefaultAllocationData()
  if (!value || typeof value !== 'object') {
    return defaults
  }

  const candidate = value as Record<string, unknown>
  const categories = normalizeCategories(candidate.categories)
  const allSubIds = categories.flatMap((item) => item.children.map((child) => child.id))

  const categoryNextId = isFiniteNumber(candidate.categoryNextId)
    ? Math.max(candidate.categoryNextId, ...categories.map((item) => item.id), 0)
    : Math.max(...categories.map((item) => item.id), 0) + 1

  const subCategoryNextId = isFiniteNumber(candidate.subCategoryNextId)
    ? Math.max(candidate.subCategoryNextId, ...allSubIds, 0)
    : Math.max(...allSubIds, 0) + 1

  return {
    totalAmount: isFiniteNumber(candidate.totalAmount) ? candidate.totalAmount : 0,
    categories,
    categoryNextId,
    subCategoryNextId,
  }
}

const normalizeExpenses = (value: unknown): RetirementExpenses => {
  const defaults = createDefaultRetirementExpenses()
  if (!value || typeof value !== 'object') {
    return defaults
  }

  const candidate = value as Record<string, unknown>
  return {
    housing: isFiniteNumber(candidate.housing) ? candidate.housing : defaults.housing,
    food: isFiniteNumber(candidate.food) ? candidate.food : defaults.food,
    daily: isFiniteNumber(candidate.daily) ? candidate.daily : defaults.daily,
    medical: isFiniteNumber(candidate.medical) ? candidate.medical : defaults.medical,
    transport: isFiniteNumber(candidate.transport) ? candidate.transport : defaults.transport,
    electronic: isFiniteNumber(candidate.electronic) ? candidate.electronic : defaults.electronic,
    subscription: isFiniteNumber(candidate.subscription)
      ? candidate.subscription
      : defaults.subscription,
  }
}

const normalizeRetirementData = (value: unknown): RetirementStorageData => {
  const defaults = createDefaultRetirementData()
  if (!value || typeof value !== 'object') {
    return defaults
  }

  const candidate = value as Record<string, unknown>
  return {
    expenses: normalizeExpenses(candidate.expenses),
    returnRate: isFiniteNumber(candidate.returnRate) ? candidate.returnRate : defaults.returnRate,
    withdrawalRate: isFiniteNumber(candidate.withdrawalRate)
      ? candidate.withdrawalRate
      : defaults.withdrawalRate,
    annualIncome: isFiniteNumber(candidate.annualIncome)
      ? candidate.annualIncome
      : defaults.annualIncome,
  }
}

export const normalizeFinancePlannerStorageData = (value: unknown): FinancePlannerStorageData => {
  const defaults = createDefaultFinancePlannerData()
  if (!value || typeof value !== 'object') {
    return defaults
  }

  const candidate = value as Record<string, unknown>
  return {
    allocation: normalizeAllocationData(candidate.allocation),
    retirement: normalizeRetirementData(candidate.retirement),
  }
}

export const loadFinancePlannerStorage = (): FinancePlannerStorageData => {
  const loaded = loadVersionedStorage<FinancePlannerStorageData>({
    key: moduleDefinition.storageKey,
    currentVersion: moduleDefinition.schemaVersion,
    defaultValue: createDefaultFinancePlannerData(),
    migrations: {
      1: normalizeFinancePlannerStorageData,
    },
  })

  return normalizeFinancePlannerStorageData(loaded)
}

export const saveFinancePlannerStorage = (data: FinancePlannerStorageData): void => {
  saveVersionedStorage(
    moduleDefinition.storageKey,
    moduleDefinition.schemaVersion,
    normalizeFinancePlannerStorageData(data)
  )
}
