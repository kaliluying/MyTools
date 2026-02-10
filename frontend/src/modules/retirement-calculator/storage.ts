import { loadVersionedStorage, saveVersionedStorage } from '@/modules/core/persistence'
import { getModuleDefinition } from '@/modules/registry'
import type { RetirementExpenses, RetirementStorageData } from './types'

const moduleDefinition = getModuleDefinition('retirement-calculator')

const defaultExpenses = (): RetirementExpenses => ({
  housing: 0,
  food: 0,
  daily: 0,
  medical: 0,
  transport: 0,
  electronic: 0,
  subscription: 0,
})

const createDefaultRetirementStorageData = (): RetirementStorageData => ({
  expenses: defaultExpenses(),
  returnRate: 0,
  withdrawalRate: 0,
  annualIncome: 0,
})

const isFiniteNumber = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isFinite(value)
}

const normalizeExpenses = (value: unknown): RetirementExpenses => {
  const defaults = defaultExpenses()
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
    subscription: isFiniteNumber(candidate.subscription) ? candidate.subscription : defaults.subscription,
  }
}

const normalizeRetirementStorageData = (value: unknown): RetirementStorageData => {
  const defaults = createDefaultRetirementStorageData()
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
    annualIncome: isFiniteNumber(candidate.annualIncome) ? candidate.annualIncome : defaults.annualIncome,
  }
}

export const loadRetirementStorage = (): RetirementStorageData => {
  const loaded = loadVersionedStorage<RetirementStorageData>({
    key: moduleDefinition.storageKey,
    currentVersion: moduleDefinition.schemaVersion,
    defaultValue: createDefaultRetirementStorageData(),
    migrations: {
      1: normalizeRetirementStorageData,
    },
  })

  return normalizeRetirementStorageData(loaded)
}

export const saveRetirementStorage = (value: RetirementStorageData): void => {
  saveVersionedStorage(
    moduleDefinition.storageKey,
    moduleDefinition.schemaVersion,
    normalizeRetirementStorageData(value)
  )
}
