<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile, toBlobURL } from '@ffmpeg/util'
import { useMessage } from 'naive-ui'
import localCoreURL from '@ffmpeg/core?url'
import localWasmURL from '@ffmpeg/core/wasm?url'
import {
  AUDIO_EXTRACT_FORMATS,
  VIDEO_COMPRESS_PRESETS,
  buildCompressVideoArgs,
  buildExtractAudioArgs,
  buildMergeArgs,
  calculateTargetVideoBitrateKbps,
  diagnoseFFmpegError,
  type AudioBitrate,
  type AudioExtractFormat,
  type FFmpegMode,
  type VideoCompressPreset,
  type VideoCompressStrategy,
  type VideoMaxResolution,
} from '@/utils/ffmpegArgs'
import {
  buildOutputFilename,
  calculateCompressionStats,
  extractFileExtension,
  formatDuration,
  formatFileSize,
} from '@/utils/mediaFormat'

interface VideoMetadata {
  duration: number
  width: number
  height: number
}

const MAX_CAPTURED_LOGS = 80

const message = useMessage()
const route = useRoute()
const router = useRouter()

const parseModeQuery = (value: unknown): FFmpegMode => {
  if (value === 'extract-audio' || value === 'compress-video') {
    return value
  }
  return 'merge'
}

const activeMode = ref<FFmpegMode>(parseModeQuery(route.query.mode))

// 文件与输入引用
const videoInputRef = ref<HTMLInputElement | null>(null)
const audioInputRef = ref<HTMLInputElement | null>(null)
const videoFile = shallowRef<File | null>(null)
const audioFile = shallowRef<File | null>(null)
const videoMeta = ref<VideoMetadata | null>(null)
const isProbingVideo = ref(false)
const isDraggingVideo = ref(false)
const isDraggingAudio = ref(false)
let videoProbeToken = 0

// 提取音频参数
const extractFormat = ref<AudioExtractFormat>('mp3')
const extractBitrate = ref<AudioBitrate>('192k')

// 视频压缩参数
const compressStrategy = ref<VideoCompressStrategy>('auto')
const compressPreset = ref<VideoCompressPreset>('balanced')
const compressMaxResolution = ref<VideoMaxResolution>(
  VIDEO_COMPRESS_PRESETS.balanced.defaultMaxResolution,
)
const compressMuteAudio = ref(false)
const targetSizeMB = ref(10)

// 输出与处理状态
const outputFile = shallowRef<Blob | null>(null)
const outputFilename = ref('')
const outputSourceBytes = ref(0)
const outputSecondaryBytes = ref(0)
const outputMode = ref<FFmpegMode>('merge')
const outputPreviewUrl = ref('')
const isProcessing = ref(false)
const progress = ref(0)
const status = ref('')
const errorMessage = ref('')
const isLoaded = ref(false)
const isLoading = ref(false)

// FFmpeg 实例（不能使用 ref/reactive 包裹，否则 Vue Proxy 会破坏类私有字段 #progressEventCallbacks）
let ffmpeg: FFmpeg | null = null
const ffmpegLoaded = ref(false)
let runLogs: string[] = []
let initToken = 0
let isComponentUnmounted = false

watch(
  () => route.query.mode,
  (nextMode) => {
    const parsed = parseModeQuery(nextMode)
    if (parsed !== activeMode.value && !isProcessing.value) {
      activeMode.value = parsed
      clearOutputState()
    }
  },
)

const updateProgress = (percent: number) => {
  progress.value = Math.min(100, Math.max(0, Math.round(percent)))
}

const revokeOutputPreviewUrl = () => {
  if (outputPreviewUrl.value) {
    URL.revokeObjectURL(outputPreviewUrl.value)
    outputPreviewUrl.value = ''
  }
}

const clearOutputState = () => {
  outputFile.value = null
  outputFilename.value = ''
  outputSourceBytes.value = 0
  outputSecondaryBytes.value = 0
  errorMessage.value = ''
  if (!isLoading.value && !isProcessing.value) {
    progress.value = 0
    if (isLoaded.value) {
      status.value = 'FFmpeg 已准备就绪'
    }
  }
}

watch(outputFile, (file) => {
  revokeOutputPreviewUrl()
  if (file && (file.type.startsWith('video/') || file.type.startsWith('audio/'))) {
    outputPreviewUrl.value = URL.createObjectURL(file)
  }
})

const switchMode = (mode: FFmpegMode) => {
  if (isProcessing.value || activeMode.value === mode) {
    return
  }
  activeMode.value = mode
  clearOutputState()
  void router.replace({
    query: {
      ...route.query,
      mode,
    },
  })
}

const selectCompressPreset = (preset: VideoCompressPreset) => {
  compressPreset.value = preset
  compressMaxResolution.value = VIDEO_COMPRESS_PRESETS[preset].defaultMaxResolution
}

const applyQuickTargetRatio = (ratio: number) => {
  if (!videoFile.value) return
  const mb = (videoFile.value.size / (1024 * 1024)) * ratio
  targetSizeMB.value = Math.min(500, Math.max(0.1, Number(mb.toFixed(mb < 2 ? 2 : 1))))
}

const applyQuickTargetMB = (mb: number) => {
  targetSizeMB.value = mb
}

