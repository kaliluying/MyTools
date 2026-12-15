import { beforeEach, describe, expect, it } from 'vitest'
import { createModulesBackupPayload, importModulesBackupPayload } from '@/modules/core/backup'
import { loadAssetAllocationStorage, saveAssetAllocationStorage } from '@/modules/asset-allocation/storage'
import { loadHealthStorage, saveHealthStorage } from '@/modules/health-calculator/storage'
import { loadRetirementStorage, saveRetirementStorage } from '@/modules/retirement-calculator/storage'

describe('modules backup', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('exports and restores all module storages cleanly', () => {
    const health = loadHealthStorage()
    health.formState.weight = 72
    saveHealthStorage(health)

    const asset = loadAssetAllocationStorage()
    asset.totalAmount = 100000
    saveAssetAllocationStorage(asset)

    const retirement = loadRetirementStorage()
    retirement.annualIncome = 25
    retirement.expenses.housing = 24000
    saveRetirementStorage(retirement)

    const payload = createModulesBackupPayload()
    expect(payload.app).toBe('mytools')
    expect(payload.version).toBe(1)
    expect(payload.modules).toHaveLength(3)

    localStorage.clear()
    importModulesBackupPayload(payload)

    expect(loadHealthStorage().formState.weight).toBe(72)
    expect(loadAssetAllocationStorage().totalAmount).toBe(100000)
    expect(loadRetirementStorage().annualIncome).toBe(25)
    expect(loadRetirementStorage().expenses.housing).toBe(24000)
  })

  it('rejects invalid backup payloads without corrupting storage', () => {
    expect(() => importModulesBackupPayload(null)).toThrow('备份文件格式无效')
    expect(() => importModulesBackupPayload({ app: 'other', version: 1, modules: [] })).toThrow(
      '备份文件格式无效'
    )
    expect(() =>
      importModulesBackupPayload({
        app: 'mytools',
        version: 1,
        createdAt: new Date().toISOString(),
        modules: [{ moduleId: 'health-calculator', schemaVersion: 2, data: {} }],
      })
    ).toThrow('健康模块数据格式无效')
  })
})
