<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useMessage } from 'naive-ui'
import { prefersReducedMotion } from '@/utils/motion'
import {
  IMAGE_OUTPUT_FORMATS,
  compressImageToTargetSize,
  compressImageWithQuality,
  convertSizeToBytes,
  encodeCanvasToBlob,
  getImageExtensionFromMime,
  loadImageFromFile,
  type ImageOutputFormat,
  type ImageProcessMode,
  type SizeUnit,
} from '@/utils/imageProcessor'
import { buildOutputFilename, calculateCompressionStats, formatFileSize } from '@/utils/mediaFormat'

interface TargetPreset {
  label: string
  value: number
  unit: SizeUnit
}

interface ProcessedImageResult {
  blob: Blob
  size: number
  width: number
  height: number
  quality: number
  requestedMimeType: ImageOutputFormat
  actualMimeType: string
  actualExtension: string
  mode: ImageProcessMode
  reachedTarget: boolean
  downscaled: boolean
  resized: boolean
  attempts: number
}

const TARGET_PRESETS: TargetPreset[] = [
  { label: '50 KB', value: 50, unit: 'KB' },
  { label: '100 KB', value: 100, unit: 'KB' },
  { label: '200 KB', value: 200, unit: 'KB' },
  { label: '500 KB', value: 500, unit: 'KB' },
  { label: '1 MB', value: 1, unit: 'MB' },
  { label: '2 MB', value: 2, unit: 'MB' },
]

const message = useMessage()

// 输入与源文件状态
const fileInputRef = ref<HTMLInputElement | null>(null)
const sourceFile = shallowRef<File | null>(null)
const sourceImage = shallowRef<HTMLImageElement | null>(null)
const sourceWidth = ref(0)
const sourceHeight = ref(0)
const sourcePreviewUrl = ref('')
const isDragging = ref(false)

// 处理参数状态
const processMode = ref<ImageProcessMode>('target-size')
const targetSizeValue = ref(200)
const targetSizeUnit = ref<SizeUnit>('KB')
const allowDownscale = ref(true)
const manualQuality = ref(80)
const outputFormat = ref<ImageOutputFormat>('image/webp')
const maxWidthInput = ref<number | ''>('')
const maxHeightInput = ref<number | ''>('')
const jpegBackgroundColor = ref('#ffffff')

// 处理过程与结果状态
const resultSectionRef = ref<HTMLElement | null>(null)
const isProcessing = ref(false)
const hasDirtyParams = ref(false)
const result = shallowRef<ProcessedImageResult | null>(null)
const outputPreviewUrl = ref('')
let processToken = 0

const revokeSourcePreview = () => {
  if (sourcePreviewUrl.value) {
    URL.revokeObjectURL(sourcePreviewUrl.value)
    sourcePreviewUrl.value = ''
  }
}

const revokeOutputPreview = () => {
  if (outputPreviewUrl.value) {
    URL.revokeObjectURL(outputPreviewUrl.value)
    outputPreviewUrl.value = ''
  }
}

const parseOptionalPositiveInt = (val: number | string | null | undefined): number | undefined => {
  if (val === '' || val === null || val === undefined) {
    return undefined
  }
  const num = Number(val)
  if (!Number.isFinite(num) || num <= 0) {
    return undefined
  }
  return Math.round(num)
}

const targetBytes = computed(() => convertSizeToBytes(targetSizeValue.value, targetSizeUnit.value))

const resultStats = computed(() => {
  if (!sourceFile.value || !result.value) return null
  return calculateCompressionStats(sourceFile.value.size, result.value.size)
})

const outputFilename = computed(() => {
  if (!sourceFile.value || !result.value) return 'compressed-image.webp'
  return buildOutputFilename(sourceFile.value.name, 'compressed', result.value.actualExtension)
})

const formatFallbackDetected = computed(() => {
  if (!result.value || !result.value.actualMimeType) return false
  return result.value.actualMimeType !== result.value.requestedMimeType
})