const probeVideoMetadata = (file: File): Promise<VideoMetadata | null> => {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true

    let settled = false
    const finish = (meta: VideoMetadata | null) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      video.removeEventListener('loadedmetadata', onLoaded)
      video.removeEventListener('error', onError)
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
      resolve(meta)
    }

    const onLoaded = () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
      const width = video.videoWidth || 0
      const height = video.videoHeight || 0
      if (duration > 0 || (width > 0 && height > 0)) {
        finish({ duration, width, height })
      } else {
        finish(null)
      }
    }

    const onError = () => finish(null)
    const timer = window.setTimeout(() => finish(null), 5000)

    video.addEventListener('loadedmetadata', onLoaded)
    video.addEventListener('error', onError)
    video.src = url
  })
}

const setSelectedVideoFile = async (file: File) => {
  if (!file.type.startsWith('video/')) {
    message.warning('请选择有效的视频文件')
    return
  }
  videoFile.value = file
  videoMeta.value = null
  clearOutputState()

  const fileMB = file.size / (1024 * 1024)
  targetSizeMB.value = Math.min(
    500,
    Math.max(0.1, Number((fileMB * 0.5).toFixed(fileMB < 2 ? 2 : 1))),
  )

  const token = ++videoProbeToken
  isProbingVideo.value = true
  const meta = await probeVideoMetadata(file)
  if (token === videoProbeToken) {
    videoMeta.value = meta
    isProbingVideo.value = false
  }
}

const setSelectedAudioFile = (file: File) => {
  if (!file.type.startsWith('audio/')) {
    message.warning('请选择有效的音频文件')
    return
  }
  audioFile.value = file
  clearOutputState()
}

const handleVideoFile = (event: Event) => {
  const target = event.target as HTMLInputElement
  if (target.files?.[0]) {
    void setSelectedVideoFile(target.files[0])
  }
}

const handleAudioFile = (event: Event) => {
  const target = event.target as HTMLInputElement
  if (target.files?.[0]) {
    setSelectedAudioFile(target.files[0])
  }
}

const handleVideoDrop = (event: DragEvent) => {
  isDraggingVideo.value = false
  if (isProcessing.value) return
  const file = event.dataTransfer?.files?.[0]
  if (file) {
    void setSelectedVideoFile(file)
  }
}

const handleAudioDrop = (event: DragEvent) => {
  isDraggingAudio.value = false
  if (isProcessing.value) return
  const file = event.dataTransfer?.files?.[0]
  if (file) {
    setSelectedAudioFile(file)
  }
}

// 优化的 FFmpeg 加载函数，优先加载本地打包资源，失败时回退到 CDN
const loadFFmpegWithFallback = async (instance: FFmpeg, token: number): Promise<boolean> => {
  const isStale = () => isComponentUnmounted || token !== initToken

  const coreSources = [
    {
      name: '本地内置资源',
      coreURL: localCoreURL,
      wasmURL: localWasmURL,
    },
    {
      name: 'jsDelivr (备用1)',
      coreURL: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.js',
      wasmURL: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.wasm',
    },
    {
      name: 'unpkg (备用2)',
      coreURL: 'https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.js',
      wasmURL: 'https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.wasm',
    },
  ]

  let lastError: Error | null = null

  for (let i = 0; i < coreSources.length; i++) {
    if (isStale()) return false
    const source = coreSources[i]
    try {
      status.value = `正在从 ${source.name} 加载 FFmpeg...`
      updateProgress(20 + i * 20)

      const [coreBlob, wasmBlob] = await Promise.race([
        Promise.all([
          toBlobURL(source.coreURL, 'text/javascript'),
          toBlobURL(source.wasmURL, 'application/wasm'),
        ]),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('加载超时')), 30000)),
      ])

      if (isStale()) return false

      await instance.load({
        coreURL: coreBlob,
        wasmURL: wasmBlob,
      })

      return !isStale()
    } catch (error) {
      if (isStale()) return false
      console.warn(`从 ${source.name} 加载失败:`, error)
      lastError = error as Error
      if (i < coreSources.length - 1) {
        status.value = `${source.name} 加载失败，尝试下一个源...`
        await new Promise((resolve) => setTimeout(resolve, 800))
      }
    }
  }

  throw lastError || new Error('无法加载 FFmpeg 核心文件')
}

const handleFFmpegProgress = ({ progress: ratio }: { progress: number }) => {
  if (!isProcessing.value) return
  const clamped = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0))
  updateProgress(15 + clamped * 77)
}

const handleFFmpegLog = ({ message: line }: { message: string }) => {
  if (!isProcessing.value) return
  runLogs.push(line)
  if (runLogs.length > MAX_CAPTURED_LOGS) {
    runLogs.shift()
  }
}

