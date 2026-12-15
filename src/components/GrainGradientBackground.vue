<script setup lang="ts">
  /**
   * 网格渐变背景组件
   * 提供动态的渐变背景效果
   * 使用MeshGradient库创建流动的颜色效果
   */

  import { onMounted, ref } from 'vue'
  import { MeshGradient } from '@mesh-gradient/vue'  // 第三方渐变库
  import { animate } from 'animejs'

  // 容器DOM引用（用于动画控制）
  const containerRef = ref<HTMLElement | null>(null)

  /**
   * 渐变配置对象
   * 
   * 参数说明：
   * - colors: 渐变颜色数组（必须是4个颜色）- 使用银灰色系
   * - speed: 动画速度（0.03表示较慢的流动效果）
   * - density: 渐变密度范围 [最小值, 最大值]
   * - points: 渐变控制点数量（点越多效果越复杂）
   * - isStatic: 是否静态（false表示动态流动）
   */
  const gradientOptions = {
    colors: ['#1a1a1f', '#2d2d35', '#3a3a45', '#2d2d35'] as [string, string, string, string],
    speed: 0.03,
    density: [0.06, 0.16] as [number, number],
    points: 5,
    isStatic: false
  }

  /**
   * 组件挂载后执行
   * 添加背景淡入动画
   */
  onMounted(() => {
    if (containerRef.value) {
      animate(containerRef.value, {
        opacity: [0, 1],     // 从完全透明到完全不透明
        duration: 1500,      // 动画时长1.5秒
        ease: 'easeOutExpo', // 指数缓出（先快后慢）
      })
    }
  })
</script>

<template>
  <!-- 
    容器元素
    ref用于获取DOM引用，在script中控制动画
  -->
  <div ref="containerRef" class="mesh-gradient-container">
    <!-- 
      MeshGradient组件
      :options是props传递，绑定配置对象
    -->
    <MeshGradient :options="gradientOptions" />
  </div>
</template>

<style scoped>
  /* 
    scoped表示样式只作用于当前组件
    不会影响其他组件的样式
  */
  .mesh-gradient-container {
    position: fixed;         /* 固定定位，不随页面滚动 */
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 0;              /* 层级为0，在所有内容下方 */
    pointer-events: none;    /* 不响应鼠标事件，允许点击穿透 */
    overflow: hidden;        /* 隐藏溢出内容 */
  }

  /* 
    :deep()是Vue3的深度选择器
    用于修改子组件内部元素的样式
    这里修改MeshGradient组件内部的canvas或svg元素
  */
  .mesh-gradient-container :deep(canvas),
  .mesh-gradient-container :deep(svg) {
    width: 100%;
    height: 100%;
    display: block;          /* 消除行内元素的默认间距 */
  }
</style>
