export type DiffType = 'same' | 'add' | 'remove'

export interface DiffLine {
  type: DiffType
  left: string
  right: string
}

export const MAX_DIFF_MATRIX_CELLS = 4_000_000

export const splitLines = (text: string): string[] => text.replace(/\r\n/g, '\n').split('\n')

export const isDiffTooLarge = (leftLines: string[], rightLines: string[]): boolean =>
  leftLines.length * rightLines.length > MAX_DIFF_MATRIX_CELLS

export const buildDiff = (leftLines: string[], rightLines: string[]): DiffLine[] => {
  if (isDiffTooLarge(leftLines, rightLines)) {
    throw new Error('文本行数过多，超出对比上限')
  }

  const m = leftLines.length
  const n = rightLines.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      if (leftLines[i - 1] === rightLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1])
      }
    }
  }

  const result: DiffLine[] = []
  let i = m
  let j = n

  while (i > 0 && j > 0) {
    if (leftLines[i - 1] === rightLines[j - 1]) {
      result.push({
        type: 'same',
        left: leftLines[i - 1],
        right: rightLines[j - 1],
      })
      i -= 1
      j -= 1
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      result.push({
        type: 'remove',
        left: leftLines[i - 1],
        right: '',
      })
      i -= 1
    } else {
      result.push({
        type: 'add',
        left: '',
        right: rightLines[j - 1],
      })
      j -= 1
    }
  }

  while (i > 0) {
    result.push({
      type: 'remove',
      left: leftLines[i - 1],
      right: '',
    })
    i -= 1
  }

  while (j > 0) {
    result.push({
      type: 'add',
      left: '',
      right: rightLines[j - 1],
    })
    j -= 1
  }

  return result.reverse()
}
