<script setup lang="ts">
  /**
   * 工具详情页面组件
   * 显示具体工具的详细内容
   * 支持动态加载工具组件和入场动画
   */
  import { computed, defineAsyncComponent, onMounted, ref, watch, type Component } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { animate } from 'animejs'
  import { getToolById } from '@/data/tools'
  import { prefersReducedMotion } from '@/utils/motion'

  const asyncComponentCache = new Map<string, Component>()

  // 路由实例
  const route = useRoute()
  const router = useRouter()

  /**
   * 计算属性：根据路由参数获取工具信息
   */
  const tool = computed(() => getToolById(route.params.id as string))

  /**
   * 计算属性：动态加载并缓存工具组件
   */
  const ToolComponent = computed(() => {
    if (!tool.value) return null
    const cached = asyncComponentCache.get(tool.value.id)
    if (cached) return cached

    const asyncComp = defineAsyncComponent({
      loader: tool.value.loader,
      delay: 120,
    })
    asyncComponentCache.set(tool.value.id, asyncComp)
    return asyncComp
  })

  /**
   * 返回首页
   */
  const goBack = () => {
    router.push({ name: 'home' })
  }

  /**
   * 返回按钮悬停动画
   * @param e - 鼠标事件
   */
  const handleBackButtonEnter = (e: MouseEvent) => {
    if (prefersReducedMotion()) return
    const target = e.currentTarget as HTMLElement
    animate(target, {
      translateX: -5,
      scale: 1.1,
      duration: 200,
      ease: 'easeOutQuad',
    })
  }

  /**
   * 返回按钮离开动画
   * @param e - 鼠标事件
   */
  const handleBackButtonLeave = (e: MouseEvent) => {
    if (prefersReducedMotion()) return
    const target = e.currentTarget as HTMLElement
    animate(target, {
      translateX: 0,
      scale: 1,
      duration: 200,
      ease: 'easeOutQuad',
    })
  }

  // DOM 引用，用于动画
  const cardRef = ref<HTMLElement | null>(null)
  const headerRef = ref<HTMLElement | null>(null)
  const bodyRef = ref<HTMLElement | null>(null)
  const backButtonRef = ref<HTMLElement | null>(null)

  /**
   * 组件挂载时执行入场动画
   * 包含卡片、头部和返回按钮的动画效果
   */
  onMounted(() => {
    if (prefersReducedMotion()) return

    // 卡片入场动画 - 3D效果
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

    // 头部从左侧滑入
    if (headerRef.value) {
      animate(headerRef.value, {
        opacity: [0, 1],
        translateX: [-30, 0],
        duration: 800,
        delay: 200,
        ease: 'easeOutExpo',
      })
    }

    // 返回按钮旋转进入（弹性动画）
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

  /**
   * 监听工具组件加载状态
   * 组件加载完成后添加内容淡入动画
   */
  watch(
    () => ToolComponent.value,
    (newComponent) => {
      if (newComponent && bodyRef.value && !prefersReducedMotion()) {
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
        <n-button ref="backButtonRef" quaternary @click="goBack"
          @mouseenter="handleBackButtonEnter" @mouseleave="handleBackButtonLeave">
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
    border-radius: var(--ui-radius-lg);
    overflow: hidden;
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    background: var(--ui-glass-bg);
    border: 1px solid var(--ui-glass-border);
    box-shadow: var(--ui-shadow-md);
  }

  .tool-detail :deep(.n-card) {
    border-radius: var(--ui-radius-lg);
    background: transparent;
    border: none;
  }

  .tool-detail :deep(.n-card__header) {
    border-radius: var(--ui-radius-lg) var(--ui-radius-lg) 0 0;
    background: var(--ui-glass-header-bg);
    border-bottom: 1px solid var(--ui-glass-border);
  }

  .tool-detail :deep(.n-card__content) {
    border-radius: 0 0 var(--ui-radius-lg) var(--ui-radius-lg);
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
    background: var(--ui-glass-bg-strong);
    border: 1px solid var(--ui-glass-border);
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