const statusSummaryLabel = computed(() => {
  if (!result.value) return ''
  const isLossy = IMAGE_OUTPUT_FORMATS[result.value.requestedMimeType].lossy
  const qualityPart = isLossy ? `质量 ${Math.round(result.value.quality * 100)}%` : 'PNG 无损'

  if (result.value.mode === 'manual') {
    return result.value.resized ? `已缩放 · ${qualityPart}` : `原尺寸 · ${qualityPart}`
  }

  if (result.value.reachedTarget) {
    return result.value.downscaled ? `已达标 · 已缩图 · ${qualityPart}` : `已达标 · ${qualityPart}`
  }
  return `未达标 · 已尝试最小体积（${qualityPart}）`
})

watch(
  [
    processMode,
    targetSizeValue,
    targetSizeUnit,
    allowDownscale,
    manualQuality,
    outputFormat,
    maxWidthInput,
    maxHeightInput,
    jpegBackgroundColor,
  ],
  () => {
    if (result.value) {
      hasDirtyParams.value = true
    }
  },
)

const runCompression = async () => {
  if (!sourceImage.value || !sourceFile.value) {
    message.warning('请先选择一张图片')
    return
  }
  if (processMode.value === 'target-size' && targetBytes.value <= 0) {
    message.warning('请输入大于 0 的目标文件大小')
    return
  }

  const token = ++processToken
  const img = sourceImage.value
  const width = sourceWidth.value
  const height = sourceHeight.value
  const format = outputFormat.value
  const maxWidth = parseOptionalPositiveInt(maxWidthInput.value)
  const maxHeight = parseOptionalPositiveInt(maxHeightInput.value)
  const bgColor = jpegBackgroundColor.value || '#ffffff'

  isProcessing.value = true

  try {
    const encoder = (params: {
      width: number
      height: number
      mimeType: ImageOutputFormat
      quality: number
    }) =>
      encodeCanvasToBlob(img, {
        ...params,
        backgroundColor: bgColor,
      })

    if (processMode.value === 'target-size') {
      const compressed = await compressImageToTargetSize(
        {
          originalWidth: width,
          originalHeight: height,
          targetBytes: targetBytes.value,
          mimeType: format,
          maxWidth,
          maxHeight,
          allowDownscale: allowDownscale.value,
        },
        encoder,
      )

      if (token !== processToken) return

      const actualMime = compressed.blob.type || format
      const actualExt = getImageExtensionFromMime(actualMime)
      revokeOutputPreview()
      outputPreviewUrl.value = URL.createObjectURL(compressed.blob)

      result.value = {
        blob: compressed.blob,
        size: compressed.size,
        width: compressed.width,
        height: compressed.height,
        quality: compressed.quality,
        requestedMimeType: format,
        actualMimeType: actualMime,
        actualExtension: actualExt,
        mode: 'target-size',
        reachedTarget: compressed.reachedTarget,
        downscaled: compressed.downscaled,
        resized: compressed.resized,
        attempts: compressed.attempts,
      }
      hasDirtyParams.value = false
    } else {
      const compressed = await compressImageWithQuality(
        {
          originalWidth: width,
          originalHeight: height,
          mimeType: format,
          quality: manualQuality.value / 100,
          maxWidth,
          maxHeight,
        },
        encoder,
      )

      if (token !== processToken) return

      const actualMime = compressed.blob.type || format
      const actualExt = getImageExtensionFromMime(actualMime)
      revokeOutputPreview()
      outputPreviewUrl.value = URL.createObjectURL(compressed.blob)

      result.value = {
        blob: compressed.blob,
        size: compressed.size,
        width: compressed.width,
        height: compressed.height,
        quality: compressed.quality,
        requestedMimeType: format,
        actualMimeType: actualMime,
        actualExtension: actualExt,
        mode: 'manual',
        reachedTarget: true,
        downscaled: false,
        resized: compressed.resized,
        attempts: 1,
      }
      hasDirtyParams.value = false
    }
  } catch (error) {
    if (token !== processToken) return
    console.error('图片压缩失败:', error)
    const detail = error instanceof Error ? error.message : '图片处理失败，请重试'
    message.error(detail)
  } finally {
    if (token === processToken) {
      isProcessing.value = false
    }
  }
}

