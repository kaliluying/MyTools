import type { Category } from '@/types/asset'

export interface AssetAllocationStorageData {
  totalAmount: number
  categories: Category[]
  categoryNextId: number
  subCategoryNextId: number
}

export interface RetirementExpenses {
  housing: number
  food: number
  daily: number
  medical: number
  transport: number
  electronic: number
  subscription: number
}

export interface RetirementStorageData {
  expenses: RetirementExpenses
  returnRate: number
  withdrawalRate: number
  annualIncome: number
}

export interface FinancePlannerStorageData {
  allocation: AssetAllocationStorageData
  retirement: RetirementStorageData
}
