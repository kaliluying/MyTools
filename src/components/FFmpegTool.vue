<script setup lang="ts">
  import { ref, watch, onMounted, onUnmounted } from 'vue'
  import { FFmpeg } from '@ffmpeg/ffmpeg'
  import { fetchFile, toBlobURL } from '@ffmpeg/util'
  import { useMessage } from 'naive-ui'
  import localCoreURL from '@ffmpeg/core?url'
  import localWasmURL from '@ffmpeg/core/wasm?url'

  const message = useMessage()

  // 文件状态
  const videoFile = ref<File | null>(null)
  const audioFile = ref<File | null>(null)
  const outputFile = ref<Blob | null>(null)
  const videoPreviewUrl = ref('')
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

  const updateProgress = (percent: number) => {
    progress.value = Math.min(100, Math.max(0, Math.round(percent)))
  }

  const revokeVideoPreviewUrl = () => {
    if (videoPreviewUrl.value) {
      URL.revokeObjectURL(videoPreviewUrl.value)
      videoPreviewUrl.value = ''
    }
  }

  watch(outputFile, (file) => {
    revokeVideoPreviewUrl()
    if (file && file.type.startsWith('video/')) {
      videoPreviewUrl.value = URL.createObjectURL(file)
    }
  })

  // 优化的FFmpeg加载函数，优先加载本地打包资源，失败时回退到CDN
  const loadFFmpegWithFallback = async () => {
    if (!ffmpeg.value) return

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
      const source = coreSources[i]
      try {
        console.log(`尝试从 ${source.name} 加载FFmpeg...`)
        status.value = `正在从 ${source.name} 加载FFmpeg...`
        updateProgress(20 + i * 20)

        // 使用优化的并行加载策略
        const loadStartTime = Date.now()

        // 并行加载核心文件和WASM文件，并添加超时控制
        const [coreBlob, wasmBlob] = await Promise.race([
          Promise.all([
            toBlobURL(source.coreURL, 'text/javascript'),
            toBlobURL(source.wasmURL, 'application/wasm'),
          ]),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('加载超时')), 30000) // 30秒超时
          ),
        ])

        const loadTime = Date.now() - loadStartTime
        console.log(`从 ${source.name} 加载完成，耗时: ${loadTime}ms`)

        // 加载FFmpeg
        await ffmpeg.value.load({
          coreURL: coreBlob,
          wasmURL: wasmBlob,
        })

        console.log(`成功从 ${source.name} 加载FFmpeg`)
        return // 成功加载，退出函数
      } catch (error) {
        console.warn(`从 ${source.name} 加载失败:`, error)
        lastError = error as Error

        // 如果不是最后一个源，继续尝试下一个
        if (i < coreSources.length - 1) {
          status.value = `${source.name} 加载失败，尝试下一个源...`
          await new Promise((resolve) => setTimeout(resolve, 1000))
        }
      }
    }

    // 所有源都失败了
    throw lastError || new Error('无法加载FFmpeg核心文件')
  }

  // 初始化音频处理工具和FFmpeg
  const initAudioProcessor = async () => {
    try {
      cleanup()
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

      // 初始化FFmpeg
      ffmpeg.value = new FFmpeg()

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
      message.warning('请选择视频和音频文件')
      return
    }

    if (!isLoaded.value || !ffmpeg.value || !ffmpegLoaded.value) {
      if (isLoading.value) {
        message.warning('FFmpeg正在初始化中，请稍候...')
      } else {
        message.error('FFmpeg初始化失败，请刷新页面重试')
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
    revokeVideoPreviewUrl()

    if (ffmpeg.value) {
      ffmpeg.value.terminate()
      ffmpeg.value = null
      ffmpegLoaded.value = false
      isLoaded.value = false
    }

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
    <!-- 文件选择区域 -->
    <div class="section file-section">
      <div class="section-title">选择文件</div>
      <div class="file-selection">
        <div class="file-input-group">
          <input type="file" id="video-input" accept="video/*" @change="handleVideoFile" :disabled="isProcessing"
            class="file-input">
          <label for="video-input" class="file-label">
            <span class="file-icon">🎬</span>
            <span v-if="videoFile" class="file-name">{{ videoFile.name }}</span>
            <span v-else class="file-placeholder">点击选择视频文件</span>
          </label>
        </div>

        <div class="file-input-group">
          <input type="file" id="audio-input" accept="audio/*" @change="handleAudioFile" :disabled="isProcessing"
            class="file-input">
          <label for="audio-input" class="file-label">
            <span class="file-icon">🎵</span>
            <span v-if="audioFile" class="file-name">{{ audioFile.name }}</span>
            <span v-else class="file-placeholder">点击选择音频文件</span>
          </label>
        </div>
      </div>
    </div>

    <!-- 操作按钮 -->
    <div class="section action-section">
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
      <button @click="initAudioProcessor" class="retry-btn">重新初始化</button>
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
        <div class="section-title">视频预览</div>
        <div class="video-wrapper">
          <video :src="videoPreviewUrl" controls>
            您的浏览器不支持视频播放
          </video>
        </div>
      </div>

      <div class="result-actions">
        <button @click="downloadOutput" class="download-btn">
          {{ outputFile.type.startsWith('video/') ? '💾 下载视频文件' : '💾 下载处理结果' }}
        </button>
      </div>
    </div>

    <!-- 使用提示 -->
    <div v-if="!outputFile && !isProcessing" class="section hint-section">
      <div class="hint-box">
        <div class="hint-icon">💡</div>
        <div class="hint-content">
          <p><strong>使用场景：</strong></p>
          <ul>
            <li>通过NDM下载B站、抖音等视频，会有两个文件：视频文件和音频文件</li>
            <li>通常文件较小的是音频，后缀改为mp3</li>
            <li>使用这个工具可以合并这两个文件，生成一个新的有声音的视频文件</li>
          </ul>
          <p style="margin-top: 0.75rem;"><strong>支持格式：</strong>视频(MP4, AVI, MOV等) + 音频(MP3, WAV, AAC等)</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
  .ffmpeg-tool {
    max-width: 900px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  /* 通用区块样式 */
  .section {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .section-title {
    font-size: 0.9rem;
    font-weight: 600;
    color: #718096;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 0.5rem;
  }

  /* 文件选择 */
  .file-selection {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 1rem;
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
    gap: 0.75rem;
    padding: 1rem 1.25rem;
    border: none;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    cursor: pointer;
    transition: all 0.2s ease;
    position: relative;
  }

  .file-label:hover {
    background: rgba(255, 255, 255, 0.12);
    transform: translateY(-1px);
  }

  .file-icon {
    font-size: 1.25rem;
    flex-shrink: 0;
  }

  .file-name,
  .file-placeholder {
    flex: 1;
    color: #cbd5e0;
    font-size: 0.95rem;
    word-break: break-all;
  }

  .file-placeholder {
    color: #718096;
  }

  /* 操作按钮 */
  .action-section {
    align-items: center;
    flex-direction: row;
    justify-content: center;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .merge-btn {
    padding: 1rem 2rem;
    border: none;
    border-radius: 10px;
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    font-size: 1rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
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
    padding: 1rem 1.5rem;
    border: none;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    color: #cbd5e0;
    font-size: 1rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .reset-btn:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.12);
    color: #ffffff;
    transform: translateY(-1px);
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

  /* 进度条 */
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
    transition: width 0.3s ease;
    border-radius: 4px;
  }

  .progress-text {
    margin: 0.5rem 0 0 0;
    color: #cbd5e0;
    font-size: 0.9rem;
    text-align: center;
  }

  /* 初始化状态 */
  .init-status {
    align-items: center;
  }

  .init-progress {
    text-align: center;
  }

  .init-text {
    margin: 0.5rem 0 0 0;
    color: #cbd5e0;
    font-size: 0.9rem;
  }

  .init-error {
    align-items: center;
    text-align: center;
    padding: 1.5rem;
    background: rgba(245, 101, 101, 0.1);
    border-radius: 10px;
    border: 1px solid rgba(245, 101, 101, 0.2);
  }

  .error-icon {
    font-size: 2rem;
    margin-bottom: 0.5rem;
  }

  .init-error p {
    margin: 0.5rem 0;
    color: #fc8181;
  }

  .retry-btn {
    margin-top: 0.75rem;
    padding: 0.75rem 1.5rem;
    border: none;
    border-radius: 8px;
    background: rgba(245, 101, 101, 0.2);
    color: #fc8181;
    font-size: 0.9rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .retry-btn:hover {
    background: rgba(245, 101, 101, 0.3);
    color: #ffffff;
    transform: translateY(-1px);
  }

  /* 结果显示 */
  .result-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .success-message {
    text-align: center;
    margin-bottom: 1.5rem;
  }

  .success-icon {
    font-size: 2.5rem;
    margin-bottom: 0.75rem;
  }

  .success-message h4 {
    margin: 0 0 0.5rem 0;
    color: #e2e8f0;
    font-size: 1.2rem;
    font-weight: 600;
  }

  .success-message p {
    margin: 0;
    color: #cbd5e0;
    font-size: 0.95rem;
    line-height: 1.6;
  }

  /* 视频预览 */
  .video-preview {
    margin-top: 1rem;
  }

  .video-wrapper {
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 1rem;
    background: rgba(255, 255, 255, 0.05);
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    margin-top: 0.5rem;
  }

  .video-wrapper video {
    max-width: 100%;
    max-height: 500px;
    border-radius: 8px;
    background: #000;
  }

  .result-actions {
    display: flex;
    justify-content: center;
    margin-top: 1rem;
  }

  .download-btn {
    padding: 0.875rem 1.75rem;
    border: none;
    border-radius: 10px;
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    font-size: 1rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .download-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(102, 126, 234, 0.4);
  }

  /* 提示框 */
  .hint-section {
    margin-top: 1rem;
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
    font-size: 1.5rem;
    flex-shrink: 0;
  }

  .hint-content {
    flex: 1;
    color: #cbd5e0;
    font-size: 0.9rem;
    line-height: 1.6;
  }

  .hint-content p {
    margin: 0 0 0.5rem 0;
    color: #e2e8f0;
  }

  .hint-content ul {
    margin: 0;
    padding-left: 1.25rem;
  }

  .hint-content li {
    margin: 0.375rem 0;
  }

  /* 响应式设计 */
  @media (max-width: 768px) {
    .ffmpeg-tool {
      gap: 1.25rem;
    }

    .file-selection {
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