const importImageFile = async (file: File) => {
  if (!file.type.startsWith('image/')) {
    message.warning('请选择有效的图片文件（PNG / JPEG / WebP 等）')
    return
  }

  const token = ++processToken
  try {
    const loaded = await loadImageFromFile(file)
    if (token !== processToken) return

    revokeSourcePreview()
    revokeOutputPreview()

    sourceFile.value = file
    sourceImage.value = loaded.image
    sourceWidth.value = loaded.width
    sourceHeight.value = loaded.height
    sourcePreviewUrl.value = URL.createObjectURL(file)
    result.value = null
    hasDirtyParams.value = false

    await runCompression()
  } catch (error) {
    if (token !== processToken) return
    const detail = error instanceof Error ? error.message : '图片读取失败，请更换文件重试'
    message.error(detail)
  }
}

const handleFileChange = (event: Event) => {
  const target = event.target as HTMLInputElement
  if (target.files?.[0]) {
    void importImageFile(target.files[0])
  }
}

const handleDrop = (event: DragEvent) => {
  isDragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) {
    void importImageFile(file)
  }
}

const handlePaste = (event: ClipboardEvent) => {
  const items = event.clipboardData?.items
  if (!items) return

  for (const item of Array.from(items)) {
    if (item.type.startsWith('image/')) {
      const blob = item.getAsFile()
      if (blob) {
        const ext = getImageExtensionFromMime(blob.type)
        const namedFile = blob.name
          ? blob
          : new File([blob], `clipboard-image.${ext}`, { type: blob.type })
        void importImageFile(namedFile)
        message.info('已从剪贴板导入图片')
        return
      }
    }
  }
}

const applyTargetPreset = (preset: TargetPreset) => {
  targetSizeValue.value = preset.value
  targetSizeUnit.value = preset.unit
  if (sourceImage.value) {
    void runCompression()
  }
}

const handleFormatChange = () => {
  if (sourceImage.value) {
    void runCompression()
  }
}

const applyJpegBackgroundColor = (color: string) => {
  jpegBackgroundColor.value = color
  if (sourceImage.value) {
    void runCompression()
  }
}

const handleActionRecompress = async () => {
  await runCompression()
  await nextTick()
  if (resultSectionRef.value) {
    resultSectionRef.value.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'nearest',
    })
  }
}

const isPresetActive = (preset: TargetPreset): boolean => {
  return targetSizeValue.value === preset.value && targetSizeUnit.value === preset.unit
}

