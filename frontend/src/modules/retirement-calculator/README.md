# Retirement Calculator Module

## Purpose

Persist retirement calculator inputs for long-term use and backup interoperability.

## Storage

- Module ID: `retirement-calculator`
- Storage key: `module:retirement-calculator`
- Current schema version: `1`

## Data shape

```ts
interface RetirementStorageData {
  expenses: {
    housing: number
    food: number
    daily: number
    medical: number
    transport: number
    electronic: number
    subscription: number
  }
  returnRate: number
  withdrawalRate: number
  annualIncome: number
}
```
