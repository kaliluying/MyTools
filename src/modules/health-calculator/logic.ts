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

/**
 * 美国海军体脂率计算，对无效或导致对数非正数的围度组合返回 0
 */
export const calculateNavyBodyFat = (params: {
  gender: 'male' | 'female'
  height: number
  neck: number
  waist: number
  hip: number
}): number => {
  const { gender, height, neck, waist, hip } = params
  if (height <= 0 || neck <= 0 || waist <= 0) {
    return 0
  }

  let bfp = 0
  if (gender === 'male') {
    const diff = waist - neck
    if (diff <= 0) return 0
    const denominator = 1.0324 - 0.19077 * Math.log10(diff) + 0.15456 * Math.log10(height)
    if (denominator <= 0) return 0
    bfp = 495 / denominator - 450
  } else {
    if (hip <= 0) return 0
    const diff = waist + hip - neck
    if (diff <= 0) return 0
    const denominator = 1.29579 - 0.35004 * Math.log10(diff) + 0.221 * Math.log10(height)
    if (denominator <= 0) return 0
    bfp = 495 / denominator - 450
  }

  if (!Number.isFinite(bfp)) {
    return 0
  }
  return Math.max(0, Math.round(bfp * 10) / 10)
}