// 初始化 FFmpeg
const initFFmpeg = async () => {
  if (isComponentUnmounted) return
  cleanup()
  const token = ++initToken

  try {
    isLoading.value = true
    errorMessage.value = ''
    status.value = '正在初始化 FFmpeg...'
    updateProgress(15)

    const instance = new FFmpeg()
    instance.on('progress', handleFFmpegProgress)
    instance.on('log', handleFFmpegLog)
    ffmpeg = instance

    const loaded = await loadFFmpegWithFallback(instance, token)
    if (!loaded || isComponentUnmounted || token !== initToken) {
      return
    }

    updateProgress(100)
    ffmpegLoaded.value = true
    isLoaded.value = true
    status.value = 'FFmpeg 已准备就绪'
  } catch (error) {
    if (isComponentUnmounted || token !== initToken) {
      return
    }
    console.error('FFmpeg 初始化失败:', error)
    status.value = '初始化失败：' + (error as Error).message
    isLoaded.value = false
    ffmpegLoaded.value = false
  } finally {
    if (!isComponentUnmounted && token === initToken) {
      isLoading.value = false
    }
  }
}

const safeDeleteFiles = async (paths: string[]) => {
  const instance = ffmpeg
  if (!instance) return
  for (const path of paths) {
    try {
      await instance.deleteFile(path)
    } catch {
      // 忽略不存在或已清理的虚拟文件系统文件
    }
  }
}

const toUint8Array = (data: string | Uint8Array): Uint8Array => {
  return typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data)
}

const estimatedBitrateInfo = computed(() => {
  if (
    activeMode.value !== 'compress-video' ||
    compressStrategy.value !== 'target-size' ||
    !videoMeta.value?.duration ||
    targetSizeMB.value <= 0
  ) {
    return null
  }
  try {
    return calculateTargetVideoBitrateKbps({
      targetSizeMB: targetSizeMB.value,
      durationSec: videoMeta.value.duration,
      muteAudio: compressMuteAudio.value,
    })
  } catch {
    return null
  }
})

const missingDurationForTargetSize = computed(() => {
  return (
    activeMode.value === 'compress-video' &&
    compressStrategy.value === 'target-size' &&
    !!videoFile.value &&
    !isProbingVideo.value &&
    (!videoMeta.value || videoMeta.value.duration <= 0)
  )
})

const canRun = computed(() => {
  if (isProcessing.value || isLoading.value || !isLoaded.value) {
    return false
  }
  if (!videoFile.value) {
    return false
  }
  if (activeMode.value === 'merge') {
    return !!audioFile.value
  }
  if (activeMode.value === 'compress-video' && compressStrategy.value === 'target-size') {
    return !missingDurationForTargetSize.value && targetSizeMB.value > 0 && !isProbingVideo.value
  }
  return true
})

const runActionLabel = computed(() => {
  if (isProcessing.value) return '处理中...'
  if (isLoading.value) return status.value || '正在加载 FFmpeg...'
  if (!isLoaded.value) return 'FFmpeg 未就绪'
  if (activeMode.value === 'merge') return '开始合并音视频'
  if (activeMode.value === 'extract-audio') return '开始提取音频'
  return '开始压缩视频'
})

const resultStats = computed(() => {
  if (!outputFile.value) return null
  return calculateCompressionStats(outputSourceBytes.value, outputFile.value.size)
})

const quickTargetMBOptions = computed(() => {
  if (!videoFile.value) {
    return [10, 25, 50]
  }
  const fileMB = videoFile.value.size / (1024 * 1024)
  return [1, 5, 10, 25, 50].filter((mb) => mb < fileMB).slice(0, 3)
})

const isTargetLargerThanSource = computed(() => {
  return (
    activeMode.value === 'compress-video' &&
    compressStrategy.value === 'target-size' &&
    !!videoFile.value &&
    Number.isFinite(targetSizeMB.value) &&
    targetSizeMB.value > 0 &&
    targetSizeMB.value * 1024 * 1024 >= videoFile.value.size
  )
})

const engineReadyHint = computed(() => {
  if (activeMode.value === 'merge') {
    if (!videoFile.value && !audioFile.value) return '请先选择视频和音频文件'
    if (!videoFile.value) return '请再选择一个视频文件'
    if (!audioFile.value) return '请再选择一个音频文件'
    return '文件已就绪，点击上方按钮即可开始合并'
  }
  if (!videoFile.value) {
    return '请先选择视频文件'
  }
  return '文件已就绪，点击上方按钮即可开始处理'
})

