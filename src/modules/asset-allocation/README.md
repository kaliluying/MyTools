# Asset Allocation Module

## Purpose

Persist allocation plan data with schema versioning and safe normalization.

## Storage

- Module ID: `asset-allocation`
- Storage key: `module:asset-allocation`
- Current schema version: `1`

## Data shape

```ts
interface AssetAllocationStorageData {
  totalAmount: number
  categories: Category[]
  categoryNextId: number
  subCategoryNextId: number
}
```

## Migration policy

- Versioned payload uses `{ schemaVersion, data }` envelope.
- Legacy key `asset-allocation-data` is auto-migrated on load.
- Invalid or missing fields are normalized to safe defaults.
