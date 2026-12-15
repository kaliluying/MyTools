import type { Category, SubCategory } from '@/types/asset'

export interface SubCategoryAllocationDetail extends SubCategory {
  amount: number
}

export interface CategoryAllocationDetail extends Category {
  amount: number
  childrenAmounts: SubCategoryAllocationDetail[]
  spent: number
  remaining: number
}

export const clampPercentage = (value: number): number => {
  if (!Number.isFinite(value)) {
    return 0
  }
  return Math.max(0, Math.min(100, value))
}

export const clampNonNegative = (value: number): number => {
  if (!Number.isFinite(value)) {
    return 0
  }
  return Math.max(0, value)
}

export const calculateCategoryAmount = (totalAmount: number, percentage: number): number => {
  return totalAmount * (percentage / 100)
}

export const calculateSubCategoryMonthlyAmount = (
  subCategory: SubCategory,
  parentAmount: number
): number => {
  if (subCategory.type === 'percentage') {
    return parentAmount * (subCategory.value / 100)
  }

  let amount = subCategory.value
  if (subCategory.billingCycle === 'yearly') {
    amount /= 12
  } else if (subCategory.billingCycle === 'quarterly') {
    amount /= 3
  }
  return amount
}

export const calculateCategoryAllocation = (
  category: Category,
  totalAmount: number
): CategoryAllocationDetail => {
  const amount = calculateCategoryAmount(totalAmount, category.percentage)
  const childrenAmounts = category.children.map((child) => ({
    ...child,
    amount: calculateSubCategoryMonthlyAmount(child, amount),
  }))
  const spent = childrenAmounts.reduce((sum, child) => sum + child.amount, 0)
  const remaining = amount - spent

  return {
    ...category,
    amount,
    childrenAmounts,
    spent,
    remaining,
  }
}

export const calculateAllocations = (
  categories: Category[],
  totalAmount: number
): CategoryAllocationDetail[] => {
  return categories.map((category) => calculateCategoryAllocation(category, totalAmount))
}

export const calculateTotalAllocated = (allocations: Array<{ amount: number }>): number => {
  return allocations.reduce((sum, item) => sum + item.amount, 0)
}

export const calculateTotalPercentage = (categories: Array<{ percentage: number }>): number => {
  return categories.reduce((sum, item) => sum + item.percentage, 0)
}

export const formatAssetAmount = (amount: number): string => {
  if (!Number.isFinite(amount)) {
    return '0.00 元'
  }
  const sign = amount < 0 ? '-' : ''
  const absAmount = Math.abs(amount)
  if (absAmount >= 100000000) {
    return `${sign}${(absAmount / 100000000).toFixed(2)} 亿`
  }
  if (absAmount >= 10000) {
    return `${sign}${(absAmount / 10000).toFixed(2)} 万`
  }
  return `${sign}${absAmount.toFixed(2)} 元`
}
