<script setup lang="ts">
  import { computed, defineAsyncComponent } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { getToolById } from '@/data/tools'

  const route = useRoute()
  const router = useRouter()

  const tool = computed(() => getToolById(route.params.id as string))

  const ToolComponent = computed(() => {
    if (!tool.value) return null
    return defineAsyncComponent({
      loader: tool.value.loader,
      delay: 120,
    })
  })

  const goBack = () => {
    router.push({ name: 'home' })
  }
</script>

<template>
  <div class="tool-detail">
    <div class="tool-header">
      <button class="back-btn" @click="goBack">← 返回</button>
      <h2>{{ tool?.name || '工具详情' }}</h2>
    </div>

    <div v-if="!tool" class="not-found">
      <p>未找到该工具</p>
      <button class="back-btn" @click="goBack">回到首页</button>
    </div>

    <Suspense v-else>
      <template #default>
        <div class="tool-body">
          <component :is="ToolComponent" />
        </div>
      </template>
      <template #fallback>
        <div class="loading">加载中...</div>
      </template>
    </Suspense>
  </div>
</template>

<style scoped>
  .tool-detail {
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(25px) saturate(180%);
    -webkit-backdrop-filter: blur(25px) saturate(180%);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 24px;
    margin-top: 2rem;
    padding-bottom: 2.5rem;
    overflow: hidden;
    box-shadow:
      0 8px 32px rgba(0, 0, 0, 0.3),
      0 4px 12px rgba(0, 0, 0, 0.2),
      inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }

  .tool-body {
    padding: 1.75rem 2rem 2rem;
  }

  .tool-header {
    background: rgba(255, 255, 255, 0.05);
    backdrop-filter: blur(20px) saturate(160%);
    -webkit-backdrop-filter: blur(20px) saturate(160%);
    padding: 1.5rem 2rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .back-btn {
    background: rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(15px) saturate(160%);
    -webkit-backdrop-filter: blur(15px) saturate(160%);
    color: #e5e5e5;
    border: 1px solid rgba(255, 255, 255, 0.2);
    padding: 0.75rem 1.5rem;
    border-radius: 12px;
    cursor: pointer;
    font-size: 0.9rem;
    font-weight: 600;
    transition: all 0.3s ease;
    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
  }

  .back-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
    background: rgba(255, 255, 255, 0.15);
    border-color: rgba(255, 255, 255, 0.3);
    color: #ffffff;
  }

  .tool-header h2 {
    margin: 0;
    color: #ffffff;
    font-size: 1.5rem;
    font-weight: 700;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  }

  .loading {
    padding: 2.5rem;
    text-align: center;
    color: #e5e5e5;
  }

  .not-found {
    padding: 2.5rem;
    text-align: center;
    color: #e5e5e5;
  }
</style>