const downloadOutput = () => {
  if (!result.value) return
  const url = URL.createObjectURL(result.value.blob)
  const a = document.createElement('a')
  a.href = url
  a.download = outputFilename.value
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

const reset = () => {
  processToken += 1
  sourceFile.value = null
  sourceImage.value = null
  sourceWidth.value = 0
  sourceHeight.value = 0
  result.value = null
  hasDirtyParams.value = false
  isProcessing.value = false
  revokeSourcePreview()
  revokeOutputPreview()
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

onMounted(() => {
  window.addEventListener('paste', handlePaste)
})

onUnmounted(() => {
  window.removeEventListener('paste', handlePaste)
  processToken += 1
  revokeSourcePreview()
  revokeOutputPreview()
})
</script>

<template>
  <div class="image-tool">
    <!-- 模式切换 Tab -->
    <div class="mode-tabs" role="tablist" aria-label="图片处理模式">
      <button
        id="tab-target-size"
        type="button"
        role="tab"
        class="mode-tab-btn"
        :class="{ active: processMode === 'target-size' }"
        :aria-selected="processMode === 'target-size'"
        @click="processMode = 'target-size'"
      >
        🎯 压缩到指定大小
      </button>
      <button
        id="tab-manual"
        type="button"
        role="tab"
        class="mode-tab-btn"
        :class="{ active: processMode === 'manual' }"
        :aria-selected="processMode === 'manual'"
        @click="processMode = 'manual'"
      >
        🎚️ 自定义质量与尺寸
      </button>
    </div>

    <!-- 上传区 -->
    <div
      class="dropzone-wrapper"
      @dragover.prevent="isDragging = true"
      @dragleave="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <input
        ref="fileInputRef"
        id="image-file-input"
        type="file"
        accept="image/*"
        class="file-input"
        @change="handleFileChange"
      />
      <label for="image-file-input" class="dropzone" :class="{ 'drag-active': isDragging }">
        <span class="dropzone-icon">🖼️</span>
        <div class="dropzone-content">
          <strong v-if="sourceFile">{{ sourceFile.name }}</strong>
          <strong v-else>点击选择、拖拽图片到此处，或直接 Ctrl+V / Cmd+V 粘贴截图</strong>
          <span v-if="sourceFile" class="dropzone-meta">
            原始体积：{{ formatFileSize(sourceFile.size) }} · 分辨率：{{ sourceWidth }}×{{
              sourceHeight
            }}
            · 点击可更换图片
          </span>
          <span v-else class="dropzone-meta">
            支持 JPEG、PNG、WebP、AVIF 等常见图片格式，纯浏览器本地处理不上传服务器
          </span>
        </div>
      </label>
    </div>

    <!-- 参数配置区 -->
    <div class="config-card">
      <div class="config-grid">
        <template v-if="processMode === 'target-size'">
          <div class="control-group">
            <span class="control-label">目标文件大小</span>
            <div class="target-row">
              <input
                v-model.number="targetSizeValue"
                type="number"
                min="1"
                max="102400"
                step="1"
                class="glass-input size-input"
              />
              <select v-model="targetSizeUnit" class="glass-select unit-select">
                <option value="KB">KB</option>
                <option value="MB">MB</option>
              </select>

              <div class="quick-chips">
                <button
                  v-for="preset in TARGET_PRESETS"
                  :key="preset.label"
                  type="button"
                  class="chip-btn"
                  :class="{ active: isPresetActive(preset) }"
                  @click="applyTargetPreset(preset)"
                >
                  {{ preset.label }}
                </button>
              </div>
            </div>
          </div>

          <label class="checkbox-row">
            <input v-model="allowDownscale" type="checkbox" />
            <span>当画质降到下限仍超出目标体积时，自动等比缩小图片分辨率</span>
          </label>
        </template>

        <template v-else>
          <div class="control-group">
            <div class="label-row">
              <span class="control-label">压缩质量</span>
              <span class="quality-badge">
                {{
                  IMAGE_OUTPUT_FORMATS[outputFormat].lossy
                    ? `${manualQuality}%`
                    : 'PNG 无损（忽略质量参数）'
                }}
              </span>
            </div>
            <input
              v-model.number="manualQuality"
              type="range"
              min="10"
              max="100"
              step="1"
              class="range-slider"
              :disabled="!IMAGE_OUTPUT_FORMATS[outputFormat].lossy"
            />
          </div>
        </template>

        <div class="settings-two-col">
          <div class="control-group">
            <span class="control-label">输出格式</span>
            <select v-model="outputFormat" class="glass-select" @change="handleFormatChange">
              <option v-for="(cfg, mime) in IMAGE_OUTPUT_FORMATS" :key="mime" :value="mime">
                {{ cfg.label }}
              </option>
            </select>
          </div>

          <div class="control-group">
            <span class="control-label">最大宽高限制（px，留空表示不限制，仅缩小不放大）</span>
            <div class="dimension-inputs">
              <input
                v-model.number="maxWidthInput"
                type="number"
                min="1"
                placeholder="最大宽度"
                class="glass-input"
              />
              <span class="dim-sep">×</span>
              <input
                v-model.number="maxHeightInput"
                type="number"
                min="1"
                placeholder="最大高度"
                class="glass-input"
              />
            </div>
          </div>
        </div>

        <div v-if="outputFormat === 'image/jpeg'" class="bg-color-row">
          <span class="control-label">透明区域填充底色（JPEG 不支持透明通道）：</span>
          <div class="color-controls">
            <input v-model="jpegBackgroundColor" type="color" class="color-picker" />
            <button
              type="button"
              class="chip-btn"
              :class="{ active: jpegBackgroundColor.toLowerCase() === '#ffffff' }"
              @click="applyJpegBackgroundColor('#ffffff')"
            >
              纯白 #FFFFFF
            </button>
            <button
              type="button"
              class="chip-btn"
              :class="{ active: jpegBackgroundColor.toLowerCase() === '#000000' }"
              @click="applyJpegBackgroundColor('#000000')"
            >
              纯黑 #000000
            </button>
          </div>
        </div>

        <p v-if="processMode === 'target-size' && outputFormat === 'image/png'" class="info-banner">
          ℹ️ PNG
          为无损格式，浏览器不支持按质量有损压缩，将通过自动等比缩小分辨率来逼近目标大小；若希望保持原分辨率，推荐选择
          WebP 或 JPEG。
        </p>
      </div>
    </div>

    <!-- 操作按钮 -->
    <div class="action-row">
      <button
        type="button"
        class="primary-btn"
        :disabled="!sourceFile || isProcessing"
        @click="handleActionRecompress"
      >
        {{ isProcessing ? '正在处理...' : result ? '重新压缩' : '开始压缩' }}
      </button>
      <button type="button" class="secondary-btn" :disabled="!sourceFile && !result" @click="reset">
        重置
      </button>
      <span v-if="hasDirtyParams && result && !isProcessing" class="dirty-hint">
        参数已调整，点击「重新压缩」应用新设置
      </span>
    </div>

    <!-- 处理结果与对比 -->
    <div v-if="result && sourceFile" ref="resultSectionRef" class="result-section">
      <div class="summary-chips">
        <div class="summary-chip">
          <span class="chip-label">原始大小 / 尺寸</span>
          <span class="chip-value">{{ formatFileSize(sourceFile.size) }}</span>
          <span class="chip-sub">{{ sourceWidth }}×{{ sourceHeight }}</span>
        </div>
        <div class="summary-chip">
          <span class="chip-label">处理后大小 / 尺寸</span>
          <span class="chip-value">{{ formatFileSize(result.size) }}</span>
          <span class="chip-sub">{{ result.width }}×{{ result.height }}</span>
        </div>
        <div v-if="resultStats" class="summary-chip">
          <span class="chip-label">体积变化</span>
          <span class="chip-value" :class="{ highlight: resultStats.isSmaller }">
            {{
              resultStats.isSmaller
                ? `减少 ${resultStats.savedPercent}%`
                : `增加 ${Math.abs(resultStats.savedPercent)}%`
            }}
          </span>
          <span class="chip-sub">
            {{
              resultStats.isSmaller
                ? `节省 ${formatFileSize(resultStats.savedBytes)}`
                : `体积超出 ${formatFileSize(Math.abs(resultStats.savedBytes))}`
            }}
          </span>
        </div>
        <div class="summary-chip">
          <span class="chip-label">压缩结果</span>
          <span class="chip-value" :class="{ highlight: result.reachedTarget }">
            {{ result.actualExtension.toUpperCase() }} · {{ result.attempts }} 次尝试
          </span>
          <span class="chip-sub">{{ statusSummaryLabel }}</span>
        </div>
      </div>

      <div v-if="result.mode === 'target-size' && !result.reachedTarget" class="warn-banner">
        ⚠️ 已尽最大努力压缩至
        {{ formatFileSize(result.size) }}，仍略高于目标值（{{
          formatFileSize(targetBytes)
        }}）。可尝试放宽目标大小、切换为 WebP 格式或开启“自动缩小分辨率”。
      </div>

      <div v-if="resultStats && !resultStats.isSmaller" class="warn-banner">
        💡 当前配置输出体积高于原图（通常出现在转为无损 PNG 或高质量编码时），建议切换为 WebP
        或调低质量。
      </div>

      <div v-if="formatFallbackDetected" class="info-banner">
        ℹ️ 当前浏览器环境不支持导出 {{ result.requestedMimeType }}，已自动回退为
        {{ result.actualMimeType }}。
      </div>

      <div class="preview-grid">
        <div class="preview-card">
          <div class="preview-header">
            <span>原图预览</span>
            <span class="preview-meta">
              {{ formatFileSize(sourceFile.size) }} · {{ sourceWidth }}×{{ sourceHeight }}
            </span>
          </div>
          <div class="preview-stage checkerboard">
            <img :src="sourcePreviewUrl" alt="原图预览" />
          </div>
        </div>

        <div class="preview-card">
          <div class="preview-header">
            <span>处理后预览</span>
            <span class="preview-meta">
              {{ formatFileSize(result.size) }} · {{ result.width }}×{{ result.height }}
            </span>
          </div>
          <div class="preview-stage checkerboard">
            <img :src="outputPreviewUrl" alt="压缩后图片预览" />
          </div>
        </div>
      </div>

      <div class="download-row">
        <button type="button" class="primary-btn" @click="downloadOutput">
          💾 下载 {{ outputFilename }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.image-tool {
  max-width: 960px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}

.mode-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  padding: 0.45rem;
  border-radius: var(--ui-radius-md);
  backdrop-filter: blur(16px) saturate(160%);
  -webkit-backdrop-filter: blur(16px) saturate(160%);
  background: var(--ui-glass-bg);
  border: 1px solid var(--ui-glass-border);
}

.mode-tab-btn {
  flex: 1 1 200px;
  padding: 0.7rem 1rem;
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  background: transparent;
  color: rgba(255, 255, 255, 0.78);
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.mode-tab-btn:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.08);
}

.mode-tab-btn.active {
  color: #ffffff;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.55), rgba(118, 75, 162, 0.55));
  border-color: rgba(143, 183, 255, 0.45);
  box-shadow: var(--ui-shadow-md);
}

.dropzone-wrapper {
  position: relative;
}

.file-input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.dropzone {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.35rem 1.5rem;
  border-radius: var(--ui-radius-md);
  border: 1.5px dashed rgba(255, 255, 255, 0.26);
  background: var(--ui-glass-bg);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  cursor: pointer;
  transition: all 0.2s ease;
}

.dropzone:hover,
.dropzone.drag-active {
  background: var(--ui-glass-bg-strong);
  border-color: rgba(143, 183, 255, 0.75);
  transform: translateY(-1px);
}

.dropzone-icon {
  font-size: 2rem;
  flex-shrink: 0;
}

.dropzone-content {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 0;
}

.dropzone-content strong {
  color: #ffffff;
  font-size: 0.98rem;
  word-break: break-all;
}

.dropzone-meta {
  color: rgba(255, 255, 255, 0.68);
  font-size: 0.84rem;
}

.config-card {
  padding: 1.2rem;
  border-radius: var(--ui-radius-md);
  background: var(--ui-glass-header-bg);
  border: 1px solid var(--ui-glass-border);
}

.config-grid {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.control-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.control-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.78);
}

