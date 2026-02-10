import type { Category } from '@/types/asset'

export interface AssetAllocationStorageData {
  totalAmount: number
  categories: Category[]
  categoryNextId: number
  subCategoryNextId: number
}
