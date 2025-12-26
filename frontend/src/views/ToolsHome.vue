<script setup lang="ts">
  /**
   * 工具首页组件
   * 显示所有可用工具的卡片列表
   * 包含入场动画和交互动画效果
   */
  import { onMounted, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { animate, stagger } from 'animejs'
  import { tools } from '@/data/tools'

  const router = useRouter()
  // 卡片DOM引用数组
  const cardRefs = ref<(HTMLElement | null)[]>([])
  // 图标DOM引用数组
  const iconRefs = ref<(HTMLElement | null)[]>([])

  /**
   * 打开工具详情页
   * @param id - 工具ID
   */
  const openTool = (id: string) => {
    router.push({ name: 'tool-detail', params: { id } })
  }

  /**
   * 组件挂载时执行入场动画
   * 卡片和图标按顺序依次出现
   */
  onMounted(() => {
    // 卡片入场动画 - 3D效果 + 弹性缓动
    const validRefs = cardRefs.value.filter(Boolean) as HTMLElement[]
    if (validRefs.length > 0) {
      animate(validRefs, {
        opacity: [0, 1],
        translateY: [60, 0],
        scale: [0.7, 1],
        rotateY: [-15, 0],  // Y轴旋转效果
        duration: 1000,
        delay: stagger(120, { start: 300 }),  // 错开120ms依次出现
        ease: 'easeOutElastic(1, .6)',  // 弹性缓动
      })
    }

    // 图标动画 - 旋转弹入
    const validIconRefs = iconRefs.value.filter(Boolean) as HTMLElement[]
    if (validIconRefs.length > 0) {
      animate(validIconRefs, {
        opacity: [0, 1],
        scale: [0, 1],
        rotate: [-180, 0],  // 旋转180度
        duration: 400,
        delay: stagger(50, { start: 200 }),
        ease: 'easeOutElastic(1, .6)',
      })
    }
  })

  /**
   * 处理卡片点击事件
   * 添加点击反馈动画后跳转
   * @param e - 点击事件
   * @param id - 工具ID
   */
  const handleCardClick = (e: Event, id: string) => {
    const target = e.currentTarget as HTMLElement
    // 点击缩放反馈
    animate(target, {
      scale: [1, 0.95, 1],
      duration: 300,
      ease: 'easeOutQuad',
      complete: () => {
        openTool(id)
      },
    })
  }
</script>

<template>
  <div class="tools-home">
    <n-grid :cols="'1 s:2 m:3'" :x-gap="20" :y-gap="20" responsive="screen">
      <n-grid-item v-for="(tool, index) in tools" :key="tool.id"
        :ref="(el: any) => { cardRefs[index] = el as HTMLElement }">
        <n-card class="tool-card" hoverable @click="handleCardClick($event, tool.id)" @mouseenter="
          (e: MouseEvent) => {
            const card = e.currentTarget as HTMLElement
            const icon = card.querySelector('.tool-icon') as HTMLElement

            // 卡片悬停动画 - 增强版
            animate(card, {
              scale: 1.05,
              translateY: -12,
              rotateY: 5,
              duration: 400,
              ease: 'easeOutQuad',
            })

            // 图标悬停动画
            if (icon) {
              animate(icon, {
                scale: 1.15,
                rotate: [0, 10, -5, 0],
                duration: 500,
                ease: 'easeOutElastic(1, .6)',
              })
            }
          }
        " @mouseleave="
          (e: MouseEvent) => {
            const card = e.currentTarget as HTMLElement
            const icon = card.querySelector('.tool-icon') as HTMLElement

            // 卡片离开动画
            animate(card, {
              scale: 1,
              translateY: 0,
              rotateY: 0,
              duration: 400,
              ease: 'easeOutQuad',
            })

            // 图标恢复动画
            if (icon) {
              animate(icon, {
                scale: 1,
                rotate: 0,
                duration: 400,
                ease: 'easeOutQuad',
              })
            }
          }
        ">
          <div class="tool-content">
            <div :ref="(el: any) => { iconRefs[index] = el as HTMLElement }" class="tool-icon">
              {{ tool.icon }}
            </div>
            <n-h3 class="tool-name">{{ tool.name }}</n-h3>
            <n-text depth="3" class="tool-description">{{ tool.description }}</n-text>
          </div>
        </n-card>
      </n-grid-item>
    </n-grid>
  </div>
</template>

<style scoped>
  .tools-home {
    padding: 2.5rem 0 4rem;
  }

  .tool-card {
    cursor: pointer;
    height: 100%;
    transition: all 0.3s ease;
    border-radius: 20px;
    overflow: hidden;
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.15);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  }

  .tool-card:hover {
    background: rgba(255, 255, 255, 0.12);
    border-color: rgba(255, 255, 255, 0.25);
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
  }

  .tool-card :deep(.n-card) {
    border-radius: 20px;
    background: transparent;
    border: none;
  }

  .tool-card :deep(.n-card__content) {
    padding: 2rem;
    border-radius: 20px;
    background: transparent;
  }

  .tool-content {
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
  }

  .tool-icon {
    font-size: 3.5rem;
    line-height: 1;
    filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.3));
    transition: filter 0.3s ease;
    display: inline-block;
    will-change: transform;
  }

  .tool-card:hover .tool-icon {
    filter: drop-shadow(0 4px 16px rgba(102, 126, 234, 0.5));
  }

  .tool-name {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 700;
  }

  .tool-description {
    margin: 0;
    line-height: 1.6;
    font-size: 0.95rem;
  }
</style>
