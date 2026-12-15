import { beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_RECENT_TOOLS,
  loadToolPreferencesStorage,
  recordRecentTool,
  saveToolPreferencesStorage,
  togglePinnedTool,
} from '@/modules/tool-preferences/storage'

describe('tool-preferences storage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('returns empty defaults and tolerates malformed storage payloads', () => {
    expect(loadToolPreferencesStorage()).toEqual({
      pinnedToolIds: [],
      recentToolIds: [],
    })

    localStorage.setItem('module:tool-preferences', '{broken-json')
    expect(loadToolPreferencesStorage()).toEqual({
      pinnedToolIds: [],
      recentToolIds: [],
    })

    localStorage.setItem(
      'module:tool-preferences',
      JSON.stringify({
        schemaVersion: 1,
        data: {
          pinnedToolIds: ['qrcode', 123, 'qrcode', ''],
          recentToolIds: ['a', 'b', 'c', 'd', 'e', 'b'],
        },
      })
    )
    expect(loadToolPreferencesStorage()).toEqual({
      pinnedToolIds: ['qrcode'],
      recentToolIds: ['a', 'b', 'c', 'd'],
    })
  })

  it('toggles pinned tools persistently without duplicates', () => {
    expect(togglePinnedTool('qrcode').pinnedToolIds).toEqual(['qrcode'])
    expect(togglePinnedTool('hash-calculator').pinnedToolIds).toEqual([
      'hash-calculator',
      'qrcode',
    ])
    expect(togglePinnedTool('qrcode').pinnedToolIds).toEqual(['hash-calculator'])
  })

  it('records recent tools in MRU order capped at MAX_RECENT_TOOLS', () => {
    saveToolPreferencesStorage({
      pinnedToolIds: ['qrcode'],
      recentToolIds: [],
    })

    recordRecentTool('ffmpeg')
    recordRecentTool('qrcode')
    recordRecentTool('hash-calculator')
    recordRecentTool('diff-compare')
    recordRecentTool('asset-allocation')
    const latest = recordRecentTool('qrcode')

    expect(latest.pinnedToolIds).toEqual(['qrcode'])
    expect(latest.recentToolIds).toHaveLength(MAX_RECENT_TOOLS)
    expect(latest.recentToolIds).toEqual([
      'qrcode',
      'asset-allocation',
      'diff-compare',
      'hash-calculator',
    ])
  })
})