const executeProcessing = async () => {
  if (!videoFile.value) {
    message.warning('请先选择视频文件')
    return
  }
  if (activeMode.value === 'merge' && !audioFile.value) {
    message.warning('请同时选择音频文件')
    return
  }
  if (!isLoaded.value || !ffmpeg || !ffmpegLoaded.value) {
    message.error(isLoading.value ? 'FFmpeg 正在加载中，请稍候...' : 'FFmpeg 未初始化成功，请重试')
    return
  }

  const instance = ffmpeg
  const mode = activeMode.value
  const cleanupPaths: string[] = []

  try {
    isProcessing.value = true
    errorMessage.value = ''
    outputFile.value = null
    runLogs = []
    updateProgress(5)

    const videoExt = extractFileExtension(videoFile.value.name, 'mp4')
    const videoInputName = `input_video.${videoExt}`
    cleanupPaths.push(videoInputName)

    status.value = '正在载入视频文件...'
    await instance.writeFile(videoInputName, await fetchFile(videoFile.value))
    updateProgress(12)

    let outputName = 'output.mp4'
    let outputMimeType = 'video/mp4'
    let targetFilename = ''
    let args: string[] = []

    if (mode === 'merge' && audioFile.value) {
      const audioExt = extractFileExtension(audioFile.value.name, 'mp3')
      const audioInputName = `input_audio.${audioExt}`
      cleanupPaths.push(audioInputName)

      status.value = '正在载入音频文件...'
      await instance.writeFile(audioInputName, await fetchFile(audioFile.value))
      updateProgress(15)

      outputName = 'output_merged.mp4'
      outputMimeType = 'video/mp4'
      targetFilename = buildOutputFilename(videoFile.value.name, 'merged', 'mp4')
      args = buildMergeArgs({
        videoInputName,
        audioInputName,
        outputName,
      })
      status.value = '正在合并视频与音频...'
    } else if (mode === 'extract-audio') {
      const formatConfig = AUDIO_EXTRACT_FORMATS[extractFormat.value]
      outputName = `output_audio.${formatConfig.extension}`
      outputMimeType = formatConfig.mimeType
      targetFilename = buildOutputFilename(videoFile.value.name, 'audio', formatConfig.extension)
      args = buildExtractAudioArgs({
        inputName: videoInputName,
        outputName,
        format: extractFormat.value,
        bitrate: extractBitrate.value,
      })
      status.value = `正在提取 ${formatConfig.extension.toUpperCase()} 音频...`
    } else {
      outputName = 'output_compressed.mp4'
      outputMimeType = 'video/mp4'
      targetFilename = buildOutputFilename(videoFile.value.name, 'compressed', 'mp4')
      args = buildCompressVideoArgs({
        inputName: videoInputName,
        outputName,
        strategy: compressStrategy.value,
        preset: compressPreset.value,
        maxResolution: compressMaxResolution.value,
        muteAudio: compressMuteAudio.value,
        targetSizeMB: targetSizeMB.value,
        durationSec: videoMeta.value?.duration,
      })
      status.value = '正在转码压缩视频，请耐心等待...'
    }

    cleanupPaths.push(outputName)
    const exitCode = await instance.exec(args)
    if (isComponentUnmounted) return
    if (exitCode !== 0) {
      throw new Error(diagnoseFFmpegError(mode, runLogs))
    }

    status.value = '正在生成输出文件...'
    updateProgress(94)

    const data = await instance.readFile(outputName)
    if (isComponentUnmounted) return
    const bytes = toUint8Array(data as string | Uint8Array)
    const resultBlob = new Blob([bytes], { type: outputMimeType })

    outputMode.value = mode
    outputSourceBytes.value = videoFile.value.size
    outputSecondaryBytes.value = mode === 'merge' && audioFile.value ? audioFile.value.size : 0
    outputFilename.value = targetFilename
    outputFile.value = resultBlob
    updateProgress(100)

    if (mode === 'merge') {
      status.value = '视频与音频合并完成'
      message.success('视频音频合并成功')
    } else if (mode === 'extract-audio') {
      status.value = '音频提取完成'
      message.success('音频提取成功')
    } else {
      status.value = '视频压缩完成'
      message.success('视频压缩完成')
    }
  } catch (error) {
    console.error('FFmpeg 处理失败:', error)
    const detail = error instanceof Error ? error.message : '处理失败，请重试'
    errorMessage.value = detail
    status.value = detail
    message.error(detail)
  } finally {
    isProcessing.value = false
    await safeDeleteFiles(cleanupPaths)
  }
}

