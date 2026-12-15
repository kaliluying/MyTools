import type { RetirementExpenses } from './types'

export const calculateAnnualExpense = (expenses: RetirementExpenses): number => {
  return (
    expenses.housing +
    expenses.food +
    expenses.daily +
    expenses.medical +
    expenses.transport +
    expenses.electronic +
    expenses.subscription
  )
}

export const calculateFireAmount = (annualExpense: number, multiplier = 25): number => {
  return annualExpense * multiplier
}

export const calculateAnnualReturnAmount = (fireAmount: number, returnRate: number): number => {
  return (returnRate / 100) * fireAmount
}

export const calculateAnnualWithdrawalAmount = (
  fireAmount: number,
  withdrawalRate: number
): number => {
  return (withdrawalRate / 100) * fireAmount
}

export const calculateYearsToSpend = (
  fireAmount: number,
  returnRate: number,
  withdrawalRate: number
): number => {
  if (withdrawalRate <= 0 || fireAmount <= 0) {
    return Infinity
  }

  const annualWithdrawal = calculateAnnualWithdrawalAmount(fireAmount, withdrawalRate)
  const returnRateDecimal = returnRate / 100

  if (withdrawalRate > returnRate) {
    if (returnRateDecimal < 0.01) {
      const netWithdrawal = annualWithdrawal - returnRateDecimal * fireAmount
      if (netWithdrawal <= 0) {
        return Infinity
      }
      return fireAmount / netWithdrawal
    }

    let currentAmount = fireAmount
    let years = 0
    while (currentAmount > 0 && years < 1000) {
      currentAmount = currentAmount * (1 + returnRateDecimal) - annualWithdrawal
      years++
    }
    return years >= 1000 ? Infinity : years
  }

  return Infinity
}

export const calculateAnnualBalance = (annualIncomeWan: number, annualExpense: number): number => {
  return annualIncomeWan * 10000 - annualExpense
}

export const calculateYearsToRetirement = (
  fireAmount: number,
  annualBalance: number,
  interestRate = 0.04
): number => {
  if (annualBalance <= 0 || fireAmount <= 0) {
    return Infinity
  }

  let currentAmount = 0
  let years = 0

  while (currentAmount < fireAmount && years < 1000) {
    currentAmount = currentAmount * (1 + interestRate) + annualBalance
    years++
  }

  return years >= 1000 ? Infinity : years
}

export const validateExpenseInput = (value: number): number => {
  if (Number.isNaN(value) || value < 0) {
    return 0
  }
  if (value > 100000) {
    return 100000
  }
  return Math.round(value)
}

export const validateIncomeInput = (value: number): number => {
  if (Number.isNaN(value) || value < 0) {
    return 0
  }
  if (value > 30) {
    return 30
  }
  return Math.round(value * 10) / 10
}

export const validateRateInput = (value: number): number => {
  if (Number.isNaN(value) || value < 0) {
    return 0
  }
  if (value > 100) {
    return 100
  }
  return Math.round(value * 10) / 10
}

export const formatRetirementNumber = (num: number): string => {
  if (num === Infinity) {
    return '∞'
  }
  return num.toFixed(2)
}

export const formatRetirementAmount = (num: number): string => {
  if (num === Infinity) {
    return '∞'
  }
  if (!Number.isFinite(num)) {
    return '0 元'
  }
  const sign = num < 0 ? '-' : ''
  const absNum = Math.abs(num)
  if (absNum >= 100000000) {
    return `${sign}${(absNum / 100000000).toFixed(2)} 亿`
  }
  if (absNum >= 10000) {
    return `${sign}${(absNum / 10000).toFixed(2)} 万`
  }
  return `${sign}${absNum.toFixed(0)} 元`
}
