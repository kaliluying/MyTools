<script setup lang="ts">
  import { MeshGradient } from '@mesh-gradient/vue'

  // 银灰色配色方案配置
  const gradientOptions = {
    colors: ['#1a1a1f', '#2d2d35', '#3a3a45', '#2d2d35'] as [string, string, string, string],
    speed: 0.02,
    density: [0.06, 0.16] as [number, number],
    points: 5,
    isStatic: false
  }
</script>

<template>
  <div class="mesh-gradient-container">
    <MeshGradient :options="gradientOptions" />
  </div>
</template>

<style scoped>
  .mesh-gradient-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
    pointer-events: none;
    overflow: hidden;
  }

  .mesh-gradient-container :deep(canvas),
  .mesh-gradient-container :deep(svg) {
    width: 100%;
    height: 100%;
    display: block;
  }
</style>
