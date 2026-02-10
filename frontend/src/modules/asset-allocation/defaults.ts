import type { Category } from '@/types/asset'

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
