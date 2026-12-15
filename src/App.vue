<script setup lang="ts">
  /**
   * 根组件 - 应用的最外层组件
   * 功能：
   * 1. 提供全局布局（标题、背景、路由出口）
   * 2. 处理页面入场动画
   * 3. 检测版本更新并显示更新日志
   */

  // Vue响应式API
  import { onMounted, ref, computed } from 'vue'
  // 路由视图组件（用于显示当前路由对应的页面）
  import { RouterView } from 'vue-router'
  // 动画库
  import { animate } from 'animejs'
  // Naive UI暗色主题
  import { darkTheme } from 'naive-ui'
  // 自定义组件
  import GrainGradientBackground from './components/GrainGradientBackground.vue'
  import ChangelogModal from './components/ChangelogModal.vue'
  import ErrorBoundary from './components/ErrorBoundary.vue'
  import {
    createModulesBackupPayload,
    importModulesBackupPayload,
  } from './modules/core/backup'
  import { getDiscreteMessage } from './utils/discreteMessage'
  import { prefersReducedMotion } from './utils/motion'
  // 版本和更新日志数据
  import { CURRENT_VERSION, getLatestChangelog } from './data/changelog'

  // ===== DOM引用（用于动画） =====
  const headerRef = ref<HTMLElement | null>(null)        // 头部容器
  const mainRef = ref<HTMLElement | null>(null)          // 主内容容器
  const titleRef = ref<HTMLElement | null>(null)         // 标题
  const subtitleRef = ref<HTMLElement | null>(null)      // 副标题
  const changelogBtnRef = ref<HTMLElement | { $el?: HTMLElement } | null>(null)  // 顶部操作区
  const backupFileInputRef = ref<HTMLInputElement | null>(null)

  // ===== 状态管理 =====
  const showChangelog = ref(false)  // 是否显示更新日志弹窗
  const backupRevision = ref(0)     // 备份导入版本号（触发活动路由视图无刷新重载）

  // 使用计算属性缓存最新更新日志，避免模板中重复调用函数
  const latestChangelog = computed(() => getLatestChangelog())

  // ===== 本地存储键名 =====
  const VERSION_STORAGE_KEY = 'mytools_version'              // 存储当前版本号
  const CHANGELOG_DISMISSED_KEY = 'mytools_changelog_dismissed'  // 存储用户已关闭的更新日志版本

  /**
   * 检查版本更新
   * 逻辑：
   * 1. 比较本地存储的版本号和当前版本号
   * 2. 如果版本不同且用户未关闭过该版本的更新日志，则显示弹窗
   * 3. 更新本地存储的版本号
   */
  const checkVersionUpdate = () => {
    const storedVersion = localStorage.getItem(VERSION_STORAGE_KEY)
    const dismissedVersion = localStorage.getItem(CHANGELOG_DISMISSED_KEY)

    if (storedVersion !== CURRENT_VERSION) {
      // 版本不同，检查是否需要显示更新日志
      if (dismissedVersion !== CURRENT_VERSION) {
        const latestChangelog = getLatestChangelog()
        if (latestChangelog) {
          // 延迟1.5秒显示，避免和页面动画冲突
          setTimeout(() => {
            showChangelog.value = true
          }, 1500)
        }
      }
      // 更新本地版本号
      localStorage.setItem(VERSION_STORAGE_KEY, CURRENT_VERSION)
    }
  }

  /**
   * 处理更新日志关闭
   * 记录用户已查看该版本的更新日志
   */
  const handleChangelogClose = () => {
    localStorage.setItem(CHANGELOG_DISMISSED_KEY, CURRENT_VERSION)
  }

  /**
   * 手动打开更新日志
   */
  const openChangelog = () => {
    showChangelog.value = true
  }

  const downloadBackup = () => {
    try {
      const payload = createModulesBackupPayload()
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const date = new Date().toISOString().split('T')[0]

      link.href = url
      link.download = `mytools-backup-${date}.json`
      link.click()

      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('导出备份失败:', error)
      getDiscreteMessage().error('导出备份失败，请稍后重试')
    }
  }

  const triggerImportBackup = () => {
    backupFileInputRef.value?.click()
  }

  const handleImportBackup = async (event: Event) => {
    const target = event.target as HTMLInputElement
    const file = target.files?.[0]

    if (!file) {
      return
    }

    try {
      const text = await file.text()
      importModulesBackupPayload(JSON.parse(text))
      backupRevision.value += 1
      getDiscreteMessage().success('导入成功，数据已实时更新')
    } catch (error) {
      console.error('导入备份失败:', error)
      getDiscreteMessage().error('导入失败，请确认文件格式正确')
    } finally {
      target.value = ''
    }
  }

  /**
   * 组件挂载后执行
   * 执行所有入场动画和版本检查
   */
  onMounted(() => {
    if (!prefersReducedMotion()) {
      // 标题动画 - 淡入 + 下移 + 缩放 + 弹性效果
    if (titleRef.value) {
      animate(titleRef.value, {
        opacity: [0, 1],           // 透明度从0到1
        translateY: [-40, 0],      // Y轴位置从-40px到0
        scale: [0.8, 1],           // 缩放从0.8到1
        duration: 1200,            // 动画时长1.2秒
        ease: 'easeOutElastic(1, .8)',  // 弹性缓动函数
      })
    }

    // 副标题动画 - 淡入和上移
    if (subtitleRef.value) {
      animate(subtitleRef.value, {
        opacity: [0, 1],
        translateY: [20, 0],       // 从下方20px上移
        duration: 1000,
        delay: 400,                // 延迟0.4秒开始
        ease: 'easeOutExpo',       // 指数缓出
      })
    }

    // 主内容区域动画 - 淡入、上移、缩放
    if (mainRef.value) {
      animate(mainRef.value, {
        opacity: [0, 1],
        translateY: [40, 0],
        scale: [0.95, 1],
        duration: 1000,
        delay: 600,                // 延迟0.6秒开始
        ease: 'easeOutExpo',
      })
    }

    // 更新日志按钮动画 - 淡入和缩放
    if (changelogBtnRef.value) {
      const target = (changelogBtnRef.value as unknown as { $el?: HTMLElement }).$el || changelogBtnRef.value
      animate(target, {
        opacity: [0, 1],
        scale: [0.8, 1],
        duration: 600,
        delay: 800,                // 延迟0.8秒开始
        ease: 'easeOutElastic(1, .8)',
      })
    }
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
          <n-space ref="changelogBtnRef" class="header-actions" :size="8">
            <n-button quaternary size="small" class="changelog-btn" @click="openChangelog" title="查看更新日志">
              📋 v{{ CURRENT_VERSION }}
            </n-button>
            <n-button quaternary size="small" class="changelog-btn" @click="downloadBackup" title="导出模块备份">
              💾 导出备份
            </n-button>
            <n-button quaternary size="small" class="changelog-btn" @click="triggerImportBackup" title="导入模块备份">
              📥 导入备份
            </n-button>
          </n-space>
          <input
            ref="backupFileInputRef"
            type="file"
            accept="application/json,.json"
            class="hidden-file-input"
            @change="handleImportBackup"
          />
          <n-h1 ref="titleRef" class="title">我的工具集</n-h1>
          <n-text ref="subtitleRef" depth="3" class="subtitle">实用的在线工具集合</n-text>
        </header>

        <main ref="mainRef" class="main">
          <ErrorBoundary>
            <RouterView v-slot="{ Component }">
              <component :is="Component" :key="backupRevision" />
            </RouterView>
          </ErrorBoundary>
        </main>

        <ChangelogModal
          v-if="latestChangelog"
          :changelog="latestChangelog!"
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
    background: var(--ui-glass-header-bg);
    border-bottom: 1px solid var(--ui-glass-border);
    margin: 1rem;
    border-radius: var(--ui-radius-lg);
    box-shadow: var(--ui-shadow-md);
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

  .header-actions {
    position: absolute;
    top: 1rem;
    right: 1rem;
  }

  .changelog-btn {
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    background: var(--ui-glass-bg-strong);
    border: 1px solid var(--ui-glass-border);
    transition: all 0.3s ease;
    will-change: transform;
  }

  .changelog-btn:hover {
    background: var(--ui-glass-bg-strong);
    border-color: var(--ui-glass-border-strong);
    transform: translateY(-2px);
  }

  .hidden-file-input {
    display: none;
  }

  @media (max-width: 640px) {
    .header-actions {
      top: 0.5rem;
      right: 0.5rem;
    }

    .changelog-btn {
      font-size: 0.85rem;
      padding: 0.3rem 0.6rem;
    }
  }
</style>
