export interface HealthRecord {
  date: string
  weight: number
  bmi: number
  bodyFat?: number
}

export interface HealthFormState {
  gender: 'male' | 'female'
  age: number
  height: number
  weight: number
  activityLevel: string
  neck: number
  waist: number
  hip: number
}

export interface HealthStorageData {
  formState: HealthFormState
  records: HealthRecord[]
}
