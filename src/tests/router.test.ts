import { describe, expect, it } from 'vitest'
import { resolveDocumentTitle } from '@/router'

describe('router document title', () => {
  it('returns tool-specific title for valid tool detail route', () => {
    expect(resolveDocumentTitle('tool-detail', 'hash-calculator')).toBe('Hash 计算器 - 我的工具集')
    expect(resolveDocumentTitle('tool-detail', 'finance-planner')).toBe('财务规划 - 我的工具集')
    expect(resolveDocumentTitle('tool-detail', 'ffmpeg')).toBe('音视频处理 - 我的工具集')
    expect(resolveDocumentTitle('tool-detail', 'image-processor')).toBe('图片处理 - 我的工具集')
  })

  it('falls back to default title for home and unknown routes', () => {
    expect(resolveDocumentTitle('home')).toBe('我的工具集 - 实用的在线工具集合')
    expect(resolveDocumentTitle('tool-detail', 'non-existent')).toBe(
      '我的工具集 - 实用的在线工具集合',
    )
    expect(resolveDocumentTitle(undefined)).toBe('我的工具集 - 实用的在线工具集合')
  })
})