.quality-badge {
  font-size: 0.84rem;
  font-weight: 600;
  color: #8fb7ff;
}

.target-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.glass-input,
.glass-select {
  padding: 0.55rem 0.8rem;
  border-radius: 10px;
  border: 1px solid var(--ui-glass-border);
  background: rgba(18, 22, 36, 0.65);
  color: #ffffff;
  font-size: 0.92rem;
  width: 100%;
}

.size-input {
  width: 112px;
}

.unit-select {
  width: 80px;
}

.quick-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.chip-btn {
  padding: 0.42rem 0.72rem;
  border-radius: 8px;
  border: 1px solid var(--ui-glass-border);
  background: rgba(255, 255, 255, 0.07);
  color: rgba(255, 255, 255, 0.85);
  font-size: 0.8rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.chip-btn:hover {
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
}

.chip-btn.active {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.55), rgba(118, 75, 162, 0.55));
  border-color: rgba(143, 183, 255, 0.55);
  color: #ffffff;
  font-weight: 600;
}

.checkbox-row {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.88rem;
  color: rgba(255, 255, 255, 0.84);
  cursor: pointer;
}

.range-slider {
  width: 100%;
  accent-color: #7c8ff8;
  cursor: pointer;
}

.range-slider:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.settings-two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.dimension-inputs {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.dim-sep {
  color: rgba(255, 255, 255, 0.6);
  font-weight: 600;
}

.bg-color-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
}

