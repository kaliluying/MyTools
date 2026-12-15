import { describe, expect, it } from 'vitest'
import { assetAllocationDefaultCategories, cloneAssetCategories } from '@/modules/finance-planner/defaults'
import type { AssetAllocationStorageData } from '@/modules/finance-planner/types'
import { mapAssetAllocationToRetirement } from '@/modules/finance-planner/bridge'

describe('finance-planner bridge', () => {
  it('returns empty summary when asset allocation has no amount or expenses', () => {
    const data: AssetAllocationStorageData = {
      totalAmount: 0,
      categories: cloneAssetCategories(assetAllocationDefaultCategories),
      categoryNextId: 5,
      subCategoryNextId: 1,
    }

    const summary = mapAssetAllocationToRetirement(data)
    expect(summary.hasData).toBe(false)
    expect(summary.sourceMode).toBe('none')
    expect(summary.annualIncome).toBe(0)
    expect(summary.annualLivingExpense).toBe(0)
    expect(summary.annualInvestment).toBe(0)
    expect(summary.incomeCapped).toBe(false)
  })

  it('maps living subcategories across keywords and billing cycles into annual expenses', () => {
    const data: AssetAllocationStorageData = {
      totalAmount: 20000,
      categoryNextId: 5,
      subCategoryNextId: 10,
      categories: [
        { id: 1, name: '成长性投资', percentage: 30, color: '#667eea', children: [] },
        {
          id: 2,
          name: '生活开支',
          percentage: 50,
          color: '#4facfe',
          children: [
            { id: 1, name: '房租', type: 'amount', value: 3000, billingCycle: 'monthly' },
            { id: 2, name: '餐饮外卖', type: 'amount', value: 1500, billingCycle: 'monthly' },
            { id: 3, name: '医保体检', type: 'amount', value: 1200, billingCycle: 'yearly' },
            { id: 4, name: '宽带话费', type: 'amount', value: 300, billingCycle: 'quarterly' },
            { id: 5, name: 'Steam游戏', type: 'amount', value: 100, billingCycle: 'monthly' },
            { id: 6, name: '会员订阅', type: 'amount', value: 600, billingCycle: 'yearly' },
            { id: 7, name: '日用品', type: 'percentage', value: 10 },
          ],
        },
      ],
    }

    const summary = mapAssetAllocationToRetirement(data)
    expect(summary.hasData).toBe(true)
    expect(summary.sourceMode).toBe('subcategories')
    expect(summary.rawAnnualIncomeWan).toBe(24)
    expect(summary.annualIncome).toBe(24)
    expect(summary.incomeCapped).toBe(false)
    expect(summary.annualInvestment).toBe(72000)

    expect(summary.expenses).toEqual({
      housing: 36000,
      food: 18000,
      daily: 12000, // 10000 monthly budget * 10% * 12
      medical: 1200,
      transport: 1200, // 300 quarterly => 100/mo * 12
      electronic: 1200,
      subscription: 600,
    })
    expect(summary.annualLivingExpense).toBe(70200)
  })

  it('falls back to living category budget and splits overflow above 100000 to housing', () => {
    const data: AssetAllocationStorageData = {
      totalAmount: 25000,
      categoryNextId: 3,
      subCategoryNextId: 1,
      categories: [
        { id: 1, name: '生活开支', percentage: 50, color: '#4facfe', children: [] },
        { id: 2, name: '储蓄理财', percentage: 50, color: '#43e97b', children: [] },
      ],
    }

    // Monthly living budget = 12500 => annual 150000 => daily 100000 + housing 50000
    const summary = mapAssetAllocationToRetirement(data)
    expect(summary.sourceMode).toBe('budget')
    expect(summary.expenses.daily).toBe(100000)
    expect(summary.expenses.housing).toBe(50000)
    expect(summary.annualLivingExpense).toBe(150000)
    expect(summary.annualInvestment).toBe(150000)
  })

  it('caps annual income at 30 wan and sets incomeCapped flag', () => {
    const data: AssetAllocationStorageData = {
      totalAmount: 40000,
      categoryNextId: 2,
      subCategoryNextId: 1,
      categories: [{ id: 1, name: '生活开支', percentage: 20, color: '#4facfe', children: [] }],
    }

    const summary = mapAssetAllocationToRetirement(data)
    expect(summary.rawAnnualIncomeWan).toBe(48)
    expect(summary.annualIncome).toBe(30)
    expect(summary.incomeCapped).toBe(true)
  })
})