const downloadOutput = () => {
  if (!outputFile.value) return
  const url = URL.createObjectURL(outputFile.value)
  const a = document.createElement('a')
  a.href = url
  a.download = outputFilename.value || 'ffmpeg-output'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

const reset = () => {
  videoProbeToken += 1
  videoFile.value = null
  audioFile.value = null
  videoMeta.value = null
  isProbingVideo.value = false
  if (videoInputRef.value) {
    videoInputRef.value.value = ''
  }
  if (audioInputRef.value) {
    audioInputRef.value.value = ''
  }
  clearOutputState()
}

const cleanup = () => {
  initToken += 1
  revokeOutputPreviewUrl()
  const instance = ffmpeg
  ffmpeg = null
  ffmpegLoaded.value = false
  isLoaded.value = false
  if (instance) {
    instance.off('progress', handleFFmpegProgress)
    instance.off('log', handleFFmpegLog)
    instance.terminate()
  }
}

onMounted(() => {
  void initFFmpeg()
})

onUnmounted(() => {
  isComponentUnmounted = true
  cleanup()
})
</script>

<template>
  <div class="ffmpeg-tool">
    <!-- 模式切换 Tab -->
    <div class="mode-tabs" role="tablist" aria-label="音视频处理模式">
      <button
        id="tab-merge"
        type="button"
        role="tab"
        class="mode-tab-btn"
        :class="{ active: activeMode === 'merge' }"
        :aria-selected="activeMode === 'merge'"
        :disabled="isProcessing"
        @click="switchMode('merge')"
      >
        🔗 音视频合并
      </button>
      <button
        id="tab-extract-audio"
        type="button"
        role="tab"
        class="mode-tab-btn"
        :class="{ active: activeMode === 'extract-audio' }"
        :aria-selected="activeMode === 'extract-audio'"
        :disabled="isProcessing"
        @click="switchMode('extract-audio')"
      >
        🎵 提取音频
      </button>
      <button
        id="tab-compress-video"
        type="button"
        role="tab"
        class="mode-tab-btn"
        :class="{ active: activeMode === 'compress-video' }"
        :aria-selected="activeMode === 'compress-video'"
        :disabled="isProcessing"
        @click="switchMode('compress-video')"
      >
        🗜️ 自动压缩视频
      </button>
    </div>

    <!-- 文件选择区域 -->
    <div class="section file-section">
      <div class="section-title">选择文件（支持点击或拖拽）</div>
      <div class="file-selection" :class="{ single: activeMode !== 'merge' }">
        <div
          class="file-input-group"
          @dragover.prevent="isDraggingVideo = true"
          @dragleave="isDraggingVideo = false"
          @drop.prevent="handleVideoDrop"
        >
          <input
            ref="videoInputRef"
            id="video-input"
            type="file"
            accept="video/*"
            :disabled="isProcessing"
            class="file-input"
            @change="handleVideoFile"
          />
          <label
            for="video-input"
            class="file-label"
            :class="{ 'drag-active': isDraggingVideo, disabled: isProcessing }"
          >
            <span class="file-icon">🎬</span>
            <div class="file-info">
              <span v-if="videoFile" class="file-name">{{ videoFile.name }}</span>
              <span v-else class="file-placeholder">点击或拖拽视频文件到此处</span>
              <span v-if="videoFile" class="file-meta">
                大小: {{ formatFileSize(videoFile.size) }}
                <template v-if="isProbingVideo"> · 正在读取视频信息...</template>
                <template v-else-if="videoMeta">
                  <template v-if="videoMeta.width && videoMeta.height">
                    · {{ videoMeta.width }}×{{ videoMeta.height }}
                  </template>
                  <template v-if="videoMeta.duration">
                    · 时长 {{ formatDuration(videoMeta.duration) }}
                  </template>
                </template>
              </span>
            </div>
          </label>
        </div>

        <div
          v-if="activeMode === 'merge'"
          class="file-input-group"
          @dragover.prevent="isDraggingAudio = true"
          @dragleave="isDraggingAudio = false"
          @drop.prevent="handleAudioDrop"
        >
          <input
            ref="audioInputRef"
            id="audio-input"
            type="file"
            accept="audio/*"
            :disabled="isProcessing"
            class="file-input"
            @change="handleAudioFile"
          />
          <label
            for="audio-input"
            class="file-label"
            :class="{ 'drag-active': isDraggingAudio, disabled: isProcessing }"
          >
            <span class="file-icon">🎵</span>
            <div class="file-info">
              <span v-if="audioFile" class="file-name">{{ audioFile.name }}</span>
              <span v-else class="file-placeholder">点击或拖拽音频文件到此处</span>
              <span v-if="audioFile" class="file-meta">
                大小: {{ formatFileSize(audioFile.size) }}
              </span>
            </div>
          </label>
        </div>
      </div>
    </div>

    <!-- 提取音频参数 -->
    <div v-if="activeMode === 'extract-audio'" class="section config-card">
      <div class="section-title">音频输出设置</div>
      <div class="config-grid">
        <div class="control-group">
          <span class="control-label">输出格式</span>
          <div class="pill-group">
            <button
              v-for="(cfg, key) in AUDIO_EXTRACT_FORMATS"
              :key="key"
              type="button"
              class="pill-btn"
              :class="{ active: extractFormat === key }"
              :disabled="isProcessing"
              @click="extractFormat = key"
            >
              {{ cfg.label }}
            </button>
          </div>
        </div>

        <div v-if="AUDIO_EXTRACT_FORMATS[extractFormat].supportsBitrate" class="control-group">
          <span class="control-label">音频比特率</span>
          <div class="pill-group">
            <button
              v-for="br in ['128k', '192k', '320k'] as AudioBitrate[]"
              :key="br"
              type="button"
              class="pill-btn"
              :class="{ active: extractBitrate === br }"
              :disabled="isProcessing"
              @click="extractBitrate = br"
            >
              {{
                br === '128k'
                  ? '128 kbps（标准）'
                  : br === '192k'
                    ? '192 kbps（推荐）'
                    : '320 kbps（高音质）'
              }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 视频压缩参数 -->
    <div v-if="activeMode === 'compress-video'" class="section config-card">
      <div class="section-title">压缩策略与参数</div>
      <div class="config-grid">
        <div class="control-group">
          <span class="control-label">压缩方式</span>
          <div class="pill-group">
            <button
              type="button"
              class="pill-btn"
              :class="{ active: compressStrategy === 'auto' }"
              :disabled="isProcessing"
              @click="compressStrategy = 'auto'"
            >
              ✨ 智能自动压缩（推荐）
            </button>
            <button
              type="button"
              class="pill-btn"
              :class="{ active: compressStrategy === 'target-size' }"
              :disabled="isProcessing"
              @click="compressStrategy = 'target-size'"
            >
              🎯 指定目标大小 (MB)
            </button>
          </div>
        </div>

        <div v-if="compressStrategy === 'auto'" class="control-group">
          <span class="control-label">压缩档位</span>
          <div class="preset-cards">
            <button
              v-for="(presetCfg, key) in VIDEO_COMPRESS_PRESETS"
              :key="key"
              type="button"
              class="preset-card"
              :class="{ active: compressPreset === key }"
              :disabled="isProcessing"
              @click="selectCompressPreset(key)"
            >
              <strong>{{ presetCfg.label }}</strong>
              <span>{{ presetCfg.description }}</span>
            </button>
          </div>
        </div>

        <div v-else class="control-group">
          <span class="control-label">目标体积 (MB)</span>
          <div class="target-input-row">
            <input
              v-model.number="targetSizeMB"
              type="number"
              min="0.1"
              max="2048"
              step="0.1"
              class="glass-input number-input"
              :disabled="isProcessing"
            />
            <span class="input-unit">MB</span>
            <div class="quick-chips">
              <button
                v-if="videoFile"
                type="button"
                class="chip-btn"
                :disabled="isProcessing"
                @click="applyQuickTargetRatio(0.5)"
              >
                原体积 50%
              </button>
              <button
                v-if="videoFile"
                type="button"
                class="chip-btn"
                :disabled="isProcessing"
                @click="applyQuickTargetRatio(0.3)"
              >
                原体积 30%
              </button>
              <button
                v-for="mb in quickTargetMBOptions"
                :key="mb"
                type="button"
                class="chip-btn"
                :disabled="isProcessing"
                @click="applyQuickTargetMB(mb)"
              >
                {{ mb }} MB
              </button>
            </div>
          </div>

          <p v-if="estimatedBitrateInfo" class="bitrate-hint">
            预计视频码率：<strong>{{ estimatedBitrateInfo.videoBitrateKbps }} kbps</strong>
            <template v-if="estimatedBitrateInfo.audioBitrateKbps > 0">
              · 音频码率：<strong>{{ estimatedBitrateInfo.audioBitrateKbps }} kbps</strong>
            </template>
            <template v-else> · 静音无音轨</template>
            <span v-if="estimatedBitrateInfo.isClampedToMin" class="warn-text">
              （已达最低码率保护 150 kbps，实际体积可能略大于目标值）
            </span>
          </p>

          <p v-if="isTargetLargerThanSource && videoFile" class="warn-banner">
            ⚠️ 当前目标体积不小于原文件（{{
              formatFileSize(videoFile.size)
            }}），建议调小目标值或改用「智能自动压缩」
          </p>

          <p v-if="missingDurationForTargetSize" class="warn-banner">
            ⚠️ 无法从当前视频读取有效时长，无法按目标大小计算码率，请改用「智能自动压缩」模式。
          </p>
        </div>

        <div class="control-row">
          <div class="control-group">
            <span class="control-label">输出最大分辨率（仅缩小不放大）</span>
            <select v-model="compressMaxResolution" class="glass-select" :disabled="isProcessing">
              <option value="original">保持原视频分辨率</option>
              <option value="1080">最高 1080p（1080 高度上限）</option>
              <option value="720">最高 720p（推荐大幅减重）</option>
              <option value="480">最高 480p（极小体积）</option>
            </select>
          </div>

          <label class="checkbox-row">
            <input v-model="compressMuteAudio" type="checkbox" :disabled="isProcessing" />
            <span>移除音频轨（静音，进一步减小体积）</span>
          </label>
        </div>
      </div>
    </div>

    <!-- 操作按钮 -->
    <div class="section action-section">
      <button type="button" :disabled="!canRun" class="merge-btn" @click="executeProcessing">
        <span v-if="isLoading" class="btn-spinner"></span>
        <span>{{ runActionLabel }}</span>
      </button>

      <button type="button" :disabled="isProcessing" class="reset-btn" @click="reset">重置</button>
    </div>

    <p v-if="!isLoading && !isProcessing && isLoaded" class="engine-status-hint">
      ✅ 本地音视频引擎已就绪 · {{ engineReadyHint }}
    </p>

    <!-- FFmpeg 初始化状态提示 -->
    <div v-if="isLoading" class="section init-status">
      <div class="init-progress">
        <div class="progress-bar">
          <div class="progress-fill" :style="{ width: progress + '%' }"></div>
        </div>
        <p class="init-text">{{ status }}</p>
      </div>
    </div>

    <!-- 初始化失败提示 -->
    <div v-if="!isLoading && !isLoaded" class="section init-error">
      <div class="error-icon">⚠️</div>
      <p>{{ status }}</p>
      <button type="button" class="retry-btn" @click="initFFmpeg">重新初始化</button>
    </div>

    <!-- 处理错误提示 -->
    <div v-if="!isProcessing && errorMessage" class="section init-error">
      <p>{{ errorMessage }}</p>
    </div>

    <!-- 进度显示 -->
    <div v-if="isProcessing" class="section progress-section">
      <div class="section-title">处理进度</div>
      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: progress + '%' }"></div>
      </div>
      <p class="progress-text">{{ Math.round(progress) }}% - {{ status }}</p>
    </div>

    <!-- 结果区域 -->
    <div v-if="outputFile" class="section result-section">
      <div class="result-header">
        <div class="section-title">处理结果</div>
      </div>

      <div class="summary-chips">
        <div class="summary-chip">
          <span class="chip-label">{{
            outputMode === 'merge' ? '原视频大小' : '输入文件大小'
          }}</span>
          <span class="chip-value">{{ formatFileSize(outputSourceBytes) }}</span>
        </div>
        <div v-if="outputMode === 'merge'" class="summary-chip">
          <span class="chip-label">原音频大小</span>
          <span class="chip-value">{{ formatFileSize(outputSecondaryBytes) }}</span>
        </div>
        <div class="summary-chip">
          <span class="chip-label">输出文件大小</span>
          <span class="chip-value">{{ formatFileSize(outputFile.size) }}</span>
        </div>
        <div v-if="outputMode === 'merge'" class="summary-chip">
          <span class="chip-label">输出格式</span>
          <span class="chip-value">MP4 (H.264 + AAC)</span>
        </div>
        <div v-else-if="resultStats" class="summary-chip">
          <span class="chip-label">体积变化</span>
          <span class="chip-value" :class="{ highlight: resultStats.isSmaller }">
            {{
              resultStats.isSmaller
                ? `减少 ${resultStats.savedPercent}%`
                : `增加 ${Math.abs(resultStats.savedPercent)}%`
            }}
          </span>
        </div>
      </div>

      <!-- 视频预览 -->
      <div v-if="outputFile.type.startsWith('video/')" class="media-preview">
        <div class="section-title">视频预览</div>
        <div class="media-wrapper">
          <video :src="outputPreviewUrl" controls>您的浏览器不支持视频播放</video>
        </div>
      </div>

      <!-- 音频预览 -->
      <div v-else-if="outputFile.type.startsWith('audio/')" class="media-preview">
        <div class="section-title">音频试听</div>
        <div class="media-wrapper audio-wrapper">
          <audio :src="outputPreviewUrl" controls>您的浏览器不支持音频播放</audio>
        </div>
      </div>

      <div class="result-actions">
        <button type="button" class="download-btn" @click="downloadOutput">
          💾 下载 {{ outputFilename }}
        </button>
      </div>
    </div>

    <!-- 使用提示 -->
    <div v-if="!outputFile && !isProcessing" class="section hint-section">
      <div class="hint-box">
        <div class="hint-icon">💡</div>
        <div class="hint-content">
          <template v-if="activeMode === 'merge'">
            <p><strong>音视频合并说明：</strong></p>
            <ul>
              <li>适用于 B 站、抖音等分轨下载场景，画面直拷不重新编码，合并速度极快</li>
              <li>音频将统一编码为 AAC 以确保主流播放器兼容，按最短轨自动对齐</li>
            </ul>
          </template>
          <template v-else-if="activeMode === 'extract-audio'">
            <p><strong>提取音频说明：</strong></p>
            <ul>
              <li>全程在浏览器本地 FFmpeg WASM 中解析并分离音频，无需上传视频</li>
              <li>支持导出 MP3（通用）、M4A（低体积高音质）和 WAV（无损）三种格式</li>
            </ul>
          </template>
          <template v-else>
            <p><strong>自动压缩视频说明：</strong></p>
            <ul>
              <li>智能自动压缩采用 H.264 编码 + 分辨率自适应，优先兼顾清晰度与体积</li>
              <li>浏览器单线程 WASM 编码较大视频耗时较长，建议优先处理 500MB 以内素材</li>
            </ul>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ffmpeg-tool {
  max-width: 920px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
  color-scheme: dark;
}

.engine-status-hint {
  margin: -0.55rem 0 0;
  text-align: center;
  font-size: 0.84rem;
  color: rgba(255, 255, 255, 0.68);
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
  flex: 1 1 170px;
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

.mode-tab-btn:hover:not(:disabled) {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.08);
}

.mode-tab-btn.active {
  color: #ffffff;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.55), rgba(118, 75, 162, 0.55));
  border-color: rgba(143, 183, 255, 0.45);
  box-shadow: var(--ui-shadow-md);
}

.mode-tab-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.section {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.section-title {
  font-size: 0.88rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.68);
  letter-spacing: 0.04em;
}

.file-selection {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.file-selection.single {
  grid-template-columns: 1fr;
}

.file-input-group {
  position: relative;
}

.file-input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.file-label {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 1.15rem 1.25rem;
  border: 1px dashed rgba(255, 255, 255, 0.22);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-glass-bg);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  cursor: pointer;
  transition: all 0.2s ease;
  min-height: 76px;
}

.file-label:hover:not(.disabled),
.file-label.drag-active {
  background: var(--ui-glass-bg-strong);
  border-color: rgba(143, 183, 255, 0.65);
  transform: translateY(-1px);
}

.file-label.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.file-icon {
  font-size: 1.45rem;
  flex-shrink: 0;
}

.file-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
  flex: 1;
}