.color-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.color-picker {
  width: 36px;
  height: 30px;
  padding: 0;
  border: 1px solid var(--ui-glass-border);
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
}

.info-banner {
  margin: 0;
  padding: 0.65rem 0.9rem;
  border-radius: 8px;
  background: rgba(102, 126, 234, 0.14);
  border: 1px solid rgba(143, 183, 255, 0.3);
  color: #cbd5ff;
  font-size: 0.84rem;
  line-height: 1.5;
}

.warn-banner {
  margin: 0;
  padding: 0.65rem 0.9rem;
  border-radius: 8px;
  background: rgba(237, 137, 54, 0.16);
  border: 1px solid rgba(237, 137, 54, 0.35);
  color: #fbd38d;
  font-size: 0.85rem;
  line-height: 1.5;
}

.action-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.9rem;
}

.primary-btn {
  padding: 0.88rem 1.85rem;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #ffffff;
  font-size: 0.98rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

.primary-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(102, 126, 234, 0.42);
}

.primary-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.secondary-btn {
  padding: 0.88rem 1.4rem;
  border: 1px solid var(--ui-glass-border);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  font-size: 0.98rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.secondary-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
}

.secondary-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.dirty-hint {
  width: 100%;
  text-align: center;
  font-size: 0.82rem;
  color: #fbd38d;
}

