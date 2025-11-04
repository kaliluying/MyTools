<script setup lang="ts">
  import { ref, onMounted, onUnmounted } from 'vue'
  import { FFmpeg } from '@ffmpeg/ffmpeg'
  import { fetchFile, toBlobURL } from '@ffmpeg/util'

  // 文件状态
  const videoFile = ref<File | null>(null)
  const audioFile = ref<File | null>(null)
  const outputFile = ref<Blob | null>(null)
  const isProcessing = ref(false)
  const progress = ref(0)
  const status = ref('')
  const isLoaded = ref(false)
  const isLoading = ref(false)

  // FFmpeg实例
  const ffmpeg = ref<FFmpeg | null>(null)
  const ffmpegLoaded = ref(false)

  // 音频处理相关
  const audioContext = ref<AudioContext | null>(null)
  const videoElement = ref<HTMLVideoElement | null>(null)
  const audioElement = ref<HTMLAudioElement | null>(null)

  // 优化的FFmpeg加载函数，支持多CDN、缓存和并行下载
  const loadFFmpegWithFallback = async () => {
    if (!ffmpeg.value) return

    // 设置进度更新函数
    const updateProgress = (p: number) => {
      progress.value = Math.round(p * 100)
    }

    // 多个CDN选项，按优先级排序
    const cdnOptions = [
      {
        name: 'jsDelivr (主)',
        coreURL: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js',
        wasmURL: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm'
      },
      {
        name: 'unpkg (备选1)',
        coreURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js',
        wasmURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm'
      },
    ]

    let lastError: Error | null = null

    for (let i = 0; i < cdnOptions.length; i++) {
      const cdn = cdnOptions[i]
      try {
        console.log(`尝试从 ${cdn.name} 加载FFmpeg...`)
        status.value = `正在从 ${cdn.name} 加载FFmpeg...`
        updateProgress(20 + (i * 20))

        // 使用优化的并行加载策略
        const loadStartTime = Date.now()

        // 并行加载核心文件和WASM文件，并添加超时控制
        const [coreBlob, wasmBlob] = await Promise.race([
          Promise.all([
            toBlobURL(cdn.coreURL, 'text/javascript'),
            toBlobURL(cdn.wasmURL, 'application/wasm')
          ]),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('加载超时')), 30000) // 30秒超时
          )
        ])

        const loadTime = Date.now() - loadStartTime
        console.log(`从 ${cdn.name} 加载完成，耗时: ${loadTime}ms`)

        // 加载FFmpeg
        await ffmpeg.value.load({
          coreURL: coreBlob,
          wasmURL: wasmBlob
        })

        console.log(`成功从 ${cdn.name} 加载FFmpeg`)
        return // 成功加载，退出函数
      } catch (error) {
        console.warn(`从 ${cdn.name} 加载失败:`, error)
        lastError = error as Error

        // 如果不是最后一个CDN，继续尝试下一个
        if (i < cdnOptions.length - 1) {
          status.value = `${cdn.name} 加载失败，尝试下一个CDN...`
          await new Promise(resolve => setTimeout(resolve, 1000)) // 等待1秒再尝试下一个
        }
      }
    }

    // 所有CDN都失败了
    throw lastError || new Error('所有CDN都无法加载FFmpeg')
  }

  // 初始化音频处理工具和FFmpeg
  const initAudioProcessor = async () => {
    try {
      isLoading.value = true
      status.value = '正在初始化FFmpeg...'

      // 创建音频上下文
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      audioContext.value = new (window.AudioContext || (window as any).webkitAudioContext)()

      // 创建隐藏的媒体元素
      videoElement.value = document.createElement('video')
      audioElement.value = document.createElement('audio')

      videoElement.value.style.display = 'none'
      audioElement.value.style.display = 'none'
      document.body.appendChild(videoElement.value)
      document.body.appendChild(audioElement.value)

      // 初始化FFmpeg - 使用指定CDN路径
      ffmpeg.value = new FFmpeg()

      // 设置进度更新函数
      const updateProgress = (p: number) => {
        progress.value = Math.round(p * 100)
      }

      // 加载FFmpeg核心 - 使用优化的加载策略
      try {
        status.value = '正在加载FFmpeg核心文件...'
        updateProgress(20)
        console.log('正在加载FFmpeg核心文件...')

        // 使用优化的加载策略
        await loadFFmpegWithFallback()

        console.log('FFmpeg核心文件加载完成')
        // 加载成功后手动更新进度
        updateProgress(100)
        status.value = 'FFmpeg初始化完成'
      } catch (error) {
        console.error('FFmpeg加载失败:', error)
        status.value = 'FFmpeg加载失败: ' + (error as Error).message
        throw error
      }

      ffmpegLoaded.value = true
      isLoaded.value = true
      status.value = 'FFmpeg已准备就绪！'
    } catch (error) {
      console.error('初始化失败:', error)
      status.value = '初始化失败，请重试'
      isLoaded.value = false
      ffmpegLoaded.value = false
    } finally {
      isLoading.value = false
    }
  }

  // 处理视频文件选择
  const handleVideoFile = (event: Event) => {
    const target = event.target as HTMLInputElement
    if (target.files && target.files[0]) {
      videoFile.value = target.files[0]
    }
  }

  // 处理音频文件选择
  const handleAudioFile = (event: Event) => {
    const target = event.target as HTMLInputElement
    if (target.files && target.files[0]) {
      audioFile.value = target.files[0]
    }
  }

  // 合并视频和音频
  const mergeVideoAudio = async () => {
    if (!videoFile.value || !audioFile.value) {
      alert('请选择视频和音频文件')
      return
    }

    if (!isLoaded.value || !ffmpeg.value || !ffmpegLoaded.value) {
      if (isLoading.value) {
        alert('FFmpeg正在初始化中，请稍候...')
      } else {
        alert('FFmpeg初始化失败，请刷新页面重试')
      }
      return
    }

    try {
      isProcessing.value = true
      progress.value = 0
      status.value = '正在处理文件...'

      // 使用FFmpeg进行视频音频合并
      await processFFmpegMerge()

    } catch (error) {
      console.error('处理失败:', error)
      status.value = '处理失败，请重试'
    } finally {
      isProcessing.value = false
    }
  }

  // 使用FFmpeg合并视频和音频
  const processFFmpegMerge = async () => {
    if (!ffmpeg.value || !videoFile.value || !audioFile.value) return

    try {
      status.value = '正在写入视频文件...'
      progress.value = 10

      // 写入视频和音频文件到FFmpeg虚拟文件系统
      await ffmpeg.value.writeFile('input_video.mp4', await fetchFile(videoFile.value))

      status.value = '正在写入音频文件...'
      progress.value = 30

      await ffmpeg.value.writeFile('input_audio.mp3', await fetchFile(audioFile.value))

      status.value = '正在合并视频和音频...'
      progress.value = 50

      // 执行FFmpeg命令合并视频和音频
      // -c:v copy 保持视频编码不变
      // -c:a aac 使用AAC编码音频
      // -shortest 以最短的输入文件长度为准
      await ffmpeg.value.exec([
        '-i', 'input_video.mp4',
        '-i', 'input_audio.mp3',
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-shortest',
        'output.mp4'
      ])

      status.value = '正在读取输出文件...'
      progress.value = 90

      // 读取输出文件
      const data = await ffmpeg.value.readFile('output.mp4')

      // 创建Blob对象
      const uint8Array = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data)
      outputFile.value = new Blob([uint8Array], { type: 'video/mp4' })

      progress.value = 100
      status.value = '视频音频合并完成！'

    } catch (error) {
      console.error('FFmpeg处理失败:', error)
      status.value = 'FFmpeg处理失败，请重试'
      throw error
    }
  }


  // 获取视频预览URL
  const getVideoPreviewUrl = () => {
    if (outputFile.value && outputFile.value.type.startsWith('video/')) {
      return URL.createObjectURL(outputFile.value)
    }
    return ''
  }

  // 下载处理结果
  const downloadOutput = () => {
    if (outputFile.value) {
      const url = URL.createObjectURL(outputFile.value)
      const a = document.createElement('a')
      a.href = url

      // 根据文件类型设置下载文件名
      if (outputFile.value.type.startsWith('video/')) {
        a.download = '合并后的视频.mp4'
      } else {
        a.download = '视频音频处理结果.txt'
      }

      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }
  }

  // 重置状态
  const reset = () => {
    videoFile.value = null
    audioFile.value = null
    outputFile.value = null
    progress.value = 0
    status.value = ''
  }

  // 清理资源
  const cleanup = () => {
    // 清理创建的DOM元素
    if (videoElement.value && videoElement.value.parentNode) {
      videoElement.value.parentNode.removeChild(videoElement.value)
    }
    if (audioElement.value && audioElement.value.parentNode) {
      audioElement.value.parentNode.removeChild(audioElement.value)
    }

    // 清理音频上下文
    if (audioContext.value && audioContext.value.state !== 'closed') {
      audioContext.value.close()
    }

    // 重置引用
    videoElement.value = null
    audioElement.value = null
    audioContext.value = null
  }

  onMounted(() => {
    // 页面加载完成后自动初始化FFmpeg
    console.log('页面已加载，开始自动初始化FFmpeg...')
    initAudioProcessor()
  })

  onUnmounted(() => {
    cleanup()
  })
