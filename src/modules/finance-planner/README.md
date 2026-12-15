# Finance Planner Module

- Module ID: `finance-planner`
- Storage key: `module:finance-planner`
- Schema version: `1`

## Persisted Shape

```ts
interface FinancePlannerStorageData {
  allocation: {
    totalAmount: number
    categories: Category[]
    categoryNextId: number
    subCategoryNextId: number
  }
  retirement: {
    expenses: RetirementExpenses
    returnRate: number
    withdrawalRate: number
    annualIncome: number
  }
}
```
