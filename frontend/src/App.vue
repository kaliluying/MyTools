<script setup lang="ts">
  import { ref } from 'vue'
  import FFmpegTool from './components/FFmpegTool.vue'
  import PingPongScoringTool from './components/PingPongScoringTool.vue'
  import SoftwareDownloadLinks from './components/SoftwareDownloadLinks.vue'
  import HashCalculator from './components/HashCalculator.vue'
  import QRCodeTool from './components/QRCodeTool.vue'
  import RetirementCalculator from './components/RetirementCalculator.vue'
  import GrainGradientBackground from './components/GrainGradientBackground.vue'

  const currentTool = ref<string | null>(null)

  const tools = [
    {
      id: 'ffmpeg',
      name: '视频音频合并',
      description: '使用FFmpeg将视频和音频文件合并',
      icon: '🎬',
      component: FFmpegTool
    },
    {
      id: "乒乓球计分",
      name: "乒乓球计分",
      description: "用于乒乓球比赛的计分工具",
      icon: "🏓",
      component: PingPongScoringTool
    },
    {
      id: 'software-links',
      name: '软件下载链接',
      description: '常用软件的官方下载链接集合',
      icon: '📦',
      component: SoftwareDownloadLinks
    },
    {
      id: 'hash-calculator',
      name: 'Hash 计算器',
      description: '计算文本和文件的哈希值（SHA-1、SHA-256、SHA-384、SHA-512）',
      icon: '🔐',
      component: HashCalculator
    },
    {
      id: 'qrcode',
      name: '二维码工具',
      description: '生成和解析二维码，支持文本、链接、手机号等多种内容',
      icon: '📱',
      component: QRCodeTool
    },
    {
      id: 'retirement-calculator',
      name: '退休计算器',
      description: 'FIRE退休计算器，计算退休所需资金和达到目标所需时间',
      icon: '💰',
      component: RetirementCalculator
    }
  ]

  const selectTool = (toolId: string) => {
    currentTool.value = toolId
  }

  const goBack = () => {
    currentTool.value = null
  }
</script>

<template>
  <div class="app">
    <GrainGradientBackground />
    <header class="header">
      <h1>我的工具集</h1>
      <p>实用的在线工具集合</p>
    </header>

    <main class="main">
      <!-- 工具列表页面 -->
      <div v-if="!currentTool" class="tools-grid">
        <div v-for="tool in tools" :key="tool.id" class="tool-card" @click="selectTool(tool.id)">
          <div class="tool-icon">{{ tool.icon }}</div>
          <h3 class="tool-name">{{ tool.name }}</h3>
          <p class="tool-description">{{ tool.description }}</p>
        </div>
      </div>

      <!-- 工具详情页面 -->
      <div v-else class="tool-container">
        <div class="tool-header">
          <button class="back-btn" @click="goBack">← 返回</button>
          <h2>{{tools.find(t => t.id === currentTool)?.name}}</h2>
        </div>

        <div class="tool-content">
          <FFmpegTool v-if="currentTool === 'ffmpeg'" />
          <PingPongScoringTool v-if="currentTool === '乒乓球计分'" />
          <SoftwareDownloadLinks v-if="currentTool === 'software-links'" />
          <HashCalculator v-if="currentTool === 'hash-calculator'" />
          <QRCodeTool v-if="currentTool === 'qrcode'" />
          <RetirementCalculator v-if="currentTool === 'retirement-calculator'" />
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
  @keyframes gradient-animation {
    0% {
      background-position: 0% 50%;
    }

    50% {
      background-position: 100% 50%;
    }

    100% {
      background-position: 0% 50%;
    }
  }

  @keyframes grid-animation {
    0% {
      transform: translate(0, 0);
    }

    100% {
      transform: translate(50px, 50px);
    }
  }

  @keyframes particle-float {

    0%,
    100% {
      transform: translateY(0) translateX(0);
      opacity: 0.3;
    }

    50% {
      transform: translateY(-20px) translateX(10px);
      opacity: 0.6;
    }
  }

  @keyframes shimmer {
    0% {
      background-position: -1000px 0;
    }

    100% {
      background-position: 1000px 0;
    }
  }

  @keyframes pulse-glow {

    0%,
    100% {
      opacity: 0.3;
    }

    50% {
      opacity: 0.6;
    }
  }

  @keyframes float {

    0%,
    100% {
      transform: translateY(0px);
    }

    50% {
      transform: translateY(-10px);
    }
  }

  .app {
    min-height: 100vh;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    position: relative;
    color: #e5e5e5;
    overflow-x: hidden;
  }

  .header {
    text-align: center;
    padding: 2rem 1rem;
    color: #e5e5e5;
    position: relative;
    z-index: 10;
  }

  .header h1 {
    font-size: 2.5rem;
    margin: 0 0 0.5rem 0;
    font-weight: 700;
    color: #ffffff;
    text-shadow: 0 2px 10px rgba(0, 0, 0, 0.3), 0 0 20px rgba(255, 255, 255, 0.1);
  }

  .header p {
    font-size: 1.1rem;
    margin: 0;
    opacity: 0.85;
    color: #b8b8b8;
  }

  .main {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 1rem 2rem;
    position: relative;
    z-index: 10;
  }

  .tools-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1.5rem;
    margin-top: 2rem;
  }

  .tool-card {
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 20px;
    padding: 2rem;
    text-align: center;
    cursor: pointer;
    transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    box-shadow:
      0 8px 32px rgba(0, 0, 0, 0.3),
      0 4px 12px rgba(0, 0, 0, 0.2),
      inset 0 1px 0 rgba(255, 255, 255, 0.1);
    position: relative;
    overflow: hidden;
  }

  .tool-card::before {
    content: '';
    position: absolute;
    top: 0;
    left: -100%;
    width: 100%;
    height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent);
    transition: left 0.5s;
  }

  .tool-card:hover::before {
    left: 100%;
  }

  .tool-card:hover {
    transform: translateY(-8px) scale(1.02);
    box-shadow:
      0 20px 40px rgba(0, 0, 0, 0.4),
      0 8px 16px rgba(0, 0, 0, 0.3),
      inset 0 1px 0 rgba(255, 255, 255, 0.2);
    background: rgba(255, 255, 255, 0.12);
    border-color: rgba(255, 255, 255, 0.25);
    backdrop-filter: blur(25px) saturate(200%);
    -webkit-backdrop-filter: blur(25px) saturate(200%);
  }

  .tool-icon {
    font-size: 3rem;
    margin-bottom: 1rem;
  }

  .tool-name {
    font-size: 1.5rem;
    margin: 0 0 1rem 0;
    color: #ffffff;
    font-weight: 700;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  }

  .tool-description {
    color: #c0c0c0;
    margin: 0;
    line-height: 1.6;
    font-weight: 500;
  }

  .tool-container {
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(25px) saturate(180%);
    -webkit-backdrop-filter: blur(25px) saturate(180%);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 24px;
    margin-top: 2rem;
    overflow: hidden;
    box-shadow:
      0 8px 32px rgba(0, 0, 0, 0.3),
      0 4px 12px rgba(0, 0, 0, 0.2),
      inset 0 1px 0 rgba(255, 255, 255, 0.1);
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

  .tool-content {
    padding: 2rem;
  }
</style>