.file-name,
.file-placeholder {
  color: #e2e8f0;
  font-size: 0.95rem;
  word-break: break-all;
}

.file-placeholder {
  color: rgba(255, 255, 255, 0.58);
}

.file-meta {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.65);
}

.config-card {
  padding: 1.15rem;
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

.control-row {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: flex-end;
  justify-content: space-between;
}

.control-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.78);
}

.pill-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.pill-btn {
  padding: 0.55rem 0.95rem;
  border-radius: 10px;
  border: 1px solid var(--ui-glass-border);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.8);
  font-size: 0.88rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.pill-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
}

.pill-btn.active {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.55), rgba(118, 75, 162, 0.55));
  border-color: rgba(143, 183, 255, 0.55);
  color: #ffffff;
  font-weight: 600;
}

.pill-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.preset-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
}

.preset-card {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  text-align: left;
  padding: 0.85rem 0.95rem;
  border-radius: var(--ui-radius-sm);
  border: 1px solid var(--ui-glass-border);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.82);
  cursor: pointer;
  transition: all 0.2s ease;
}

.preset-card strong {
  font-size: 0.94rem;
  color: #ffffff;
}

.preset-card span {
  font-size: 0.78rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.65);
}

.preset-card:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.11);
}

.preset-card.active {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.42), rgba(118, 75, 162, 0.42));
  border-color: rgba(143, 183, 255, 0.6);
}

