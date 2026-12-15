import { describe, expect, it } from 'vitest'
import {
  calculateAnnualBalance,
  calculateAnnualExpense,
  calculateAnnualReturnAmount,
  calculateAnnualWithdrawalAmount,
  calculateFireAmount,
  calculateYearsToRetirement,
  calculateYearsToSpend,
  formatRetirementAmount,
  formatRetirementNumber,
  validateExpenseInput,
  validateIncomeInput,
  validateRateInput,
} from '@/modules/retirement-calculator/logic'
import type { RetirementExpenses } from '@/modules/retirement-calculator/types'

const createExpenses = (overrides: Partial<RetirementExpenses> = {}): RetirementExpenses => ({
  housing: 0,
  food: 0,
  daily: 0,
  medical: 0,
  transport: 0,
  electronic: 0,
  subscription: 0,
  ...overrides,
})

describe('retirement-calculator logic', () => {
  it('computes annual expense, 25x FIRE target, return, withdrawal, and balance', () => {
    const expenses = createExpenses({
      housing: 24000,
      food: 12000,
      daily: 6000,
      medical: 2000,
      transport: 2000,
      electronic: 2000,
      subscription: 2000,
    })

    const annualExpense = calculateAnnualExpense(expenses)
    const fireAmount = calculateFireAmount(annualExpense)

    expect(annualExpense).toBe(50000)
    expect(fireAmount).toBe(1250000)
    expect(calculateAnnualReturnAmount(fireAmount, 4)).toBe(50000)
    expect(calculateAnnualWithdrawalAmount(fireAmount, 4)).toBe(50000)
    expect(calculateAnnualBalance(20, annualExpense)).toBe(150000)
  })

  it('computes years to spend across zero withdrawal, sustainable, low-return, and depleting cases', () => {
    expect(calculateYearsToSpend(1000000, 5, 0)).toBe(Infinity)
    expect(calculateYearsToSpend(0, 5, 4)).toBe(Infinity)
    expect(calculateYearsToSpend(1000000, 5, 4)).toBe(Infinity)
    expect(calculateYearsToSpend(1000000, 4, 4)).toBe(Infinity)

    // Low return (< 1%) uses linear approximation
    expect(calculateYearsToSpend(1000000, 0.5, 4.5)).toBeCloseTo(25, 5)
    // Higher return (> 1%) with higher withdrawal uses compound iteration
    const years = calculateYearsToSpend(1000000, 3, 8)
    expect(years).toBeGreaterThan(15)
    expect(years).toBeLessThan(30)

    // Extremely slow depletion (> 1000 years) falls back to Infinity
    expect(calculateYearsToSpend(1000000, 1, 1.00001)).toBe(Infinity)
  })

  it('computes years to retirement with 4% compound interest', () => {
    expect(calculateYearsToRetirement(1000000, 0)).toBe(Infinity)
    expect(calculateYearsToRetirement(1000000, -5000)).toBe(Infinity)
    expect(calculateYearsToRetirement(0, 100000)).toBe(Infinity)

    const years = calculateYearsToRetirement(1250000, 150000)
    expect(years).toBe(8)
  })

  it('validates input boundaries and formats numbers and large amounts', () => {
    expect(validateExpenseInput(-10)).toBe(0)
    expect(validateExpenseInput(Number.NaN)).toBe(0)
    expect(validateExpenseInput(150000)).toBe(100000)
    expect(validateExpenseInput(1234.6)).toBe(1235)

    expect(validateIncomeInput(-1)).toBe(0)
    expect(validateIncomeInput(35)).toBe(30)
    expect(validateIncomeInput(18.26)).toBe(18.3)

    expect(validateRateInput(-2)).toBe(0)
    expect(validateRateInput(120)).toBe(100)
    expect(validateRateInput(4.36)).toBe(4.4)

    expect(formatRetirementNumber(Infinity)).toBe('∞')
    expect(formatRetirementNumber(12.345)).toBe('12.35')

    expect(formatRetirementAmount(Infinity)).toBe('∞')
    expect(formatRetirementAmount(500)).toBe('500 元')
    expect(formatRetirementAmount(1250000)).toBe('125.00 万')
    expect(formatRetirementAmount(-50000)).toBe('-5.00 万')
    expect(formatRetirementAmount(200000000)).toBe('2.00 亿')
  })
})
