<script setup lang="ts">
  import { ref, watch, computed, onUnmounted } from 'vue'
  import { useMessage } from 'naive-ui'
  import QRCode from 'qrcode'
  import jsQR from 'jsqr'
  import { copyTextWithFeedback } from '@/utils/clipboard'

  // Naive UI 消息提示
  const message = useMessage()

  // 模式：生成或解析
  const mode = ref<'generate' | 'decode'>('generate')

  // 生成模式相关
  const inputText = ref('')
  const qrCodeDataUrl = ref('')
  const qrSize = ref(256)
  const isGenerating = ref(false)

  // 解析模式相关
  const uploadedFile = ref<File | null>(null)
  const decodedText = ref('')
  const isDecoding = ref(false)
  const previewImage = ref('')

  // 尺寸选项
  const sizeOptions = [
    { value: 128, label: '128x128 (小)' },
    { value: 256, label: '256x256 (中)' },
    { value: 512, label: '512x512 (大)' },
    { value: 1024, label: '1024x1024 (超大)' }
  ]

  // 生成二维码
  const generateQRCode = async () => {
    if (!inputText.value.trim()) {
      qrCodeDataUrl.value = ''
      return
    }

    try {
      isGenerating.value = true
      const dataUrl = await QRCode.toDataURL(inputText.value, {
        width: qrSize.value,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      })
      qrCodeDataUrl.value = dataUrl
    } catch (error) {
      console.error('生成二维码失败:', error)
      qrCodeDataUrl.value = ''
    } finally {
      isGenerating.value = false
    }
  }

  // 监听输入变化，自动生成（防抖）
  let generateTimer: ReturnType<typeof setTimeout> | null = null
  watch([inputText, qrSize], () => {
    if (generateTimer) {
      clearTimeout(generateTimer)
    }
    generateTimer = setTimeout(() => {
      if (mode.value === 'generate') {
        generateQRCode()
      }
    }, 500)
  })

  // 下载二维码
  const downloadQRCode = () => {
    if (!qrCodeDataUrl.value) return

    const link = document.createElement('a')
    link.href = qrCodeDataUrl.value
    link.download = `qrcode-${qrSize.value}x${qrSize.value}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // 复制二维码图片
  const copyQRCode = async () => {
    if (!qrCodeDataUrl.value) return

    try {
      const response = await fetch(qrCodeDataUrl.value)
      if (!response.ok) throw new Error('Failed to fetch image')
      const blob = await response.blob()
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ])
      message.success('已复制到剪贴板')
    } catch (error) {
      console.error('复制失败:', error)
      message.error('复制失败，请重试')
    }
  }

  // 处理文件上传
  const handleFileUpload = (event: Event) => {
    const target = event.target as HTMLInputElement
    const file = target.files?.[0]
    if (file) {
      uploadedFile.value = file
      decodedText.value = ''

      // 创建预览
      const reader = new FileReader()
      reader.onload = (e) => {
        const result = e.target?.result
        if (typeof result === 'string') {
          previewImage.value = result
          decodeQRCode(result)
        }
      }
      reader.onerror = () => {
        console.error('读取图片失败')
        message.error('读取图片失败，请重试')
      }
      reader.readAsDataURL(file)
    }
    target.value = ''
  }

  // 解析二维码
  const decodeQRCode = async (imageDataUrl: string) => {
    if (!imageDataUrl) return

    try {
      isDecoding.value = true
      decodedText.value = ''

      // 创建图片元素
      const img = new Image()

      await new Promise((resolve, reject) => {
        img.onload = resolve
        img.onerror = reject
        img.src = imageDataUrl
      })

      // 创建 canvas
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        throw new Error('无法创建 canvas 上下文')
      }

      canvas.width = img.width
      canvas.height = img.height
      ctx.drawImage(img, 0, 0)

      // 获取图像数据
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)

      // 使用 jsQR 解析
      const code = jsQR(imageData.data, imageData.width, imageData.height)

      if (code) {
        decodedText.value = code.data
      } else {
        decodedText.value = '未检测到二维码，请确保图片清晰且包含有效的二维码'
      }
    } catch (error) {
      console.error('解析二维码失败:', error)
      decodedText.value = '解析失败，请重试'
    } finally {
      isDecoding.value = false
    }
  }

  // 复制解析结果
  const copyDecodedText = async () => {
    await copyTextWithFeedback(decodedText.value, message)
  }

  // 清除文件
  const clearFile = () => {
    uploadedFile.value = null
    previewImage.value = ''
    decodedText.value = ''
  }

  // 切换模式
  const switchMode = (newMode: 'generate' | 'decode') => {
    mode.value = newMode
    if (newMode === 'generate' && inputText.value.trim()) {
      generateQRCode()
    }
  }

  // 判断是否为链接
  const isLink = (text: string): boolean => {
    try {
      const url = new URL(text)
      return url.protocol === 'http:' || url.protocol === 'https:'
    } catch {
      return false
    }
  }

  // 判断是否为手机号（简单判断）
  const isPhoneNumber = (text: string): boolean => {
    return /^1[3-9]\d{9}$/.test(text.trim())
  }

  // 获取输入类型提示
  const getInputType = (): string => {
    if (!inputText.value.trim()) return ''
    if (isLink(inputText.value)) return '🔗 链接'
    if (isPhoneNumber(inputText.value)) return '📱 手机号'
    return '📝 文本'
  }

  // 使用计算属性缓存输入类型，避免模板中重复调用
  const inputTypeHint = computed(() => getInputType())

  onUnmounted(() => {
    if (generateTimer) {
      clearTimeout(generateTimer)
      generateTimer = null
    }
  })
</script>

<template>
  <div class="qrcode-tool">
    <!-- 模式切换 -->
    <div class="section mode-section">
      <div class="mode-buttons">
        <button :class="['mode-btn', { active: mode === 'generate' }]" @click="switchMode('generate')">
          <span class="mode-icon">✨</span>
          <span>生成二维码</span>
        </button>
        <button :class="['mode-btn', { active: mode === 'decode' }]" @click="switchMode('decode')">
          <span class="mode-icon">🔍</span>
          <span>解析二维码</span>
        </button>
      </div>
    </div>

    <!-- 生成模式 -->
    <div v-if="mode === 'generate'" class="generate-section">
      <!-- 输入区域 -->
      <div class="section input-section">
        <div class="section-title">输入内容</div>
        <div class="input-wrapper">
          <textarea v-model="inputText" class="text-input" placeholder="输入文本、链接或手机号..." rows="4"></textarea>
          <div v-if="inputTypeHint" class="input-type-hint">{{ inputTypeHint }}</div>
        </div>
      </div>

      <!-- 尺寸选择 -->
      <div class="section size-section">
        <div class="section-title">二维码尺寸</div>
        <div class="size-buttons">
          <button v-for="size in sizeOptions" :key="size.value" :class="['size-btn', { active: qrSize === size.value }]"
            @click="qrSize = size.value">
            {{ size.label }}
          </button>
        </div>
      </div>

      <!-- 生成结果 -->
      <div v-if="qrCodeDataUrl" class="section result-section">
        <div class="result-header">
          <div class="section-title">生成的二维码</div>
          <div class="result-actions">
            <button class="action-btn copy-btn" @click="copyQRCode" title="复制图片">
              📋 复制
            </button>
            <button class="action-btn download-btn" @click="downloadQRCode" title="下载">
              💾 下载
            </button>
          </div>
        </div>
        <div class="qr-preview">
          <img :src="qrCodeDataUrl" alt="生成的二维码" class="qr-image" />
        </div>
      </div>

      <!-- 生成提示 -->
      <div v-if="!inputText.trim()" class="section hint-section">
        <div class="hint-box">
          <div class="hint-icon">💡</div>
          <div class="hint-content">
            <p><strong>使用场景：</strong></p>
            <ul>
              <li>分享链接：输入网址生成二维码，方便他人扫码访问</li>
              <li>保存信息：将手机号、地址等重要信息生成二维码保存</li>
              <li>快速传输：将文本内容转换为二维码，通过扫码快速获取</li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <!-- 解析模式 -->
    <div v-if="mode === 'decode'" class="decode-section">
      <!-- 文件上传 -->
      <div class="section upload-section">
        <div class="section-title">上传二维码图片</div>
        <div class="file-upload-wrapper">
          <input type="file" id="qr-file-input" class="file-input" accept="image/*" @change="handleFileUpload" />
          <label for="qr-file-input" class="file-label">
            <span class="file-icon">📁</span>
            <span v-if="uploadedFile" class="file-name">{{ uploadedFile.name }}</span>
            <span v-else class="file-placeholder">点击选择图片或拖拽图片到此处</span>
            <button v-if="uploadedFile" class="clear-file-btn" @click.stop="clearFile">✕</button>
          </label>
        </div>
      </div>

      <!-- 预览和解析结果 -->
      <div v-if="previewImage" class="section preview-section">
        <div class="section-title">图片预览</div>
        <div class="image-preview">
          <img :src="previewImage" alt="上传的二维码" class="preview-image" />
        </div>
      </div>

      <!-- 解析结果 -->
      <div v-if="decodedText" class="section decode-result-section">
        <div class="result-header">
          <div class="section-title">解析结果</div>
          <button class="action-btn copy-btn" @click="copyDecodedText" title="复制">
            📋 复制
          </button>
        </div>
        <div class="decoded-text"
          :class="{ 'error-text': decodedText.includes('未检测到') || decodedText.includes('解析失败') }">
          {{ decodedText }}
        </div>
        <div v-if="decodedText && !decodedText.includes('未检测到') && !decodedText.includes('解析失败')" class="text-actions">
          <a v-if="isLink(decodedText)" :href="decodedText" target="_blank" rel="noopener noreferrer" class="link-btn">
            🔗 打开链接
          </a>
          <a v-if="isPhoneNumber(decodedText)" :href="`tel:${decodedText}`" class="link-btn">
            📞 拨打电话
          </a>
        </div>
      </div>

      <!-- 解析中提示 -->
      <div v-if="isDecoding" class="section decoding-section">
        <div class="decoding-indicator">
          <div class="spinner"></div>
          <p>正在解析二维码...</p>
        </div>
      </div>

      <!-- 解析提示 -->
      <div v-if="!uploadedFile" class="section hint-section">
        <div class="hint-box">
          <div class="hint-icon">💡</div>
          <div class="hint-content">
            <p><strong>使用场景：</strong></p>
            <ul>
              <li>查看原文：扫码后想查看二维码中的原始内容</li>
              <li>验证信息：确认二维码中包含的信息是否正确</li>
              <li>提取数据：从二维码图片中提取文本、链接等信息</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
  .qrcode-tool {
    max-width: 900px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 1.75rem;
    padding: 2.25rem 0 1.75rem;
  }

  /* 通用区块样式 */
  .section {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding-top: 0.5rem;
  }

  .generate-section,
  .decode-section {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .section-title {
    font-size: 0.9rem;
    font-weight: 600;
    color: #718096;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 0.25rem;
  }

  /* 模式选择 */
  .mode-buttons {
    display: flex;
    gap: 0.75rem;
  }

  .mode-btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 1rem 1.5rem;
    border: none;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.05);
    cursor: pointer;
    transition: all 0.2s ease;
    font-weight: 500;
    color: #cbd5e0;
    font-size: 0.95rem;
  }

  .mode-btn:hover {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.08);
    transform: translateY(-1px);
  }

  .mode-btn.active {
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
  }

  .mode-icon {
    font-size: 1.1rem;
  }

  /* 输入区域 */
  .input-wrapper {
    position: relative;
  }

  .text-input {
    width: 100%;
    padding: 1rem;
    border: none;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    font-size: 0.95rem;
    font-family: inherit;
    resize: vertical;
    transition: all 0.2s ease;
    color: #e2e8f0;
    min-height: 100px;
    box-sizing: border-box;
  }

  .text-input:focus {
    outline: none;
    background: rgba(255, 255, 255, 0.12);
    box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.3);
  }

  .text-input::placeholder {
    color: #718096;
  }

  .input-type-hint {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
    padding: 0.25rem 0.5rem;
    background: rgba(102, 126, 234, 0.2);
    border-radius: 6px;
    font-size: 0.75rem;
    color: #a0aec0;
  }

  /* 尺寸选择 */
  .size-buttons {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.5rem;
  }

  .size-btn {
    padding: 0.75rem 1rem;
    border: none;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.05);
    cursor: pointer;
    transition: all 0.2s ease;
    font-weight: 500;
    color: #cbd5e0;
    font-size: 0.9rem;
  }

  .size-btn:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #ffffff;
  }

  .size-btn.active {
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);
  }

  /* 文件上传 */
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

  .clear-file-btn {
    width: 1.75rem;
    height: 1.75rem;
    border: none;
    border-radius: 50%;
    background: rgba(245, 101, 101, 0.2);
    color: #f56565;
    cursor: pointer;
    font-size: 0.875rem;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s ease;
    flex-shrink: 0;
  }

  .clear-file-btn:hover {
    background: rgba(245, 101, 101, 0.3);
    transform: scale(1.1);
  }

  /* 结果显示 */
  .result-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 0.25rem;
  }

  .result-actions {
    display: flex;
    gap: 0.5rem;
  }

  .action-btn {
    padding: 0.5rem 1rem;
    border: none;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.08);
    color: #cbd5e0;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .action-btn:hover {
    background: rgba(255, 255, 255, 0.12);
    color: #ffffff;
    transform: translateY(-1px);
  }

  .download-btn {
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
  }

  .download-btn:hover {
    background: linear-gradient(135deg, #5568d3, #653a8f);
  }

  .copy-btn {
    background: rgba(255, 255, 255, 0.08);
  }

  /* 二维码预览 */
  .qr-preview {
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 1rem;
    background: rgba(255, 255, 255, 0.05);
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    margin-top: 0.5rem;
  }

  .qr-image {
    max-width: 100%;
    height: auto;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  }

  /* 图片预览 */
  .image-preview {
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 0.75rem;
    background: rgba(255, 255, 255, 0.05);
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    margin-top: 0.5rem;
  }

  .preview-image {
    max-width: 100%;
    max-height: 400px;
    height: auto;
    border-radius: 8px;
  }

  /* 解析结果 */
  .decoded-text {
    font-family: 'Courier New', monospace;
    font-size: 0.9rem;
    color: #e2e8f0;
    background: rgba(255, 255, 255, 0.05);
    padding: 1rem;
    border-radius: 10px;
    word-break: break-all;
    line-height: 1.6;
    border: none;
    box-sizing: border-box;
    white-space: pre-wrap;
  }

  .decoded-text.error-text {
    color: #fc8181;
    background: rgba(245, 101, 101, 0.1);
  }

  .text-actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.5rem;
    flex-wrap: wrap;
  }

  .link-btn {
    padding: 0.5rem 1rem;
    border-radius: 8px;
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    text-decoration: none;
    font-size: 0.875rem;
    font-weight: 500;
    transition: all 0.2s ease;
    display: inline-block;
  }

  .link-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
  }

  /* 解析中提示 */
  .decoding-indicator {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    padding: 1.5rem;
    color: #cbd5e0;
  }

  .spinner {
    width: 40px;
    height: 40px;
    border: 3px solid rgba(102, 126, 234, 0.2);
    border-top: 3px solid #667eea;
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
    .qrcode-tool {
      gap: 1.25rem;
    }

    .mode-buttons {
      flex-direction: column;
    }

    .size-buttons {
      grid-template-columns: repeat(2, 1fr);
    }

    .result-header {
      flex-direction: column;
      align-items: flex-start;
    }

    .result-actions {
      width: 100%;
    }

    .action-btn {
      flex: 1;
    }

    .hint-box {
      flex-direction: column;
    }
  }
</style>
