import { loadVersionedStorage, saveVersionedStorage } from '@/modules/core/persistence'
import { getModuleDefinition } from '@/modules/registry'
import type { ToolPreferencesStorageData } from './types'

export const MAX_RECENT_TOOLS = 4

const moduleDefinition = getModuleDefinition('tool-preferences')

const createDefaultPreferences = (): ToolPreferencesStorageData => ({
  pinnedToolIds: [],
  recentToolIds: [],
})

const normalizeIdList = (value: unknown, limit?: number): string[] => {
  if (!Array.isArray(value)) {
    return []
  }

  const seen = new Set<string>()
  const result: string[] = []

  for (const item of value) {
    if (typeof item !== 'string') {
      continue
    }
    const trimmed = item.trim()
    if (!trimmed || seen.has(trimmed)) {
      continue
    }
    seen.add(trimmed)
    result.push(trimmed)
    if (limit !== undefined && result.length >= limit) {
      break
    }
  }

  return result
}

export const normalizeToolPreferencesData = (value: unknown): ToolPreferencesStorageData => {
  if (!value || typeof value !== 'object') {
    return createDefaultPreferences()
  }

  const candidate = value as Record<string, unknown>
  return {
    pinnedToolIds: normalizeIdList(candidate.pinnedToolIds),
    recentToolIds: normalizeIdList(candidate.recentToolIds, MAX_RECENT_TOOLS),
  }
}

export const loadToolPreferencesStorage = (): ToolPreferencesStorageData => {
  const loaded = loadVersionedStorage<ToolPreferencesStorageData>({
    key: moduleDefinition.storageKey,
    currentVersion: moduleDefinition.schemaVersion,
    defaultValue: createDefaultPreferences(),
    migrations: {
      1: normalizeToolPreferencesData,
    },
  })

  return normalizeToolPreferencesData(loaded)
}

export const saveToolPreferencesStorage = (data: ToolPreferencesStorageData): void => {
  saveVersionedStorage(
    moduleDefinition.storageKey,
    moduleDefinition.schemaVersion,
    normalizeToolPreferencesData(data)
  )
}

export const togglePinnedTool = (toolId: string): ToolPreferencesStorageData => {
  const current = loadToolPreferencesStorage()
  const trimmed = toolId.trim()
  if (!trimmed) {
    return current
  }
  const exists = current.pinnedToolIds.includes(trimmed)
  const pinnedToolIds = exists
    ? current.pinnedToolIds.filter((id) => id !== trimmed)
    : [trimmed, ...current.pinnedToolIds]

  const updated: ToolPreferencesStorageData = {
    pinnedToolIds,
    recentToolIds: current.recentToolIds,
  }
  saveToolPreferencesStorage(updated)
  return updated
}

export const recordRecentTool = (toolId: string): ToolPreferencesStorageData => {
  const current = loadToolPreferencesStorage()
  const trimmed = toolId.trim()
  if (!trimmed) {
    return current
  }

  const recentToolIds = [trimmed, ...current.recentToolIds.filter((id) => id !== trimmed)].slice(
    0,
    MAX_RECENT_TOOLS
  )

  const updated: ToolPreferencesStorageData = {
    pinnedToolIds: current.pinnedToolIds,
    recentToolIds,
  }
  saveToolPreferencesStorage(updated)
  return updated
}
