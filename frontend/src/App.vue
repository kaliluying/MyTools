<script setup lang="ts">
  import { onMounted, ref } from 'vue'
  import { RouterView } from 'vue-router'
  import { animate } from 'animejs'
  import { darkTheme } from 'naive-ui'
  import GrainGradientBackground from './components/GrainGradientBackground.vue'
  import ChangelogModal from './components/ChangelogModal.vue'
  import { CURRENT_VERSION, getLatestChangelog } from './data/changelog'

  const headerRef = ref<HTMLElement | null>(null)
  const mainRef = ref<HTMLElement | null>(null)
  const titleRef = ref<HTMLElement | null>(null)
  const subtitleRef = ref<HTMLElement | null>(null)
  const showChangelog = ref(false)
  const changelogBtnRef = ref<HTMLElement | null>(null)

  const VERSION_STORAGE_KEY = 'mytools_version'
  const CHANGELOG_DISMISSED_KEY = 'mytools_changelog_dismissed'

  const checkVersionUpdate = () => {
    const storedVersion = localStorage.getItem(VERSION_STORAGE_KEY)
    const dismissedVersion = localStorage.getItem(CHANGELOG_DISMISSED_KEY)

    if (storedVersion !== CURRENT_VERSION) {
      if (dismissedVersion !== CURRENT_VERSION) {
        const latestChangelog = getLatestChangelog()
        if (latestChangelog) {
          setTimeout(() => {
            showChangelog.value = true
          }, 1500)
        }
      }
      localStorage.setItem(VERSION_STORAGE_KEY, CURRENT_VERSION)
    }
  }

  const handleChangelogClose = () => {
    localStorage.setItem(CHANGELOG_DISMISSED_KEY, CURRENT_VERSION)
  }

  const openChangelog = () => {
    showChangelog.value = true
  }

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

    // 更新日志按钮动画
    if (changelogBtnRef.value) {
      animate(changelogBtnRef.value, {
        opacity: [0, 1],
        scale: [0.8, 1],
        duration: 600,
        delay: 800,
        ease: 'easeOutElastic(1, .8)',
      })
    }

    // 检查版本更新
    checkVersionUpdate()
  })
</script>

<template>
  <n-config-provider :theme="darkTheme">
    <n-message-provider>
      <div class="app">
        <GrainGradientBackground />
        <header ref="headerRef" class="header">
          <n-button
            ref="changelogBtnRef"
            quaternary
            size="small"
            class="changelog-btn"
            @click="openChangelog"
            title="查看更新日志"
          >
            📋 v{{ CURRENT_VERSION }}
          </n-button>
          <n-h1 ref="titleRef" class="title">我的工具集</n-h1>
          <n-text ref="subtitleRef" depth="3" class="subtitle">实用的在线工具集合</n-text>
        </header>

        <main ref="mainRef" class="main">
          <RouterView />
        </main>

        <ChangelogModal
          v-if="getLatestChangelog()"
          :changelog="getLatestChangelog()!"
          v-model:show="showChangelog"
          @close="handleChangelogClose"
        />
      </div>
    </n-message-provider>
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

  .changelog-btn {
    position: absolute;
    top: 1rem;
    right: 1rem;
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.2);
    transition: all 0.3s ease;
    will-change: transform;
  }

  .changelog-btn:hover {
    background: rgba(255, 255, 255, 0.15);
    border-color: rgba(255, 255, 255, 0.3);
    transform: translateY(-2px);
  }

  @media (max-width: 640px) {
    .changelog-btn {
      top: 0.5rem;
      right: 0.5rem;
      font-size: 0.85rem;
      padding: 0.3rem 0.6rem;
    }
  }
</style>