.result-section {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.summary-chips {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}

.summary-chip {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.8rem 0.95rem;
  border-radius: var(--ui-radius-sm);
  background: var(--ui-glass-header-bg);
  border: 1px solid var(--ui-glass-border);
}

.chip-label {
  font-size: 0.76rem;
  color: rgba(255, 255, 255, 0.65);
}

.chip-value {
  font-size: 1.02rem;
  font-weight: 700;
  color: #ffffff;
}

.chip-value.highlight {
  color: #68d391;
}

.chip-sub {
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.65);
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.preview-card {
  display: flex;
  flex-direction: column;
  border-radius: var(--ui-radius-sm);
  overflow: hidden;
  border: 1px solid var(--ui-glass-border);
  background: var(--ui-glass-header-bg);
}

.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem 0.9rem;
  background: rgba(255, 255, 255, 0.06);
  border-bottom: 1px solid var(--ui-glass-border);
  font-size: 0.86rem;
  font-weight: 600;
  color: #ffffff;
}

.preview-meta {
  font-size: 0.78rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.7);
}

.preview-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  min-height: 220px;
  max-height: 380px;
}

.preview-stage img {
  max-width: 100%;
  max-height: 340px;
  object-fit: contain;
  border-radius: 6px;
}

.checkerboard {
  background-color: #1f2430;
  background-image:
    linear-gradient(45deg, rgba(255, 255, 255, 0.08) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(255, 255, 255, 0.08) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(255, 255, 255, 0.08) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(255, 255, 255, 0.08) 75%);
  background-size: 16px 16px;
  background-position:
    0 0,
    0 8px,
    8px -8px,
    -8px 0;
}

.download-row {
  display: flex;
  justify-content: center;
}

@media (max-width: 768px) {
  .settings-two-col,
  .preview-grid {
    grid-template-columns: 1fr;
  }

  .summary-chips {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .action-row {
    flex-direction: column;
  }

  .primary-btn,
  .secondary-btn {
    width: 100%;
  }
}

@media (max-width: 480px) {
  .summary-chips {
    grid-template-columns: 1fr;
  }

  .dropzone {
    flex-direction: column;
    text-align: center;
  }
}
</style>
