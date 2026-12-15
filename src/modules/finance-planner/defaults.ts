import type { Category } from '@/types/asset'
import type {
  AssetAllocationStorageData,
  FinancePlannerStorageData,
  RetirementExpenses,
  RetirementStorageData,
} from './types'

export const assetAllocationDefaultCategories: Category[] = [
  { id: 1, name: '成长性投资', percentage: 25, color: '#667eea', children: [] },
  { id: 2, name: '紧急备用金', percentage: 15, color: '#f093fb', children: [] },
  { id: 3, name: '生活开支', percentage: 50, color: '#4facfe', children: [] },
  { id: 4, name: '奖励', percentage: 10, color: '#43e97b', children: [] },
]

export const cloneAssetCategories = (categories: Category[]): Category[] => {
  return categories.map((category) => ({
    ...category,
    children: category.children.map((child) => ({ ...child })),
  }))
}

export const createDefaultAllocationData = (): AssetAllocationStorageData => {
  const categories = cloneAssetCategories(assetAllocationDefaultCategories)
  return {
    totalAmount: 0,
    categories,
    categoryNextId: Math.max(...categories.map((item) => item.id), 0) + 1,
    subCategoryNextId: 1,
  }
}

export const createDefaultRetirementExpenses = (): RetirementExpenses => ({
  housing: 0,
  food: 0,
  daily: 0,
  medical: 0,
  transport: 0,
  electronic: 0,
  subscription: 0,
})

export const createDefaultRetirementData = (): RetirementStorageData => ({
  expenses: createDefaultRetirementExpenses(),
  returnRate: 0,
  withdrawalRate: 0,
  annualIncome: 0,
})

export const createDefaultFinancePlannerData = (): FinancePlannerStorageData => ({
  allocation: createDefaultAllocationData(),
  retirement: createDefaultRetirementData(),
})
