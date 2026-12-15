<script setup lang="ts">
/**
 * 错误边界组件
 * 捕获子组件中的 JavaScript 错误，显示友好的错误提示
 */

import { ref, onErrorCaptured, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const error = ref<Error | null>(null)
const errorMessage = ref('')

// 捕获子组件抛出的错误
onErrorCaptured((err: Error) => {
  error.value = err
  errorMessage.value = err.message || '发生未知错误'
  console.error('Error caught by ErrorBoundary:', err)
  return false // 阻止错误继续向上传播
})

// 重置错误状态
const resetError = () => {
  error.value = null
  errorMessage.value = ''
}

watch(
  () => route.fullPath,
  () => {
    if (error.value) {
      resetError()
    }
  }
)
</script>

<template>
  <div class="error-boundary">
    <template v-if="error">
      <div class="error-content">
        <div class="error-icon">⚠️</div>
        <h2 class="error-title">出错了</h2>
        <p class="error-message">{{ errorMessage }}</p>
        <n-button type="primary" @click="resetError">
          重试
        </n-button>
      </div>
    </template>
    <slot v-else />
  </div>
</template>

<style scoped>
.error-boundary {
  width: 100%;
}

.error-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3rem 2rem;
  text-align: center;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.error-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.error-title {
  margin: 0 0 0.75rem 0;
  font-size: 1.5rem;
  font-weight: 600;
  color: #fc8181;
}

.error-message {
  margin: 0 0 1.5rem 0;
  font-size: 1rem;
  color: #cbd5e0;
  max-width: 400px;
  line-height: 1.6;
}
</style>
