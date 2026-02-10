<script setup lang="ts">
  /**
   * Hash计算器组件
   * 功能：
   * 1. 支持文本和文件的哈希值计算
   * 2. 支持多种哈希算法（SHA-1、SHA-256、SHA-384、SHA-512）
   * 3. 支持哈希值比对
   * 4. 使用浏览器原生Crypto API，安全可靠
   */

  import { ref } from 'vue'

  /**
   * 支持的哈希算法列表
   * SHA（Secure Hash Algorithm）是安全散列算法
   * 数字越大，安全性越高，计算也越慢
   */
  const hashAlgorithms = [
    { value: 'SHA-1', name: 'SHA-1', icon: '🔐' },      // 160位，较旧，不推荐用于安全场景
    { value: 'SHA-256', name: 'SHA-256', icon: '🔒' },  // 256位，常用，安全性好
    { value: 'SHA-384', name: 'SHA-384', icon: '🛡️' },  // 384位
    { value: 'SHA-512', name: 'SHA-512', icon: '🔑' }   // 512位，最安全
  ]

  // ===== 响应式状态 =====
  const inputText = ref('')                              // 用户输入的文本
  const selectedAlgorithm = ref('SHA-256')               // 选中的算法（默认SHA-256）
  const hashResult = ref('')                             // 计算结果
  const isCalculating = ref(false)                       // 是否正在计算（用于显示加载状态）
  const inputMode = ref<'text' | 'file'>('text')        // 输入模式（文本或文件）
  const selectedFile = ref<File | null>(null)            // 选中的文件对象
  const fileName = ref('')                               // 文件名
  const compareHash = ref('')                            // 用于比较的哈希值
  const progress = ref(0)                                // 文件处理进度
  const hashWorker: Worker | null = null                   // Web Worker实例

  /**
   * 将ArrayBuffer转换为十六进制字符串
   * 
   * 工作原理：
   * 1. 将ArrayBuffer转为Uint8Array（字节数组）
   * 2. 将每个字节（0-255）转换为两位十六进制数（00-ff）
   * 3. 拼接所有十六进制数成一个字符串
   * 
   * @param buffer - 原始字节数据
   * @returns 十六进制字符串
   * 
   * 示例：[255, 16] → "ff10"
   */
  const arrayBufferToHex = (buffer: ArrayBuffer): string => {
    const bytes = new Uint8Array(buffer)  // 转换为字节数组
    return Array.from(bytes)              // 转为普通数组
      .map(b => b.toString(16).padStart(2, '0'))  // 转十六进制并补零
      .join('')                           // 拼接
  }

  /**
   * 计算文本的哈希值
   * 
   * 流程：
   * 1. 将文本字符串编码为字节数组（UTF-8编码）
   * 2. 使用Web Crypto API计算哈希值
   * 3. 将结果转为十六进制字符串
   * 
   * @param text - 要计算的文本
   * @param algorithm - 哈希算法名称
   * @returns 哈希值（十六进制字符串）
   */
  const calculateTextHash = async (text: string, algorithm: string): Promise<string> => {
    const encoder = new TextEncoder()  // 文本编码器（将字符串转为字节）
    const data = encoder.encode(text)  // 编码文本为Uint8Array
    
    // 使用浏览器原生Crypto API计算哈希
    // crypto.subtle.digest 返回 ArrayBuffer
    const hashBuffer = await crypto.subtle.digest(algorithm, data)
    
    return arrayBufferToHex(hashBuffer)
  }

  /**
   * 计算文件的哈希值（使用 Web Worker）
   *
   * 流程：
   * 1. 创建/获取 Web Worker 实例
   * 2. 通过 postMessage 发送文件数据
   * 3. 接收 Worker 返回的哈希值
   *
   * @param file - 要计算的文件对象
   * @param algorithm - 哈希算法名称
   * @returns Promise包装的哈希值
   */
  const calculateFileHash = async (file: File, algorithm: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      // 创建 Worker（使用 Blob URL 方式）
      const workerCode = `
        const arrayBufferToHex = (buffer) => {
          const bytes = new Uint8Array(buffer)
          return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
        }

        self.onmessage = async (event) => {
          const { type, algorithm, file } = event.data
          if (type === 'calculate') {
            try {
              const arrayBuffer = await file.arrayBuffer()
              const hashBuffer = await crypto.subtle.digest(algorithm, arrayBuffer)
              self.postMessage({ type: 'complete', hash: arrayBufferToHex(hashBuffer) })
            } catch (error) {
              self.postMessage({ type: 'error', error: error.message })
            }
          }
        }
      `
      const blob = new Blob([workerCode], { type: 'application/javascript' })
      const workerUrl = URL.createObjectURL(blob)
      const worker = new Worker(workerUrl)

      worker.onmessage = (event) => {
        const { type, hash, error } = event.data
        URL.revokeObjectURL(workerUrl)

        if (type === 'complete') {
          resolve(hash)
        } else if (type === 'error') {
          reject(new Error(error))
        }
      }

      worker.onerror = (error) => {
        URL.revokeObjectURL(workerUrl)
        reject(error)
      }

      // 发送文件数据到 Worker
      worker.postMessage({
        type: 'calculate',
        algorithm,
        file
      })
    })
  }

  /**
   * 计算哈希值的主函数
   * 根据当前模式（文本/文件）调用对应的计算函数
   */
  const calculateHash = async () => {
    // 文本模式：检查是否有输入
    if (inputMode.value === 'text' && !inputText.value.trim()) {
      hashResult.value = ''
      return
    }

    // 文件模式：检查是否选择了文件
    if (inputMode.value === 'file' && !selectedFile.value) {
      hashResult.value = ''
      return
    }

    try {
      isCalculating.value = true  // 显示加载状态
      hashResult.value = ''       // 清空旧结果

      // 根据模式调用对应的计算函数
      if (inputMode.value === 'text') {
        hashResult.value = await calculateTextHash(inputText.value, selectedAlgorithm.value)
      } else if (selectedFile.value) {
        hashResult.value = await calculateFileHash(selectedFile.value, selectedAlgorithm.value)
      }
    } catch (error) {
      console.error('计算哈希值失败:', error)
      hashResult.value = '计算失败，请重试'
    } finally {
      isCalculating.value = false  // 隐藏加载状态
    }
  }

  /**
   * 处理文件选择事件
   * 当用户通过<input type="file">选择文件时触发
   */
  const handleFileSelect = (event: Event) => {
    const target = event.target as HTMLInputElement
    if (target.files && target.files[0]) {
      selectedFile.value = target.files[0]  // 保存文件对象
      fileName.value = selectedFile.value.name  // 保存文件名
      hashResult.value = ''  // 清空旧结果
    }
  }

  /**
   * 清除已选择的文件
   */
  const clearFile = () => {
    selectedFile.value = null
    fileName.value = ''
    hashResult.value = ''
  }

  /**
   * 复制哈希结果到剪贴板
   * 使用浏览器的Clipboard API
   */
  const copyHash = async () => {
    if (hashResult.value) {
      try {
        await navigator.clipboard.writeText(hashResult.value)
        // 复制成功提示
        console.log('已复制到剪贴板')
      } catch (error) {
        console.error('复制失败:', error)
        // 复制失败提示
        console.warn('复制到剪贴板失败，请手动选择文本复制')
      }
    }
  }

  /**
   * 切换输入模式（文本/文件）
   */
  const switchMode = (mode: 'text' | 'file') => {
    inputMode.value = mode
    hashResult.value = ''  // 清空结果
  }

  /**
   * 防抖处理输入变化
   * 
   * 防抖（Debounce）：
   * 用户连续输入时，只在停止输入500ms后才执行计算
   * 避免每次按键都计算，提高性能
   */
  let calculateTimer: ReturnType<typeof setTimeout> | null = null
  const onInputChange = () => {
    // 如果有待执行的计算，先取消
    if (calculateTimer) {
      clearTimeout(calculateTimer)
    }
    
    // 设置新的延迟计算
    calculateTimer = setTimeout(() => {
      calculateHash()
    }, 500)  // 500ms延迟
  }

  /**
   * 算法改变时重新计算
   */
  const onAlgorithmChange = () => {
    const hasInput = inputMode.value === 'text'
      ? inputText.value.trim()
      : selectedFile.value
    if (hasInput) calculateHash()
  }

  /**
   * 比较两个哈希值是否相等
   * 不区分大小写
   * 
   * @returns true-相等, false-不等, null-未输入完整
   */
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