.target-input-row {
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
}

.number-input {
  width: 110px;
}

.input-unit {
  font-size: 0.9rem;
  color: rgba(255, 255, 255, 0.75);
  font-weight: 600;
}

.quick-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.chip-btn {
  padding: 0.4rem 0.7rem;
  border-radius: 8px;
  border: 1px solid var(--ui-glass-border);
  background: rgba(255, 255, 255, 0.07);
  color: rgba(255, 255, 255, 0.85);
  font-size: 0.8rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.chip-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
}

.bitrate-hint {
  margin: 0.15rem 0 0;
  font-size: 0.83rem;
  color: rgba(255, 255, 255, 0.75);
}

.warn-text {
  color: #fbd38d;
}

.warn-banner {
  margin: 0.25rem 0 0;
  padding: 0.6rem 0.85rem;
  border-radius: 8px;
  background: rgba(237, 137, 54, 0.16);
  border: 1px solid rgba(237, 137, 54, 0.35);
  color: #fbd38d;
  font-size: 0.85rem;
}

.checkbox-row {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.88rem;
  color: rgba(255, 255, 255, 0.82);
  cursor: pointer;
  padding-bottom: 0.35rem;
}

.action-section {
  align-items: center;
  flex-direction: row;
  justify-content: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.merge-btn {
  padding: 0.9rem 2rem;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
}

.merge-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(102, 126, 234, 0.4);
}

