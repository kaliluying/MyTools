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
