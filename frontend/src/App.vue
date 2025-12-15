<script setup lang="ts">
  import { onMounted, ref } from 'vue'
  import { RouterView } from 'vue-router'
  import { animate } from 'animejs'
  import { darkTheme } from 'naive-ui'
  import GrainGradientBackground from './components/GrainGradientBackground.vue'

  const headerRef = ref<HTMLElement | null>(null)
  const mainRef = ref<HTMLElement | null>(null)
  const titleRef = ref<HTMLElement | null>(null)
  const subtitleRef = ref<HTMLElement | null>(null)

  onMounted(() => {
    // 标题动画 - 增强版：添加缩放和弹性效果
    if (titleRef.value) {
      animate(titleRef.value, {
        opacity: [0, 1],
        translateY: [-40, 0],
        scale: [0.8, 1],
        duration: 1200,
        ease: 'easeOutElastic(1, .8)',
      })
    }

    // 副标题动画 - 淡入和上移
    if (subtitleRef.value) {
      animate(subtitleRef.value, {
        opacity: [0, 1],
        translateY: [20, 0],
        duration: 1000,
        delay: 400,
        ease: 'easeOutExpo',
      })
    }

    // 主内容区域动画 - 增强版：添加淡入和轻微缩放
    if (mainRef.value) {
      animate(mainRef.value, {
        opacity: [0, 1],
        translateY: [40, 0],
        scale: [0.95, 1],
        duration: 1000,
        delay: 600,
        ease: 'easeOutExpo',
      })
    }
  })
</script>

<template>
  <n-config-provider :theme="darkTheme">
    <div class="app">
      <GrainGradientBackground />
      <header ref="headerRef" class="header">
        <n-h1 ref="titleRef" class="title">我的工具集</n-h1>
        <n-text ref="subtitleRef" depth="3" class="subtitle">实用的在线工具集合</n-text>
      </header>

      <main ref="mainRef" class="main">
        <RouterView />
      </main>
    </div>
  </n-config-provider>
</template>

<style scoped>
  .app {
    min-height: 100vh;
    position: relative;
    overflow-x: hidden;
  }

  .header {
    text-align: center;
    padding: 2rem 1rem;
    position: relative;
    z-index: 10;
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    background: rgba(255, 255, 255, 0.05);
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    margin: 1rem;
    border-radius: 20px;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  }

  .title {
    margin: 0 0 0.5rem 0;
    font-size: 2.5rem;
    font-weight: 700;
    background: linear-gradient(135deg, #ffffff 0%, #b8b8b8 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    will-change: transform, opacity;
    display: inline-block;
  }

  .subtitle {
    font-size: 1.1rem;
    display: block;
    margin-top: 0.5rem;
  }

  .main {
    max-width: 1200px;
    margin: 0 auto;
    padding: 1.5rem 1rem 3.5rem;
    position: relative;
    z-index: 10;
  }
</style>
