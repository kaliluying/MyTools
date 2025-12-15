<script setup lang="ts">
  import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { animate } from 'animejs'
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

  const cardRef = ref<HTMLElement | null>(null)
  const headerRef = ref<HTMLElement | null>(null)
  const bodyRef = ref<HTMLElement | null>(null)
  const backButtonRef = ref<HTMLElement | null>(null)

  onMounted(() => {
    // 卡片入场动画 - 增强版
    if (cardRef.value) {
      animate(cardRef.value, {
        opacity: [0, 1],
        translateY: [50, 0],
        scale: [0.9, 1],
        rotateX: [-10, 0],
        duration: 1000,
        ease: 'easeOutExpo',
      })
    }

    // 头部动画
    if (headerRef.value) {
      animate(headerRef.value, {
        opacity: [0, 1],
        translateX: [-30, 0],
        duration: 800,
        delay: 200,
        ease: 'easeOutExpo',
      })
    }

    // 返回按钮动画
    if (backButtonRef.value) {
      animate(backButtonRef.value, {
        opacity: [0, 1],
        scale: [0.8, 1],
        rotate: [-180, 0],
        duration: 600,
        delay: 400,
        ease: 'easeOutElastic(1, .8)',
      })
    }
  })

  // 监听内容加载完成，添加内容动画
  watch(
    () => ToolComponent.value,
    (newComponent) => {
      if (newComponent && bodyRef.value) {
        // 内容淡入动画
        animate(bodyRef.value, {
          opacity: [0, 1],
          translateY: [20, 0],
          duration: 600,
          ease: 'easeOutExpo',
        })
      }
    },
    { immediate: true }
  )
</script>

<template>
  <n-card ref="cardRef" class="tool-detail">
    <template #header>
      <div ref="headerRef" class="tool-header">
        <n-button ref="backButtonRef" quaternary @click="goBack" @mouseenter="
          (e: MouseEvent) => {
            animate(e.currentTarget as HTMLElement, {
              translateX: -5,
              scale: 1.1,
              duration: 200,
              ease: 'easeOutQuad',
            })
          }
        " @mouseleave="
          (e: MouseEvent) => {
            animate(e.currentTarget as HTMLElement, {
              translateX: 0,
              scale: 1,
              duration: 200,
              ease: 'easeOutQuad',
            })
          }
        ">
          <template #icon>
            <n-icon>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </n-icon>
          </template>
          返回
        </n-button>
        <n-h2 style="margin: 0">{{ tool?.name || '工具详情' }}</n-h2>
      </div>
    </template>

    <div v-if="!tool" class="not-found">
      <n-empty description="未找到该工具">
        <template #extra>
          <n-button @click="goBack">回到首页</n-button>
        </template>
      </n-empty>
    </div>

    <Suspense v-else>
      <template #default>
        <div ref="bodyRef" class="tool-body">
          <component :is="ToolComponent" />
        </div>
      </template>
      <template #fallback>
        <div class="loading">
          <n-spin size="large">
            <template #description>
              <n-text depth="3">加载中...</n-text>
            </template>
          </n-spin>
        </div>
      </template>
    </Suspense>
  </n-card>
</template>

<style scoped>
  .tool-detail {
    margin-top: 2rem;
    border-radius: 20px;
    overflow: hidden;
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.15);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  }

  .tool-detail :deep(.n-card) {
    border-radius: 20px;
    background: transparent;
    border: none;
  }

  .tool-detail :deep(.n-card__header) {
    border-radius: 20px 20px 0 0;
    background: rgba(255, 255, 255, 0.05);
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  }

  .tool-detail :deep(.n-card__content) {
    border-radius: 0 0 20px 20px;
    background: transparent;
  }

  .tool-header {
    display: flex;
    align-items: center;
    gap: 1rem;
    position: relative;
  }

  .tool-header :deep(.n-button) {
    transition: all 0.2s ease;
    will-change: transform;
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.2);
  }

  .tool-body {
    padding: 0.5rem 0;
  }

  .loading {
    padding: 3rem;
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 200px;
  }

  .not-found {
    padding: 3rem;
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 200px;
  }
</style>
