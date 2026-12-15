import { beforeEach, describe, expect, it } from 'vitest'
import {
  calculateAllocations,
  calculateCategoryAmount,
  calculateSubCategoryMonthlyAmount,
  calculateTotalAllocated,
  calculateTotalPercentage,
  clampNonNegative,
  clampPercentage,
  formatAssetAmount,
} from '@/modules/asset-allocation/logic'
import { loadAssetAllocationStorage } from '@/modules/asset-allocation/storage'
import type { Category } from '@/types/asset'

describe('asset-allocation logic', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('computes category and sub-category amounts across percentage and billing cycles', () => {
    expect(calculateCategoryAmount(10000, 40)).toBe(4000)
    expect(
      calculateSubCategoryMonthlyAmount({ id: 1, name: '房租', type: 'percentage', value: 25 }, 4000)
    ).toBe(1000)
    expect(
      calculateSubCategoryMonthlyAmount(
        { id: 2, name: '水电', type: 'amount', value: 300, billingCycle: 'monthly' },
        4000
      )
    ).toBe(300)
    expect(
      calculateSubCategoryMonthlyAmount(
        { id: 3, name: '物业', type: 'amount', value: 900, billingCycle: 'quarterly' },
        4000
      )
    ).toBe(300)
    expect(
      calculateSubCategoryMonthlyAmount(
        { id: 4, name: '保险', type: 'amount', value: 2400, billingCycle: 'yearly' },
        4000
      )
    ).toBe(200)
  })

  it('computes overspent negative remaining, total allocated, and total percentage', () => {
    const categories: Category[] = [
      {
        id: 1,
        name: '生活开支',
        percentage: 50,
        color: '#667eea',
        children: [
          { id: 1, name: '固定支出', type: 'amount', value: 12000, billingCycle: 'yearly' },
          { id: 2, name: '弹性消费', type: 'amount', value: 1500, billingCycle: 'monthly' },
        ],
      },
      {
        id: 2,
        name: '储蓄投资',
        percentage: 50,
        color: '#43e97b',
        children: [{ id: 3, name: '指数基金', type: 'percentage', value: 80 }],
      },
    ]

    const details = calculateAllocations(categories, 4000)
    expect(details[0].amount).toBe(2000)
    expect(details[0].spent).toBe(2500)
    expect(details[0].remaining).toBe(-500)

    expect(details[1].amount).toBe(2000)
    expect(details[1].spent).toBe(1600)
    expect(details[1].remaining).toBe(400)

    expect(calculateTotalAllocated(details)).toBe(4000)
    expect(calculateTotalPercentage(categories)).toBe(100)
  })

  it('clamps percentages and non-negative values and formats amounts with sign', () => {
    expect(clampPercentage(-5)).toBe(0)
    expect(clampPercentage(120)).toBe(100)
    expect(clampPercentage(Number.NaN)).toBe(0)
    expect(clampPercentage(35.5)).toBe(35.5)

    expect(clampNonNegative(-10)).toBe(0)
    expect(clampNonNegative(Number.POSITIVE_INFINITY)).toBe(0)
    expect(clampNonNegative(128)).toBe(128)

    expect(formatAssetAmount(0)).toBe('0.00 元')
    expect(formatAssetAmount(850.5)).toBe('850.50 元')
    expect(formatAssetAmount(15000)).toBe('1.50 万')
    expect(formatAssetAmount(-25000)).toBe('-2.50 万')
    expect(formatAssetAmount(250000000)).toBe('2.50 亿')
    expect(formatAssetAmount(-500)).toBe('-500.00 元')
  })

  it('migrates legacy localStorage data automatically on load', () => {
    localStorage.setItem(
      'asset-allocation-data',
      JSON.stringify({
        totalAmount: 50000,
        categories: [
          { id: 1, name: '储蓄', percentage: 100, color: '#667eea', children: [] },
        ],
        categoryNextId: 2,
        subCategoryNextId: 1,
      })
    )

    const loaded = loadAssetAllocationStorage()
    expect(loaded.totalAmount).toBe(50000)
    expect(loaded.categories).toHaveLength(1)
    expect(localStorage.getItem('asset-allocation-data')).toBeNull()
    expect(localStorage.getItem('module:asset-allocation')).toBeTruthy()
  })
})
