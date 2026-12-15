import { describe, expect, it } from 'vitest'
import { buildDiff, isDiffTooLarge, splitLines } from '@/utils/textDiff'

describe('textDiff', () => {
  it('normalizes CRLF and builds line-by-line diff', () => {
    const diff = buildDiff(splitLines('a\r\nb\r\nc'), splitLines('a\nd\nc'))
    expect(diff).toEqual([
      { type: 'same', left: 'a', right: 'a' },
      { type: 'add', left: '', right: 'd' },
      { type: 'remove', left: 'b', right: '' },
      { type: 'same', left: 'c', right: 'c' },
    ])
  })

  it('guards against oversized diff matrices', () => {
    const bigLeft = Array.from({ length: 2500 }, (_, i) => `line-${i}`)
    const bigRight = Array.from({ length: 2500 }, (_, i) => `line-${i}`)

    expect(isDiffTooLarge(bigLeft, bigRight)).toBe(true)
    expect(() => buildDiff(bigLeft, bigRight)).toThrow('文本行数过多，超出对比上限')
  })
})
