<script setup lang="ts">
  import { computed, ref } from 'vue'

  type DiffType = 'same' | 'add' | 'remove'

  interface DiffLine {
    type: DiffType
    left: string
    right: string
  }

  interface DisplayDiffLine extends DiffLine {
    leftLineNumber: number | null
    rightLineNumber: number | null
  }

  const leftText = ref('')
  const rightText = ref('')
  const diffLines = ref<DiffLine[]>([])
  const leftTextareaRef = ref<HTMLTextAreaElement | null>(null)
  const rightTextareaRef = ref<HTMLTextAreaElement | null>(null)
  const leftGutterRef = ref<HTMLElement | null>(null)
  const rightGutterRef = ref<HTMLElement | null>(null)

  const leftFileName = ref('')
  const rightFileName = ref('')

  const splitLines = (text: string): string[] => text.replace(/\r\n/g, '\n').split('\n')
  const getEditableLines = (text: string): string[] => (text === '' ? [] : splitLines(text))

  const buildDiff = (leftLines: string[], rightLines: string[]): DiffLine[] => {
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

  const compareText = () => {
    diffLines.value = buildDiff(splitLines(leftText.value), splitLines(rightText.value))
  }

  const handleLeftFileSelect = async (event: Event) => {
    const target = event.target as HTMLInputElement
    const file = target.files?.[0] ?? null
    leftFileName.value = file?.name ?? ''

    if (!file) {
      leftText.value = ''
      diffLines.value = []
      return
    }

    try {
      leftText.value = await file.text()
      diffLines.value = []
    } catch (error) {
      console.error('读取原始文件失败:', error)
    }
  }

  const handleRightFileSelect = async (event: Event) => {
    const target = event.target as HTMLInputElement
    const file = target.files?.[0] ?? null
    rightFileName.value = file?.name ?? ''

    if (!file) {
      rightText.value = ''
      diffLines.value = []
      return
    }

    try {
      rightText.value = await file.text()
      diffLines.value = []
    } catch (error) {
      console.error('读取目标文件失败:', error)
    }
  }

  const resetResult = () => {
    diffLines.value = []
  }

  const addedCount = computed(() => diffLines.value.filter((line) => line.type === 'add').length)
  const removedCount = computed(() => diffLines.value.filter((line) => line.type === 'remove').length)
  const leftInputLineNumbers = computed(() =>
    Array.from({ length: splitLines(leftText.value).length }, (_, index) => index + 1)
  )
  const rightInputLineNumbers = computed(() =>
    Array.from({ length: splitLines(rightText.value).length }, (_, index) => index + 1)
  )
  const displayDiffLines = computed<DisplayDiffLine[]>(() => {
    let leftNumber = 1
    let rightNumber = 1

    return diffLines.value.map((line) => {
      const currentLeft = line.type === 'add' ? null : leftNumber
      const currentRight = line.type === 'remove' ? null : rightNumber

      if (line.type !== 'add') {
        leftNumber += 1
      }

      if (line.type !== 'remove') {
        rightNumber += 1
      }

      return {
        ...line,
        leftLineNumber: currentLeft,
        rightLineNumber: currentRight,
      }
    })
  })

  const getInsertPosition = (target: 'left' | 'right', diffIndex: number): number => {
    return diffLines.value.slice(0, diffIndex).reduce((count, line) => {
      if (target === 'left') {
        return line.type === 'add' ? count : count + 1
      }
      return line.type === 'remove' ? count : count + 1
    }, 0)
  }

  const getSegmentRange = (diffIndex: number): { start: number; end: number } => {
    let start = diffIndex
    let end = diffIndex

    while (start > 0 && diffLines.value[start - 1].type !== 'same') {
      start -= 1
    }

    while (end < diffLines.value.length - 1 && diffLines.value[end + 1].type !== 'same') {
      end += 1
    }

    return { start, end }
  }

  const getReplaceIndexInTarget = (
    sourceType: 'add' | 'remove',
    target: 'left' | 'right',
    diffIndex: number
  ): number | null => {
    const { start, end } = getSegmentRange(diffIndex)
    const segment = displayDiffLines.value.slice(start, end + 1)

    const sourceEntries = segment
      .map((line, offset) => ({ line, index: start + offset }))
      .filter((entry) => entry.line.type === sourceType)

    const sourceRank = sourceEntries.findIndex((entry) => entry.index === diffIndex)
    if (sourceRank === -1) {
      return null
    }

    const targetType = sourceType === 'add' ? 'remove' : 'add'
    const targetEntries = segment
      .map((line, offset) => ({ line, index: start + offset }))
      .filter((entry) => entry.line.type === targetType)

    if (sourceRank >= targetEntries.length) {
      return null
    }

    const targetLine = targetEntries[sourceRank].line
    const lineNumber = target === 'left' ? targetLine.leftLineNumber : targetLine.rightLineNumber

    return lineNumber === null ? null : lineNumber - 1
  }

  const mergeLeftToRight = (line: DisplayDiffLine, diffIndex: number) => {
    if (line.type !== 'remove') {
      return
    }

    const lines = getEditableLines(rightText.value)
    const replaceIndex = getReplaceIndexInTarget('remove', 'right', diffIndex)

    if (replaceIndex !== null && replaceIndex >= 0 && replaceIndex < lines.length) {
      lines[replaceIndex] = line.left
    } else {
      lines.splice(getInsertPosition('right', diffIndex), 0, line.left)
    }

    rightText.value = lines.join('\n')
    compareText()
  }

  const mergeRightToLeft = (line: DisplayDiffLine, diffIndex: number) => {
    if (line.type !== 'add') {
      return
    }

    const lines = getEditableLines(leftText.value)
    const replaceIndex = getReplaceIndexInTarget('add', 'left', diffIndex)

    if (replaceIndex !== null && replaceIndex >= 0 && replaceIndex < lines.length) {
      lines[replaceIndex] = line.right
    } else {
      lines.splice(getInsertPosition('left', diffIndex), 0, line.right)
    }

    leftText.value = lines.join('\n')
    compareText()
  }

  const syncLeftScroll = () => {
    if (!leftTextareaRef.value || !leftGutterRef.value) return
    leftGutterRef.value.scrollTop = leftTextareaRef.value.scrollTop
  }

  const syncRightScroll = () => {
    if (!rightTextareaRef.value || !rightGutterRef.value) return
    rightGutterRef.value.scrollTop = rightTextareaRef.value.scrollTop
  }
</script>

<template>
  <div class="diff-compare-tool">
    <div class="section compare-inputs">
      <div class="panel">
        <div class="panel-title">原始文本</div>
        <div class="file-upload-wrapper">
          <input
            id="left-text-file-input"
            type="file"
            class="file-input"
            @change="handleLeftFileSelect"
          />
          <label for="left-text-file-input" class="file-label">
            {{ leftFileName || '上传文件到原始文本' }}
          </label>
        </div>
        <div class="text-editor">
          <div ref="leftGutterRef" class="line-gutter" aria-hidden="true">
            <span v-for="lineNumber in leftInputLineNumbers" :key="lineNumber" class="gutter-line">
              {{ lineNumber }}
            </span>
          </div>
          <textarea
            ref="leftTextareaRef"
            v-model="leftText"
            class="text-input"
            placeholder="输入原始文本"
            rows="10"
            @scroll="syncLeftScroll"
          ></textarea>
        </div>
      </div>
      <div class="panel">
        <div class="panel-title">目标文本</div>
        <div class="file-upload-wrapper">
          <input
            id="right-text-file-input"
            type="file"
            class="file-input"
            @change="handleRightFileSelect"
          />
          <label for="right-text-file-input" class="file-label">
            {{ rightFileName || '上传文件到目标文本' }}
          </label>
        </div>
        <div class="text-editor">
          <div ref="rightGutterRef" class="line-gutter" aria-hidden="true">
            <span v-for="lineNumber in rightInputLineNumbers" :key="lineNumber" class="gutter-line">
              {{ lineNumber }}
            </span>
          </div>
          <textarea
            ref="rightTextareaRef"
            v-model="rightText"
            class="text-input"
            placeholder="输入目标文本"
            rows="10"
            @scroll="syncRightScroll"
          ></textarea>
        </div>
      </div>
      <button
        class="compare-btn"
        :disabled="!leftText && !rightText"
        @click="compareText"
      >
        开始文本对比
      </button>
    </div>

    <div v-if="diffLines.length > 0" class="section diff-result">
      <div class="result-meta">新增 {{ addedCount }} 行，删除 {{ removedCount }} 行</div>
      <div class="diff-list">
        <div
          v-for="(line, index) in displayDiffLines"
          :key="index"
          :class="['diff-line', `diff-${line.type}`]"
        >
          <div class="left-cell">
            <span class="line-number">{{ line.leftLineNumber ?? '' }}</span>
            <span class="marker">{{ line.type === 'remove' ? '-' : line.type === 'same' ? ' ' : '' }}</span>
            <span class="line-text">{{ line.left || ' ' }}</span>
          </div>
          <div class="action-cell">
            <button
              v-if="line.type === 'remove'"
              class="merge-btn"
              @click="mergeLeftToRight(line, index)"
              title="合并到右侧"
            >
              →
            </button>
            <button
              v-else-if="line.type === 'add'"
              class="merge-btn"
              @click="mergeRightToLeft(line, index)"
              title="合并到左侧"
            >
              ←
            </button>
          </div>
          <div class="right-cell">
            <span class="line-number">{{ line.rightLineNumber ?? '' }}</span>
            <span class="marker">{{ line.type === 'add' ? '+' : line.type === 'same' ? ' ' : '' }}</span>
            <span class="line-text">{{ line.right || ' ' }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
  .diff-compare-tool {
    max-width: 1000px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .section {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .compare-inputs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }

  .panel {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .panel-title {
    font-size: 0.88rem;
    color: #94a3b8;
    letter-spacing: 0.03em;
  }

  .text-editor {
    display: flex;
    height: 260px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
  }

  .line-gutter {
    width: 3.25rem;
    height: 260px;
    flex-shrink: 0;
    padding: 0.9rem 0.5rem;
    background: rgba(255, 255, 255, 0.04);
    border-right: 1px solid rgba(255, 255, 255, 0.08);
    color: #64748b;
    text-align: right;
    font-family: 'Courier New', monospace;
    font-size: 0.9rem;
    line-height: 1.5;
    overflow-y: hidden;
    overflow-x: hidden;
    user-select: none;
  }

  .gutter-line {
    display: block;
    height: 1.35rem;
  }

  .text-input {
    width: 100%;
    height: 260px;
    border: none;
    padding: 0.9rem;
    font-family: 'Courier New', monospace;
    font-size: 0.9rem;
    line-height: 1.5;
    resize: none;
    color: #e2e8f0;
    background: transparent;
    box-sizing: border-box;
    overflow: auto;
  }

  .text-input:focus {
    outline: none;
    background: rgba(255, 255, 255, 0.12);
  }

  .file-upload-wrapper {
    position: relative;
  }

  .file-input {
    position: absolute;
    opacity: 0;
    width: 0;
    height: 0;
  }

  .file-label {
    display: block;
    border: none;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    color: #cbd5e0;
    padding: 0.95rem;
    cursor: pointer;
    text-align: center;
    word-break: break-all;
  }

  .compare-btn {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 320px;
    border: none;
    border-radius: 10px;
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: #fff;
    font-weight: 600;
    padding: 0.9rem 1.25rem;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .compare-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .diff-result {
    margin-top: 0.25rem;
  }

  .result-meta {
    color: #94a3b8;
    font-size: 0.88rem;
  }

  .diff-list {
    border-radius: 10px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  .diff-line {
    display: grid;
    grid-template-columns: 1fr 3rem 1fr;
    font-family: 'Courier New', monospace;
    font-size: 0.85rem;
  }

  .left-cell,
  .right-cell {
    display: flex;
    gap: 0.5rem;
    padding: 0.45rem 0.6rem;
    white-space: pre-wrap;
    word-break: break-word;
    min-height: 1.75rem;
  }

  .left-cell {
    border-right: 1px solid rgba(255, 255, 255, 0.08);
  }

  .action-cell {
    display: flex;
    align-items: center;
    justify-content: center;
    border-right: 1px solid rgba(255, 255, 255, 0.08);
  }

  .merge-btn {
    width: 1.8rem;
    height: 1.8rem;
    border: none;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.1);
    color: #e2e8f0;
    cursor: pointer;
    font-size: 0.95rem;
    line-height: 1;
    transition: background 0.2s ease;
  }

  .merge-btn:hover {
    background: rgba(255, 255, 255, 0.18);
  }

  .marker {
    width: 1ch;
    color: #94a3b8;
    flex-shrink: 0;
  }

  .line-number {
    width: 3ch;
    color: #64748b;
    text-align: right;
    flex-shrink: 0;
  }

  .line-text {
    flex: 1;
  }

  .diff-same {
    background: rgba(255, 255, 255, 0.03);
  }

  .diff-add {
    background: rgba(34, 197, 94, 0.15);
  }

  .diff-remove {
    background: rgba(239, 68, 68, 0.15);
  }

  @media (max-width: 768px) {
    .compare-inputs {
      grid-template-columns: 1fr;
    }

    .diff-line {
      grid-template-columns: 1fr;
    }

    .left-cell {
      border-right: none;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .action-cell {
      border-right: none;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      padding: 0.35rem 0;
    }
  }
</style>
