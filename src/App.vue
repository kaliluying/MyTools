<script setup lang="ts">
  import { ref } from 'vue'
  import FFmpegTool from './components/FFmpegTool.vue'
  import PingPongScoringTool from './components/PingPongScoringTool.vue'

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
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
  .app {
    min-height: 100vh;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    position: relative;
  }

  .app::before {
    content: '';
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background:
      radial-gradient(circle at 20% 80%, rgba(120, 119, 198, 0.3) 0%, transparent 50%),
      radial-gradient(circle at 80% 20%, rgba(255, 119, 198, 0.3) 0%, transparent 50%),
      radial-gradient(circle at 40% 40%, rgba(120, 219, 255, 0.2) 0%, transparent 50%);
    pointer-events: none;
    z-index: 0;
  }

  .header {
    text-align: center;
    padding: 2rem 1rem;
    color: white;
    position: relative;
    z-index: 1;
  }

  .header h1 {
    font-size: 2.5rem;
    margin: 0 0 0.5rem 0;
    font-weight: 700;
  }

  .header p {
    font-size: 1.1rem;
    margin: 0;
    opacity: 0.9;
  }

  .main {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 1rem 2rem;
    position: relative;
    z-index: 1;
  }

  .tools-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1.5rem;
    margin-top: 2rem;
  }

  .tool-card {
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 20px;
    padding: 2rem;
    text-align: center;
    cursor: pointer;
    transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    box-shadow:
      0 8px 32px rgba(31, 38, 135, 0.15),
      0 2px 8px rgba(0, 0, 0, 0.1);
    position: relative;
    overflow: hidden;
  }

  .tool-card:hover {
    transform: translateY(-8px) scale(1.02);
    box-shadow:
      0 20px 40px rgba(31, 38, 135, 0.25),
      0 8px 16px rgba(0, 0, 0, 0.15);
    background: rgba(255, 255, 255, 0.85);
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
    color: #2c3e50;
    font-weight: 700;
    background: linear-gradient(135deg, #ff6b6b, #4ecdc4);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .tool-description {
    color: #5a6c7d;
    margin: 0;
    line-height: 1.6;
    font-weight: 500;
  }

  .tool-container {
    background: rgba(255, 255, 255, 0.75);
    backdrop-filter: blur(25px) saturate(180%);
    -webkit-backdrop-filter: blur(25px) saturate(180%);
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 24px;
    margin-top: 2rem;
    overflow: hidden;
    box-shadow:
      0 8px 32px rgba(31, 38, 135, 0.15),
      0 2px 8px rgba(0, 0, 0, 0.1);
  }

  .tool-header {
    background: rgba(255, 255, 255, 0.6);
    backdrop-filter: blur(15px) saturate(150%);
    -webkit-backdrop-filter: blur(15px) saturate(150%);
    padding: 1.5rem 2rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.18);
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .back-btn {
    background: rgba(255, 255, 255, 0.8);
    backdrop-filter: blur(10px) saturate(150%);
    -webkit-backdrop-filter: blur(10px) saturate(150%);
    color: #2c3e50;
    border: 1px solid rgba(255, 255, 255, 0.3);
    padding: 0.75rem 1.5rem;
    border-radius: 12px;
    cursor: pointer;
    font-size: 0.9rem;
    font-weight: 600;
    transition: all 0.3s ease;
    box-shadow: 0 4px 15px rgba(31, 38, 135, 0.2);
  }

  .back-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(31, 38, 135, 0.3);
    background: rgba(255, 255, 255, 0.9);
  }

  .tool-header h2 {
    margin: 0;
    color: #2c3e50;
    font-size: 1.5rem;
    font-weight: 700;
    background: linear-gradient(135deg, #ff6b6b, #4ecdc4);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .tool-content {
    padding: 2rem;
  }
</style>
