# Health Calculator Module

## Purpose

Persist health records in a versioned format for long-term compatibility.

## Storage

- Module ID: `health-calculator`
- Storage key: `module:health-calculator`
- Current schema version: `2`

## Data shape

```ts
interface HealthStorageData {
  formState: HealthFormState
  records: HealthRecord[]
}

interface HealthFormState {
  gender: 'male' | 'female'
  age: number
  height: number
  weight: number
  activityLevel: string
  neck: number
  waist: number
  hip: number
}

interface HealthRecord {
  date: string // YYYY-MM-DD
  weight: number
  bmi: number
  bodyFat?: number
}
```

## Migration policy

- Versioned payload uses `{ schemaVersion, data }` envelope.
- Legacy key `health_calculator_records` is auto-migrated on load.
- Schema v1 (`records` only) auto-migrates to v2 (`formState + records`).
- Invalid records are filtered out by normalization.
