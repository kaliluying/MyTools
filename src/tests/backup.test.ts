import { beforeEach, describe, expect, it } from 'vitest'
import { createModulesBackupPayload, importModulesBackupPayload } from '@/modules/core/backup'
import { loadAssetAllocationStorage, saveAssetAllocationStorage } from '@/modules/asset-allocation/storage'
import { loadHealthStorage, saveHealthStorage } from '@/modules/health-calculator/storage'
import { loadRetirementStorage, saveRetirementStorage } from '@/modules/retirement-calculator/storage'
import {
  loadToolPreferencesStorage,
  saveToolPreferencesStorage,
} from '@/modules/tool-preferences/storage'

describe('modules backup', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('exports and restores all 4 module storages cleanly', () => {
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

    saveToolPreferencesStorage({
      pinnedToolIds: ['qrcode', 'hash-calculator'],
      recentToolIds: ['asset-allocation'],
    })

    const payload = createModulesBackupPayload()
    expect(payload.app).toBe('mytools')
    expect(payload.version).toBe(1)
    expect(payload.modules).toHaveLength(4)

    localStorage.clear()
    importModulesBackupPayload(payload)

    expect(loadHealthStorage().formState.weight).toBe(72)
    expect(loadAssetAllocationStorage().totalAmount).toBe(100000)
    expect(loadRetirementStorage().annualIncome).toBe(25)
    expect(loadRetirementStorage().expenses.housing).toBe(24000)
    expect(loadToolPreferencesStorage()).toEqual({
      pinnedToolIds: ['qrcode', 'hash-calculator'],
      recentToolIds: ['asset-allocation'],
    })
  })

  it('stays backward compatible with legacy 3-module v1 backup payloads', () => {
    const health = loadHealthStorage()
    health.formState.weight = 68

    const asset = loadAssetAllocationStorage()
    asset.totalAmount = 50000

    const retirement = loadRetirementStorage()
    retirement.annualIncome = 18

    importModulesBackupPayload({
      app: 'mytools',
      version: 1,
      createdAt: new Date().toISOString(),
      modules: [
        { moduleId: 'health-calculator', schemaVersion: 2, data: health },
        { moduleId: 'asset-allocation', schemaVersion: 1, data: asset },
        { moduleId: 'retirement-calculator', schemaVersion: 1, data: retirement },
      ],
    })

    expect(loadHealthStorage().formState.weight).toBe(68)
    expect(loadAssetAllocationStorage().totalAmount).toBe(50000)
    expect(loadRetirementStorage().annualIncome).toBe(18)
    expect(loadToolPreferencesStorage()).toEqual({
      pinnedToolIds: [],
      recentToolIds: [],
    })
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
    expect(() =>
      importModulesBackupPayload({
        app: 'mytools',
        version: 1,
        createdAt: new Date().toISOString(),
        modules: [{ moduleId: 'tool-preferences', schemaVersion: 1, data: { pinnedToolIds: 'bad' } }],
      })
    ).toThrow('工具偏好数据格式无效')
  })
})