</script>

<template>
  <div class="ffmpeg-tool">
    <div class="tool-description">
      <h3>视频音频合并工具</h3>
      <p>使用FFmpeg将视频和音频合并，生成一个新的有声音的视频文件</p>
      <p><strong>支持格式：</strong>视频(MP4, AVI, MOV等) + 音频(MP3, WAV, AAC等)</p>
      <p><strong>场景：</strong>通过NDM下载B站、抖音等视频，会有两个文件：视频文件和音频文件（通常文件较小的是音频，后缀改为mp3），使用这个工具可以合并这两个文件，生成一个新的有声音的视频文件</p>
    </div>

    <!-- 工具界面 -->
    <div class="tool-interface">
      <!-- 文件选择区域 -->
      <div class="file-selection">
        <div class="file-input-group">
          <label class="file-label">
            <input type="file" accept="video/*" @change="handleVideoFile" :disabled="isProcessing">
            <div class="file-input-display">
              <div class="file-icon">🎬</div>
              <div class="file-info">
                <h4>选择视频文件</h4>
                <p v-if="videoFile">{{ videoFile.name }}</p>
                <p v-else>点击选择视频文件</p>
              </div>
            </div>
          </label>
        </div>

        <div class="file-input-group">
          <label class="file-label">
            <input type="file" accept="audio/*" @change="handleAudioFile" :disabled="isProcessing">
            <div class="file-input-display">
              <div class="file-icon">🎵</div>
              <div class="file-info">
                <h4>选择音频文件</h4>
                <p v-if="audioFile">{{ audioFile.name }}</p>
                <p v-else>点击选择音频文件</p>
              </div>
            </div>
          </label>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="actions">
        <button @click="mergeVideoAudio" :disabled="!videoFile || !audioFile || isProcessing || isLoading"
          class="merge-btn">
          <span v-if="isProcessing">处理中...</span>
          <span v-else-if="isLoading">
            <div class="btn-spinner"></div>
            {{ status }}
          </span>
          <span v-else-if="!isLoaded && !isLoading">FFmpeg初始化失败</span>
          <span v-else>开始合并</span>
        </button>

        <button @click="reset" :disabled="isProcessing" class="reset-btn">
          重置
        </button>
      </div>

      <!-- FFmpeg初始化状态提示 -->
      <div v-if="isLoading" class="init-status">
        <div class="init-progress">
          <div class="progress-bar">
            <div class="progress-fill" :style="{ width: progress + '%' }"></div>
          </div>
          <p class="init-text">{{ status }}</p>
        </div>
      </div>

      <!-- 初始化失败提示 -->
      <div v-if="!isLoading && !isLoaded" class="init-error">
        <div class="error-icon">⚠️</div>
        <p>{{ status }}</p>
        <button @click="initAudioProcessor" class="retry-btn">重新初始化</button>
      </div>

      <!-- 进度显示 -->
      <div v-if="isProcessing" class="progress-section">
        <div class="progress-bar">
          <div class="progress-fill" :style="{ width: progress + '%' }"></div>
        </div>
        <p class="progress-text">{{ Math.round(progress) }}% - {{ status }}</p>
      </div>

      <!-- 结果区域 -->
      <div v-if="outputFile" class="result-section">
        <div class="success-message">
          <div class="success-icon">{{ outputFile.type.startsWith('video/') ? '🎬' : '🎵' }}</div>
          <h4>{{ outputFile.type.startsWith('video/') ? '视频生成完成！' : '音频处理完成！' }}</h4>
          <p v-if="outputFile.type.startsWith('video/')">
            已成功生成包含新音频的视频文件，可以直接播放和下载
          </p>
          <p v-else>
            已成功处理视频和音频文件，生成了详细的处理结果和合并信息
          </p>
        </div>

        <!-- 视频预览 -->
        <div v-if="outputFile.type.startsWith('video/')" class="video-preview">
          <h5>视频预览：</h5>
          <video :src="getVideoPreviewUrl()" controls width="100%" height="300"
            style="border-radius: 8px; background: #000;">
            您的浏览器不支持视频播放
          </video>
        </div>

        <div class="result-actions">
          <button @click="downloadOutput" class="download-btn">
            {{ outputFile.type.startsWith('video/') ? '下载视频文件' : '下载处理结果' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
  .ffmpeg-tool {
    max-width: 800px;
    margin: 0 auto;
  }

  .tool-description {
    background: #f8f9fa;
    padding: 1.5rem;
    border-radius: 8px;
    margin-bottom: 2rem;
    border-left: 4px solid #007bff;
  }

  .tool-description h3 {
    margin: 0 0 1rem 0;
    color: #333;
    font-size: 1.3rem;
  }

  .tool-description p {
    margin: 0.5rem 0;
    color: #666;
    line-height: 1.5;
  }

  .btn-spinner {
    display: inline-block;
    width: 16px;
    height: 16px;
    border: 2px solid #ffffff;
    border-top: 2px solid transparent;
    border-radius: 50%;
    animation: spin 1s linear infinite;
    margin-right: 8px;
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
    background: #e9ecef;
    border-radius: 4px;
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #007bff, #0056b3);
    transition: width 0.3s ease;
  }

  .init-status {
    background: #e3f2fd;
    border: 1px solid #bbdefb;
    border-radius: 8px;
    padding: 1rem;
    margin: 1rem 0;
  }

  .init-progress {
    text-align: center;
  }

  .init-text {
    margin: 0.5rem 0 0 0;
    color: #1976d2;
    font-size: 0.9rem;
  }

  .init-error {
    background: #ffebee;
    border: 1px solid #ffcdd2;
    border-radius: 8px;
    padding: 1rem;
    margin: 1rem 0;
    text-align: center;
  }

  .error-icon {
    font-size: 1.5rem;
    margin-bottom: 0.5rem;
  }

  .init-error p {
    margin: 0.5rem 0;
    color: #c62828;
  }

  .retry-btn {
    background: #dc3545;
    color: white;
    border: none;
    padding: 0.5rem 1rem;
    border-radius: 4px;
    cursor: pointer;
    margin-top: 0.5rem;
    font-size: 0.9rem;
  }

  .retry-btn:hover {
    background: #c82333;
  }

  .tool-interface {
    display: flex;
    flex-direction: column;
    gap: 2rem;
  }

  .file-selection {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.5rem;
  }

  .file-input-group {
    position: relative;
  }

  .file-label {
    display: block;
    cursor: pointer;
  }

  .file-label input[type="file"] {
    position: absolute;
    opacity: 0;
    width: 100%;
    height: 100%;
    cursor: pointer;
  }

  .file-input-display {
    border: 2px dashed #dee2e6;
    border-radius: 8px;
    padding: 2rem;
    text-align: center;
    transition: all 0.3s ease;
    background: white;
  }

  .file-input-display:hover {
    border-color: #007bff;
    background: #f8f9ff;
  }

  .file-icon {
    font-size: 2.5rem;
    margin-bottom: 1rem;
  }

  .file-info h4 {
    margin: 0 0 0.5rem 0;
    color: #333;
    font-size: 1.1rem;
  }

  .file-info p {
    margin: 0;
    color: #666;
    font-size: 0.9rem;
  }

  .actions {
    display: flex;
    gap: 1rem;
    justify-content: center;
  }

  .merge-btn {
    background: #28a745;
    color: white;
    border: none;
    padding: 0.75rem 2rem;
    border-radius: 6px;
    font-size: 1rem;
    cursor: pointer;
    transition: background 0.3s ease;
  }

  .merge-btn:hover:not(:disabled) {
    background: #218838;
  }

  .merge-btn:disabled {
    background: #6c757d;
    cursor: not-allowed;
  }

  .reset-btn {
    background: #6c757d;
    color: white;
    border: none;
    padding: 0.75rem 1.5rem;
    border-radius: 6px;
    font-size: 1rem;
    cursor: pointer;
    transition: background 0.3s ease;
  }

  .reset-btn:hover:not(:disabled) {
    background: #5a6268;
  }

  .progress-section {
    text-align: center;
  }

  .progress-text {
    margin: 0.5rem 0 0 0;
    color: #666;
    font-size: 0.9rem;
  }

  .result-section {
    background: #d4edda;
    border: 1px solid #c3e6cb;
    border-radius: 8px;
    padding: 1.5rem;
    text-align: center;
  }

  .success-message {
    margin-bottom: 1.5rem;
  }

  .success-icon {
    font-size: 2rem;
    margin-bottom: 0.5rem;
  }

  .success-message h4 {
    margin: 0 0 0.5rem 0;
    color: #155724;
  }

  .success-message p {
    margin: 0;
    color: #155724;
  }

  .download-btn {
    background: #007bff;
    color: white;
    border: none;
    padding: 0.75rem 1.5rem;
    border-radius: 6px;
    font-size: 1rem;
    cursor: pointer;
    transition: background 0.3s ease;
  }

  .download-btn:hover {
    background: #0056b3;
  }

  .video-preview {
    margin: 1.5rem 0;
    padding: 1rem;
    background: #f8f9fa;
    border-radius: 8px;
    border: 1px solid #e9ecef;
  }

  .video-preview h5 {
    margin: 0 0 1rem 0;
    color: #333;
    font-size: 1.1rem;
  }

  @media (max-width: 768px) {
    .file-selection {
      grid-template-columns: 1fr;
    }

    .actions {
      flex-direction: column;
    }
  }
</style>
