import { calculateAllocations } from './allocationLogic'
import { calculateAnnualExpense, validateExpenseInput, validateIncomeInput } from './retirementLogic'
import type { AssetAllocationStorageData, RetirementExpenses } from './types'

export interface AssetToRetirementSummary {
  hasData: boolean
  sourceMode: 'subcategories' | 'budget' | 'none'
  monthlyTotalAmount: number
  rawAnnualIncomeWan: number
  annualIncome: number
  incomeCapped: boolean
  annualLivingExpense: number
  annualInvestment: number
  expenses: RetirementExpenses
}

const LIVING_CATEGORY_PATTERN = /生活|开支|消费|支出|房租|日常/
const INVESTMENT_CATEGORY_PATTERN = /投资|储蓄|定投|理财/

const EXPENSE_BUCKET_MATCHERS: Array<{
  key: keyof RetirementExpenses
  pattern: RegExp
}> = [
  { key: 'housing', pattern: /房租|房贷|住房|物业|水电|燃气/ },
  { key: 'food', pattern: /餐|吃|饭|外卖|生鲜|买菜|食品|奶茶|咖啡/ },
  { key: 'medical', pattern: /医|药|医保|看病|体检|保险/ },
  { key: 'transport', pattern: /通[讯信]|话费|宽带|快递|交通|地铁|公交|油费|打车/ },
  { key: 'electronic', pattern: /游戏|电子|数码|steam/i },
  { key: 'subscription', pattern: /会员|订阅|云盘|音乐|视频|vip|gpt|claude/i },
]

const createEmptyExpenses = (): RetirementExpenses => ({
  housing: 0,
  food: 0,
  daily: 0,
  medical: 0,
  transport: 0,
  electronic: 0,
  subscription: 0,
})

const classifyExpenseBucket = (name: string): keyof RetirementExpenses => {
  for (const matcher of EXPENSE_BUCKET_MATCHERS) {
    if (matcher.pattern.test(name)) {
      return matcher.key
    }
  }
  return 'daily'
}

export const mapAssetAllocationToRetirement = (
  assetData: AssetAllocationStorageData
): AssetToRetirementSummary => {
  const monthlyTotalAmount = Number.isFinite(assetData.totalAmount)
    ? Math.max(0, assetData.totalAmount)
    : 0
  const rawAnnualIncomeWan = Math.round(((monthlyTotalAmount * 12) / 10000) * 10) / 10
  const annualIncome = validateIncomeInput(rawAnnualIncomeWan)
  const incomeCapped = rawAnnualIncomeWan > 30

  const allocations = calculateAllocations(assetData.categories, monthlyTotalAmount)

  const livingAllocations = allocations.filter((item) => LIVING_CATEGORY_PATTERN.test(item.name))
  const investmentAllocations = allocations.filter((item) =>
    INVESTMENT_CATEGORY_PATTERN.test(item.name)
  )

  const annualInvestment = Math.round(
    investmentAllocations.reduce((sum, item) => sum + Math.max(0, item.amount), 0) * 12
  )

  const expenses = createEmptyExpenses()
  const activeSubCategories = livingAllocations.flatMap((item) =>
    item.childrenAmounts.filter((child) => child.amount > 0)
  )
  const monthlyLivingBudget = livingAllocations.reduce(
    (sum, item) => sum + Math.max(0, item.amount),
    0
  )

  let sourceMode: AssetToRetirementSummary['sourceMode'] = 'none'

  if (activeSubCategories.length > 0) {
    sourceMode = 'subcategories'
    const rawBuckets = createEmptyExpenses()
    for (const child of activeSubCategories) {
      const bucket = classifyExpenseBucket(child.name)
      rawBuckets[bucket] += child.amount * 12
    }
    for (const key of Object.keys(expenses) as Array<keyof RetirementExpenses>) {
      expenses[key] = validateExpenseInput(rawBuckets[key])
    }
  } else if (monthlyLivingBudget > 0) {
    sourceMode = 'budget'
    const annualLiving = Math.round(monthlyLivingBudget * 12)
    expenses.daily = validateExpenseInput(annualLiving)
    if (annualLiving > 100000) {
      expenses.housing = validateExpenseInput(annualLiving - 100000)
    }
  }

  const annualLivingExpense = calculateAnnualExpense(expenses)
  const hasData = monthlyTotalAmount > 0 || annualLivingExpense > 0

  return {
    hasData,
    sourceMode,
    monthlyTotalAmount,
    rawAnnualIncomeWan,
    annualIncome,
    incomeCapped,
    annualLivingExpense,
    annualInvestment,
    expenses,
  }
}
