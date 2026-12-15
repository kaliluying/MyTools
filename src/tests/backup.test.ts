import { beforeEach, describe, expect, it } from 'vitest'
import { createModulesBackupPayload, importModulesBackupPayload } from '@/modules/core/backup'
import {
  loadFinancePlannerStorage,
  saveFinancePlannerStorage,
} from '@/modules/finance-planner/storage'
import { loadHealthStorage, saveHealthStorage } from '@/modules/health-calculator/storage'
import {
  loadToolPreferencesStorage,
  saveToolPreferencesStorage,
} from '@/modules/tool-preferences/storage'

describe('modules backup v2', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('exports and restores all 3 module storages cleanly', () => {
    const health = loadHealthStorage()
    health.formState.weight = 72
    saveHealthStorage(health)

    const finance = loadFinancePlannerStorage()
    finance.allocation.totalAmount = 100000
    finance.retirement.annualIncome = 25
    finance.retirement.expenses.housing = 24000
    saveFinancePlannerStorage(finance)

    saveToolPreferencesStorage({
      pinnedToolIds: ['qrcode', 'hash-calculator'],
      recentToolIds: ['finance-planner'],
    })

    const payload = createModulesBackupPayload()
    expect(payload.app).toBe('mytools')
    expect(payload.version).toBe(2)
    expect(payload.modules).toHaveLength(3)

    localStorage.clear()
    importModulesBackupPayload(payload)

    expect(loadHealthStorage().formState.weight).toBe(72)
    expect(loadFinancePlannerStorage().allocation.totalAmount).toBe(100000)
    expect(loadFinancePlannerStorage().retirement.annualIncome).toBe(25)
    expect(loadFinancePlannerStorage().retirement.expenses.housing).toBe(24000)
    expect(loadToolPreferencesStorage()).toEqual({
      pinnedToolIds: ['qrcode', 'hash-calculator'],
      recentToolIds: ['finance-planner'],
    })
  })

  it('rejects legacy v1 backups, unknown module IDs, and malformed module payloads', () => {
    expect(() => importModulesBackupPayload(null)).toThrow('备份文件格式无效')
    expect(() => importModulesBackupPayload({ app: 'other', version: 2, modules: [] })).toThrow(
      '备份文件格式无效'
    )
    expect(() =>
      importModulesBackupPayload({
        app: 'mytools',
        version: 1,
        createdAt: new Date().toISOString(),
        modules: [],
      })
    ).toThrow('备份文件格式无效')
    expect(() =>
      importModulesBackupPayload({
        app: 'mytools',
        version: 2,
        createdAt: new Date().toISOString(),
        modules: [{ moduleId: 'asset-allocation', schemaVersion: 1, data: {} }],
      })
    ).toThrow('备份文件格式无效')
    expect(() =>
      importModulesBackupPayload({
        app: 'mytools',
        version: 2,
        createdAt: new Date().toISOString(),
        modules: [{ moduleId: 'health-calculator', schemaVersion: 2, data: {} }],
      })
    ).toThrow('健康模块数据格式无效')
    expect(() =>
      importModulesBackupPayload({
        app: 'mytools',
        version: 2,
        createdAt: new Date().toISOString(),
        modules: [{ moduleId: 'finance-planner', schemaVersion: 1, data: {} }],
      })
    ).toThrow('财务规划模块数据格式无效')
    expect(() =>
      importModulesBackupPayload({
        app: 'mytools',
        version: 2,
        createdAt: new Date().toISOString(),
        modules: [{ moduleId: 'tool-preferences', schemaVersion: 1, data: { pinnedToolIds: 'bad' } }],
      })
    ).toThrow('工具偏好数据格式无效')
  })
})
