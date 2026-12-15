import { describe, expect, it } from 'vitest'
import { resolveIcon } from '@/utils/iconResolver'

describe('resolveIcon', () => {
  it('returns empty string for missing or unknown icons', () => {
    expect(resolveIcon()).toBe('')
    expect(resolveIcon('')).toBe('')
    expect(resolveIcon('not-found-icon.png')).toBe('')
  })

  it('resolves filename and source path to bundled icon asset', () => {
    const byName = resolveIcon('vscode.webp')
    const byPath = resolveIcon('/src/assets/icons/vscode.webp')

    expect(byName).toBeTruthy()
    expect(byPath).toBe(byName)
  })

  it('passes through external http(s) URLs', () => {
    expect(resolveIcon('https://example.com/icon.png')).toBe('https://example.com/icon.png')
  })
})
