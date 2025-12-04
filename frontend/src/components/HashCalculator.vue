<script setup lang="ts">
  import { ref } from 'vue'

  // 支持的哈希算法
  const hashAlgorithms = [
    { value: 'SHA-1', name: 'SHA-1', icon: '🔐' },
    { value: 'SHA-256', name: 'SHA-256', icon: '🔒' },
    { value: 'SHA-384', name: 'SHA-384', icon: '🛡️' },
    { value: 'SHA-512', name: 'SHA-512', icon: '🔑' }
  ]

  // 响应式状态
  const inputText = ref('')
  const selectedAlgorithm = ref('SHA-256')
  const hashResult = ref('')
  const isCalculating = ref(false)
  const inputMode = ref<'text' | 'file'>('text')
  const selectedFile = ref<File | null>(null)
  const fileName = ref('')
  const compareHash = ref('') // 用于比较的哈希值

  // 将 ArrayBuffer 转换为十六进制字符串
  const arrayBufferToHex = (buffer: ArrayBuffer): string => {
    const bytes = new Uint8Array(buffer)
    return Array.from(bytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
  }

  // 计算文本的哈希值
  const calculateTextHash = async (text: string, algorithm: string): Promise<string> => {
    const encoder = new TextEncoder()
    const data = encoder.encode(text)
    const hashBuffer = await crypto.subtle.digest(algorithm, data)
    return arrayBufferToHex(hashBuffer)
  }

  // 计算文件的哈希值
  const calculateFileHash = async (file: File, algorithm: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()

      reader.onload = async (event) => {
        try {
          const arrayBuffer = event.target?.result as ArrayBuffer
          const hashBuffer = await crypto.subtle.digest(algorithm, arrayBuffer)
          resolve(arrayBufferToHex(hashBuffer))
        } catch (error) {
          reject(error)
        }
      }

      reader.onerror = () => {
        reject(new Error('文件读取失败'))
      }

      reader.readAsArrayBuffer(file)
    })
  }

  // 计算哈希值
  const calculateHash = async () => {
    if (inputMode.value === 'text' && !inputText.value.trim()) {
      hashResult.value = ''
      return
    }

    if (inputMode.value === 'file' && !selectedFile.value) {
      hashResult.value = ''
      return
    }

    try {
      isCalculating.value = true
      hashResult.value = ''

      if (inputMode.value === 'text') {
        hashResult.value = await calculateTextHash(inputText.value, selectedAlgorithm.value)
      } else if (selectedFile.value) {
        hashResult.value = await calculateFileHash(selectedFile.value, selectedAlgorithm.value)
      }
    } catch (error) {
      console.error('计算哈希值失败:', error)
      hashResult.value = '计算失败，请重试'
    } finally {
      isCalculating.value = false
    }
  }

  // 处理文件选择
  const handleFileSelect = (event: Event) => {
    const target = event.target as HTMLInputElement
    if (target.files && target.files[0]) {
      selectedFile.value = target.files[0]
      fileName.value = selectedFile.value.name
      hashResult.value = ''
    }
  }

  // 清除文件
  const clearFile = () => {
    selectedFile.value = null
    fileName.value = ''
    hashResult.value = ''
  }

  // 复制哈希结果
  const copyHash = async () => {
    if (hashResult.value) {
      try {
        await navigator.clipboard.writeText(hashResult.value)
        // 可以添加一个提示，但为了简洁，这里省略
      } catch (error) {
        console.error('复制失败:', error)
      }
    }
  }

  // 切换输入模式时自动计算
  const switchMode = (mode: 'text' | 'file') => {
    inputMode.value = mode
    hashResult.value = ''
  }

  // 监听输入变化，自动计算（防抖）
  let calculateTimer: ReturnType<typeof setTimeout> | null = null
  const onInputChange = () => {
    if (calculateTimer) {
      clearTimeout(calculateTimer)
    }
    calculateTimer = setTimeout(() => {
      calculateHash()
    }, 500) // 500ms 防抖
  }

  // 监听算法变化
  const onAlgorithmChange = () => {
    if (inputMode.value === 'text' && inputText.value.trim()) {
      calculateHash()
    } else if (inputMode.value === 'file' && selectedFile.value) {
      calculateHash()
    }
  }

  // 比较哈希值是否相等（不区分大小写）
  const isHashEqual = (): boolean | null => {
    if (!hashResult.value || !compareHash.value.trim()) {
      return null
    }
    return hashResult.value.toLowerCase() === compareHash.value.trim().toLowerCase()
  }

  // 获取比较结果文本
  const getCompareResult = (): string => {
    const result = isHashEqual()
    if (result === null) {
      return ''
    }
    return result ? '✅ 哈希值匹配' : '❌ 哈希值不匹配'
  }
