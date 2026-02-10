import { loadVersionedStorage, saveVersionedStorage } from '@/modules/core/persistence'
import { getModuleDefinition } from '@/modules/registry'
import { normalizeHealthRecords } from './logic'
import type { HealthFormState, HealthStorageData } from './types'

const moduleDefinition = getModuleDefinition('health-calculator')
const LEGACY_STORAGE_KEY = 'health_calculator_records'

const defaultFormState = (): HealthFormState => ({
  gender: 'male',
  age: 25,
  height: 170,
  weight: 65,
  activityLevel: 'moderate',
  neck: 35,
  waist: 80,
  hip: 95,
})

const defaultStorageData = (): HealthStorageData => ({
  formState: defaultFormState(),
  records: [],
})

const normalizeFormState = (value: unknown): HealthFormState => {
  const defaults = defaultFormState()
  if (!value || typeof value !== 'object') {
    return defaults
  }

  const candidate = value as Record<string, unknown>
  return {
    gender: candidate.gender === 'female' ? 'female' : 'male',
    age: typeof candidate.age === 'number' ? candidate.age : defaults.age,
    height: typeof candidate.height === 'number' ? candidate.height : defaults.height,
    weight: typeof candidate.weight === 'number' ? candidate.weight : defaults.weight,
    activityLevel:
      typeof candidate.activityLevel === 'string' ? candidate.activityLevel : defaults.activityLevel,
    neck: typeof candidate.neck === 'number' ? candidate.neck : defaults.neck,
    waist: typeof candidate.waist === 'number' ? candidate.waist : defaults.waist,
    hip: typeof candidate.hip === 'number' ? candidate.hip : defaults.hip,
  }
}

const normalizeHealthStorageData = (value: unknown): HealthStorageData => {
  if (Array.isArray(value)) {
    return {
      formState: defaultFormState(),
      records: normalizeHealthRecords(value),
    }
  }

  if (!value || typeof value !== 'object') {
    return defaultStorageData()
  }

  const candidate = value as Record<string, unknown>
  return {
    formState: normalizeFormState(candidate.formState),
    records: normalizeHealthRecords(candidate.records),
  }
}

const isHealthStorageData = (value: unknown): value is HealthStorageData => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Record<string, unknown>
  return Array.isArray(candidate.records) && Boolean(candidate.formState)
}

export const loadHealthStorage = (): HealthStorageData => {
  const currentRaw = localStorage.getItem(moduleDefinition.storageKey)

  if (!currentRaw) {
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (legacyRaw) {
      try {
        const migrated = normalizeHealthStorageData(JSON.parse(legacyRaw))
        saveHealthStorage(migrated)
        localStorage.removeItem(LEGACY_STORAGE_KEY)
        return migrated
      } catch {
        return defaultStorageData()
      }
    }
  }

  const loaded = loadVersionedStorage<HealthStorageData>({
    key: moduleDefinition.storageKey,
    currentVersion: moduleDefinition.schemaVersion,
    defaultValue: defaultStorageData(),
    migrations: {
      1: (value) => {
        return normalizeHealthStorageData(value)
      },
      2: (value) => {
        return normalizeHealthStorageData(value)
      },
    },
    validate: isHealthStorageData,
  })

  return normalizeHealthStorageData(loaded)
}

export const saveHealthStorage = (data: HealthStorageData): void => {
  saveVersionedStorage(
    moduleDefinition.storageKey,
    moduleDefinition.schemaVersion,
    normalizeHealthStorageData(data)
  )
}

export const clearHealthStorage = (): void => {
  localStorage.removeItem(moduleDefinition.storageKey)
  localStorage.removeItem(LEGACY_STORAGE_KEY)
}
