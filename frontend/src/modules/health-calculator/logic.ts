import type { HealthRecord } from './types'

const MAX_RECORDS = 30

const isValidDate = (value: unknown): value is string => {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export const isHealthRecord = (value: unknown): value is HealthRecord => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Record<string, unknown>
  return (
    isValidDate(candidate.date) &&
    typeof candidate.weight === 'number' &&
    Number.isFinite(candidate.weight) &&
    typeof candidate.bmi === 'number' &&
    Number.isFinite(candidate.bmi) &&
    (candidate.bodyFat === undefined ||
      (typeof candidate.bodyFat === 'number' && Number.isFinite(candidate.bodyFat)))
  )
}

export const normalizeHealthRecords = (records: unknown): HealthRecord[] => {
  if (!Array.isArray(records)) {
    return []
  }

  return records.filter(isHealthRecord).slice(0, MAX_RECORDS)
}

export const upsertDailyRecord = (records: HealthRecord[], record: HealthRecord): HealthRecord[] => {
  const current = [...records]
  const todayIndex = current.findIndex((item) => item.date === record.date)

  if (todayIndex >= 0) {
    current[todayIndex] = record
    return current.slice(0, MAX_RECORDS)
  }

  current.unshift(record)
  return current.slice(0, MAX_RECORDS)
}