</script>

<template>
  <div class="hash-calculator">
    <!-- 算法选择 -->
    <div class="section algorithm-section">
      <div class="section-title">选择算法</div>
      <div class="algorithm-buttons">
        <button v-for="algo in hashAlgorithms" :key="algo.value"
          :class="['algorithm-btn', { active: selectedAlgorithm === algo.value }]"
          @click="selectedAlgorithm = algo.value; onAlgorithmChange()">
          <span class="algo-icon">{{ algo.icon }}</span>
          <span class="algo-name">{{ algo.name }}</span>
        </button>
      </div>
    </div>

    <!-- 输入模式切换 -->
    <div class="section mode-section">
      <div class="mode-buttons">
        <button :class="['mode-btn', { active: inputMode === 'text' }]" @click="switchMode('text')">
          <span class="mode-icon">📝</span>
          <span>文本输入</span>
        </button>
        <button :class="['mode-btn', { active: inputMode === 'file' }]" @click="switchMode('file')">
          <span class="mode-icon">📁</span>
          <span>文件上传</span>
        </button>
      </div>
    </div>

    <!-- 文本输入模式 -->
    <div v-if="inputMode === 'text'" class="section input-section">
      <div class="section-title">输入文本</div>
      <textarea v-model="inputText" class="text-input" placeholder="在此输入要计算哈希值的文本..." rows="6"
        @input="onInputChange"></textarea>
    </div>

    <!-- 文件上传模式 -->
    <div v-if="inputMode === 'file'" class="section input-section">
      <div class="section-title">选择文件</div>
      <div class="file-upload-wrapper">
        <input type="file" id="file-input" class="file-input" @change="handleFileSelect" />
        <label for="file-input" class="file-label">
          <span class="file-icon">📁</span>
          <span v-if="fileName" class="file-name">{{ fileName }}</span>
          <span v-else class="file-placeholder">点击选择文件或拖拽文件到此处</span>
          <button v-if="fileName" class="clear-file-btn" @click.stop="clearFile">✕</button>
        </label>
      </div>
    </div>

    <!-- 计算按钮 -->
    <div class="section action-section">
      <button class="calculate-btn"
        :disabled="isCalculating || (inputMode === 'text' && !inputText.trim()) || (inputMode === 'file' && !selectedFile)"
        @click="calculateHash">
        <span v-if="isCalculating">计算中...</span>
        <span v-else>计算哈希值</span>
      </button>
    </div>

    <!-- 结果显示 -->
    <div v-if="hashResult" class="section result-section">
      <div class="result-header">
        <div class="section-title">
          {{hashAlgorithms.find(a => a.value === selectedAlgorithm)?.name}} 哈希值
        </div>
        <button class="copy-btn" @click="copyHash" title="复制">
          📋 复制
        </button>
      </div>
      <div class="result-value">{{ hashResult }}</div>
    </div>

    <!-- 哈希值比较 -->
    <div v-if="hashResult" class="section compare-section">
      <div class="section-title">比较哈希值</div>
      <input v-model="compareHash" type="text" class="compare-input" placeholder="输入要比较的哈希值..." :class="{
        'compare-equal': isHashEqual() === true,
        'compare-not-equal': isHashEqual() === false
      }" />
      <div v-if="compareHash.trim()" class="compare-result" :class="{
        'result-equal': isHashEqual() === true,
        'result-not-equal': isHashEqual() === false
      }">
        {{ getCompareResult() }}
      </div>
    </div>
  </div>
