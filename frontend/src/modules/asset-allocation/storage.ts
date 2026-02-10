import type { Category, SubCategory } from '@/types/asset'
import { loadVersionedStorage, saveVersionedStorage } from '@/modules/core/persistence'
import { getModuleDefinition } from '@/modules/registry'
import { assetAllocationDefaultCategories, cloneAssetCategories } from './defaults'
import type { AssetAllocationStorageData } from './types'

const moduleDefinition = getModuleDefinition('asset-allocation')
const LEGACY_STORAGE_KEY = 'asset-allocation-data'

const isSubCategory = (value: unknown): value is SubCategory => {
  if (!value || typeof value !== 'object') {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'number' &&
    typeof candidate.name === 'string' &&
    (candidate.type === 'percentage' || candidate.type === 'amount') &&
    typeof candidate.value === 'number'
  )
}

const isCategory = (value: unknown): value is Category => {
  if (!value || typeof value !== 'object') {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'number' &&
    typeof candidate.name === 'string' &&
    typeof candidate.percentage === 'number' &&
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

const createDefaultAssetStorageData = (): AssetAllocationStorageData => {
  const categories = cloneAssetCategories(assetAllocationDefaultCategories)
  return {
    totalAmount: 0,
    categories,
    categoryNextId: Math.max(...categories.map((item) => item.id), 0) + 1,
    subCategoryNextId: 1,
  }
}

const normalizeStorageData = (value: unknown): AssetAllocationStorageData => {
  const defaultData = createDefaultAssetStorageData()
  if (!value || typeof value !== 'object') {
    return defaultData
  }

  const candidate = value as Record<string, unknown>
  const categories = normalizeCategories(candidate.categories)
  const allSubIds = categories.flatMap((item) => item.children.map((child) => child.id))

  const categoryNextId =
    typeof candidate.categoryNextId === 'number'
      ? Math.max(candidate.categoryNextId, ...categories.map((item) => item.id), 0)
      : Math.max(...categories.map((item) => item.id), 0) + 1

  const subCategoryNextId =
    typeof candidate.subCategoryNextId === 'number'
      ? Math.max(candidate.subCategoryNextId, ...allSubIds, 0)
      : Math.max(...allSubIds, 0) + 1

  return {
    totalAmount: typeof candidate.totalAmount === 'number' ? candidate.totalAmount : 0,
    categories,
    categoryNextId,
    subCategoryNextId,
  }
}

export const loadAssetAllocationStorage = (): AssetAllocationStorageData => {
  const legacy = loadLegacyAssetAllocationStorage()
  if (legacy) {
    saveAssetAllocationStorage(legacy)
    removeLegacyAssetAllocationStorage()
    return legacy
  }

  const loaded = loadVersionedStorage<AssetAllocationStorageData>({
    key: moduleDefinition.storageKey,
    currentVersion: moduleDefinition.schemaVersion,
    defaultValue: createDefaultAssetStorageData(),
    migrations: {
      1: normalizeStorageData,
    },
  })

  const normalized = normalizeStorageData(loaded)
  if (normalized.categories.length > 0) {
    return normalized
  }

  return createDefaultAssetStorageData()
}

export const loadLegacyAssetAllocationStorage = (): AssetAllocationStorageData | null => {
  const raw = localStorage.getItem(LEGACY_STORAGE_KEY)
  if (!raw) {
    return null
  }

  try {
    return normalizeStorageData(JSON.parse(raw))
  } catch {
    return null
  }
}

export const saveAssetAllocationStorage = (data: AssetAllocationStorageData): void => {
  saveVersionedStorage(moduleDefinition.storageKey, moduleDefinition.schemaVersion, normalizeStorageData(data))
}

export const removeLegacyAssetAllocationStorage = (): void => {
  localStorage.removeItem(LEGACY_STORAGE_KEY)
}