.merge-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.reset-btn {
  padding: 0.9rem 1.5rem;
  border: 1px solid var(--ui-glass-border);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.reset-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
}

.reset-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-spinner {
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 2px solid #ffffff;
  border-top: 2px solid transparent;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

.progress-bar {
  width: 100%;
  height: 8px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #667eea, #764ba2);
  transition: width 0.25s ease;
  border-radius: 4px;
}

.progress-text,
.init-text {
  margin: 0.35rem 0 0;
  color: #cbd5e0;
  font-size: 0.9rem;
  text-align: center;
}

.init-progress {
  width: 100%;
  text-align: center;
}

.init-error {
  align-items: center;
  text-align: center;
  padding: 1.25rem;
  background: rgba(245, 101, 101, 0.1);
  border-radius: 10px;
  border: 1px solid rgba(245, 101, 101, 0.25);
}

.error-icon {
  font-size: 1.8rem;
}

.init-error p {
  margin: 0.25rem 0;
  color: #fc8181;
}

.retry-btn {
  margin-top: 0.5rem;
  padding: 0.65rem 1.25rem;
  border: none;
  border-radius: 8px;
  background: rgba(245, 101, 101, 0.22);
  color: #fc8181;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
}

.retry-btn:hover {
  background: rgba(245, 101, 101, 0.32);
  color: #ffffff;
}

.summary-chips {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 0.75rem;
}

.summary-chip {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.75rem 0.95rem;
  border-radius: var(--ui-radius-sm);
  background: var(--ui-glass-header-bg);
  border: 1px solid var(--ui-glass-border);
}

.chip-label {
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.65);
}

.chip-value {
  font-size: 1rem;
  font-weight: 700;
  color: #ffffff;
}

.chip-value.highlight {
  color: #68d391;
}

.media-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 1rem;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.media-wrapper video {
  max-width: 100%;
  max-height: 460px;
  border-radius: 8px;
  background: #000;
}

.audio-wrapper audio {
  width: 100%;
  max-width: 600px;
}

.result-actions {
  display: flex;
  justify-content: center;
  margin-top: 0.35rem;
}

.download-btn {
  padding: 0.875rem 1.75rem;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
  font-size: 0.98rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

.download-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(102, 126, 234, 0.4);
}

.hint-box {
  display: flex;
  gap: 0.75rem;
  padding: 1rem;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.hint-icon {
  font-size: 1.4rem;
  flex-shrink: 0;
}

.hint-content {
  flex: 1;
  color: #cbd5e0;
  font-size: 0.9rem;
  line-height: 1.6;
}

.hint-content p {
  margin: 0 0 0.45rem;
  color: #e2e8f0;
}

.hint-content ul {
  margin: 0;
  padding-left: 1.25rem;
}

.hint-content li {
  margin: 0.3rem 0;
}

@media (max-width: 768px) {
  .file-selection,
  .preset-cards {
    grid-template-columns: 1fr;
  }

  .action-section {
    flex-direction: column;
  }

  .merge-btn,
  .reset-btn {
    width: 100%;
  }

  .hint-box {
    flex-direction: column;
  }
}
</style>