</template>

<style scoped>
  .hash-calculator {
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

  /* 算法选择 */
  .algorithm-buttons {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 0.75rem;
  }

  .algorithm-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    padding: 1rem 0.75rem;
    border: none;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.05);
    cursor: pointer;
    transition: all 0.2s ease;
    font-weight: 500;
    color: #cbd5e0;
    position: relative;
  }

  .algorithm-btn::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 10px;
    background: linear-gradient(135deg, rgba(102, 126, 234, 0.1), rgba(118, 75, 162, 0.1));
    opacity: 0;
    transition: opacity 0.2s ease;
  }

  .algorithm-btn:hover::before {
    opacity: 1;
  }

  .algorithm-btn:hover {
    color: #ffffff;
    transform: translateY(-2px);
  }

  .algorithm-btn.active {
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
  }

  .algorithm-btn.active::before {
    opacity: 0;
  }

  .algo-icon {
    font-size: 1.5rem;
    position: relative;
    z-index: 1;
  }

  .algo-name {
    font-size: 0.85rem;
    position: relative;
    z-index: 1;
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
    padding: 0.875rem 1.25rem;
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

  /* 文本输入 */
  .text-input {
    width: 100%;
    padding: 1rem;
    border: none;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    font-size: 0.95rem;
    font-family: 'Courier New', monospace;
    resize: vertical;
    transition: all 0.2s ease;
    color: #e2e8f0;
    min-height: 120px;
  }

  .text-input:focus {
    outline: none;
    background: rgba(255, 255, 255, 0.12);
    box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.3);
  }

  .text-input::placeholder {
    color: #718096;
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

  /* 计算按钮 */
  .action-section {
    align-items: center;
  }

  .calculate-btn {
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
    width: 100%;
    max-width: 300px;
    align-self: center;
  }

  .calculate-btn:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(102, 126, 234, 0.4);
  }

  .calculate-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
  }

  /* 结果显示 */
  .result-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .copy-btn {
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

  .copy-btn:hover {
    background: rgba(255, 255, 255, 0.12);
    color: #ffffff;
    transform: translateY(-1px);
  }

  .result-value {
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
  }

  /* 比较区域 */
  .compare-input {
    width: 100%;
    padding: 1rem;
    border: none;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    font-size: 0.9rem;
    font-family: 'Courier New', monospace;
    transition: all 0.2s ease;
    color: #e2e8f0;
    box-sizing: border-box;
  }

  .compare-input:focus {
    outline: none;
    background: rgba(255, 255, 255, 0.12);
  }

  .compare-input::placeholder {
    color: #718096;
  }

  .compare-input.compare-equal {
    background: rgba(72, 187, 120, 0.15);
    box-shadow: inset 0 0 0 2px rgba(72, 187, 120, 0.3);
  }

  .compare-input.compare-not-equal {
    background: rgba(245, 101, 101, 0.15);
    box-shadow: inset 0 0 0 2px rgba(245, 101, 101, 0.3);
  }

  .compare-result {
    margin-top: 0.75rem;
    padding: 0.75rem 1rem;
    border-radius: 8px;
    font-weight: 500;
    font-size: 0.9rem;
    text-align: center;
    transition: all 0.2s ease;
  }

  .compare-result.result-equal {
    background: rgba(72, 187, 120, 0.2);
    color: #68d391;
  }

  .compare-result.result-not-equal {
    background: rgba(245, 101, 101, 0.2);
    color: #fc8181;
  }

  /* 响应式设计 */
  @media (max-width: 768px) {
    .hash-calculator {
      gap: 1.25rem;
    }

    .algorithm-buttons {
      grid-template-columns: repeat(2, 1fr);
      gap: 0.5rem;
    }

    .mode-buttons {
      flex-direction: column;
    }

    .result-header {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.75rem;
    }

    .copy-btn {
      width: 100%;
    }

    .calculate-btn {
      max-width: 100%;
    }
  }
</style>
