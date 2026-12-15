<script setup lang="ts">
  /**
   * 工具首页组件
   * 显示所有可用工具的卡片列表，支持关键词检索、分类筛选、收藏置顶与最近使用快捷入口
   */
  import { computed, onMounted, onUnmounted, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { animate, stagger } from 'animejs'
  import {
    getToolById,
    toolCategories,
    tools,
    type ToolCategoryFilter,
    type ToolDefinition,
  } from '@/data/tools'
  import {
    loadToolPreferencesStorage,
    togglePinnedTool,
  } from '@/modules/tool-preferences/storage'
  import type { ToolPreferencesStorageData } from '@/modules/tool-preferences/types'
  import { prefersReducedMotion } from '@/utils/motion'

  const router = useRouter()
  const cardRefs = ref<(HTMLElement | null)[]>([])
  const iconRefs = ref<(HTMLElement | null)[]>([])
  const searchInputRef = ref<{ focus: () => void; blur: () => void } | null>(null)
  const searchContainerRef = ref<HTMLElement | null>(null)

  const searchQuery = ref('')
  const activeCategory = ref<ToolCategoryFilter>('all')
  const preferences = ref<ToolPreferencesStorageData>(loadToolPreferencesStorage())

  const pinnedSet = computed(() => new Set(preferences.value.pinnedToolIds))

  const recentTools = computed<ToolDefinition[]>(() => {
    return preferences.value.recentToolIds
      .map((id) => getToolById(id))
      .filter((item): item is ToolDefinition => Boolean(item))
  })

  const showRecentStrip = computed(() => {
    return (
      !searchQuery.value.trim() &&
      activeCategory.value === 'all' &&
      recentTools.value.length > 0
    )
  })

  const filteredTools = computed<ToolDefinition[]>(() => {
    const query = searchQuery.value.trim().toLowerCase()

    const matched = tools.filter((tool) => {
      if (activeCategory.value === 'pinned' && !pinnedSet.value.has(tool.id)) {
        return false
      }
      if (
        activeCategory.value !== 'all' &&
        activeCategory.value !== 'pinned' &&
        tool.category !== activeCategory.value
      ) {
        return false
      }

      if (!query) {
        return true
      }

      return (
        tool.name.toLowerCase().includes(query) ||
        tool.description.toLowerCase().includes(query) ||
        tool.keywords.some((keyword) => keyword.toLowerCase().includes(query))
      )
    })

    return [...matched].sort((a, b) => {
      const aPinned = pinnedSet.value.has(a.id) ? 0 : 1
      const bPinned = pinnedSet.value.has(b.id) ? 0 : 1
      return aPinned - bPinned
    })
  })

  const isPinned = (id: string) => pinnedSet.value.has(id)

  const handleTogglePin = (id: string) => {
    preferences.value = togglePinnedTool(id)
  }

  const resetFilters = () => {
    searchQuery.value = ''
    activeCategory.value = 'all'
  }

  const openTool = (id: string) => {
    router.push({ name: 'tool-detail', params: { id } })
  }

  const handleGlobalKeydown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      searchInputRef.value?.focus()
      return
    }

    if (e.key === 'Escape') {
      const activeEl = document.activeElement
      const isSearchFocused = Boolean(
        activeEl && searchContainerRef.value?.contains(activeEl)
      )
      if (isSearchFocused || searchQuery.value) {
        searchQuery.value = ''
        searchInputRef.value?.blur()
      }
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', handleGlobalKeydown)

    if (prefersReducedMotion()) return

    const validRefs = cardRefs.value.filter(Boolean) as HTMLElement[]
    if (validRefs.length > 0) {
      animate(validRefs, {
        opacity: [0, 1],
        translateY: [60, 0],
        scale: [0.7, 1],
        rotateY: [-15, 0],
        duration: 1000,
        delay: stagger(120, { start: 300 }),
        ease: 'easeOutElastic(1, .6)',
      })
    }

    const validIconRefs = iconRefs.value.filter(Boolean) as HTMLElement[]
    if (validIconRefs.length > 0) {
      animate(validIconRefs, {
        opacity: [0, 1],
        scale: [0, 1],
        rotate: [-180, 0],
        duration: 400,
        delay: stagger(50, { start: 200 }),
        ease: 'easeOutElastic(1, .6)',
      })
    }
  })

  onUnmounted(() => {
    window.removeEventListener('keydown', handleGlobalKeydown)
  })

  const handleCardMouseEnter = (e: MouseEvent) => {
    if (prefersReducedMotion()) return
    const card = e.currentTarget as HTMLElement
    const icon = card.querySelector('.tool-icon') as HTMLElement

    animate(card, {
      scale: 1.05,
      translateY: -12,
      rotateY: 5,
      duration: 400,
      ease: 'easeOutQuad',
    })

    if (icon) {
      animate(icon, {
        scale: 1.15,
        rotate: [0, 10, -5, 0],
        duration: 500,
        ease: 'easeOutElastic(1, .6)',
      })
    }
  }

  const handleCardMouseLeave = (e: MouseEvent) => {
    if (prefersReducedMotion()) return
    const card = e.currentTarget as HTMLElement
    const icon = card.querySelector('.tool-icon') as HTMLElement

    animate(card, {
      scale: 1,
      translateY: 0,
      rotateY: 0,
      duration: 400,
      ease: 'easeOutQuad',
    })

    if (icon) {
      animate(icon, {
        scale: 1,
        rotate: 0,
        duration: 400,
        ease: 'easeOutQuad',
      })
    }
  }

  const triggerCardOpen = (target: HTMLElement, id: string) => {
    if (prefersReducedMotion()) {
      openTool(id)
      return
    }
    animate(target, {
      scale: [1, 0.95, 1],
      duration: 300,
      ease: 'easeOutQuad',
      complete: () => {
        openTool(id)
      },
    })
  }

  const handleCardClick = (e: Event, id: string) => {
    const target = e.currentTarget as HTMLElement
    triggerCardOpen(target, id)
  }

  const handleCardKeydown = (e: KeyboardEvent, id: string) => {
    if (e.key !== 'Enter' && e.key !== ' ') {
      return
    }

    e.preventDefault()
    const target = e.currentTarget as HTMLElement
    triggerCardOpen(target, id)
  }
</script>

<template>
  <div class="tools-home">
    <div class="tools-toolbar">
      <div ref="searchContainerRef" class="tools-search">
        <n-input
          ref="searchInputRef"
          v-model:value="searchQuery"
          clearable
          placeholder="搜索工具名称、描述或关键词（⌘K / Ctrl+K）"
          aria-label="搜索工具"
        />
      </div>

      <div class="category-filters" role="group" aria-label="工具分类筛选">
        <n-button
          v-for="cat in toolCategories"
          :key="cat.id"
          size="small"
          :type="activeCategory === cat.id ? 'primary' : 'default'"
          :secondary="activeCategory !== cat.id"
          class="category-filter-btn"
          @click="activeCategory = cat.id"
        >
          {{ cat.name }}
        </n-button>
      </div>
    </div>

    <div v-if="showRecentStrip" class="recent-strip" aria-label="最近使用">
      <n-text depth="3" class="recent-label">最近使用：</n-text>
      <n-space :size="8" wrap>
        <n-tag
          v-for="recent in recentTools"
          :key="recent.id"
          round
          clickable
          class="recent-chip"
          @click="openTool(recent.id)"
        >
          {{ recent.icon }} {{ recent.name }}
        </n-tag>
      </n-space>
    </div>

    <div v-if="filteredTools.length === 0" class="tools-empty">
      <n-empty
        :description="
          activeCategory === 'pinned'
            ? '还没有收藏的工具，点击卡片右上角 ☆ 即可收藏置顶'
            : '没有匹配的工具'
        "
      >
        <template #extra>
          <n-button secondary @click="resetFilters">重置筛选</n-button>
        </template>
      </n-empty>
    </div>

    <n-grid v-else :cols="'1 s:2 m:3'" :x-gap="20" :y-gap="20" responsive="screen">
      <n-grid-item
        v-for="(tool, index) in filteredTools"
        :key="tool.id"
        :ref="
          (el: any) => {
            if (el) cardRefs[index] = el as HTMLElement
          }
        "
      >
        <n-card
          class="tool-card"
          hoverable
          role="button"
          tabindex="0"
          :aria-label="`打开${tool.name}`"
          @click="handleCardClick($event, tool.id)"
          @keydown="handleCardKeydown($event, tool.id)"
          @mouseenter="handleCardMouseEnter"
          @mouseleave="handleCardMouseLeave"
        >
          <button
            type="button"
            class="pin-btn"
            :class="{ pinned: isPinned(tool.id) }"
            :aria-label="isPinned(tool.id) ? `取消收藏${tool.name}` : `收藏${tool.name}`"
            :aria-pressed="isPinned(tool.id)"
            :title="isPinned(tool.id) ? '取消收藏' : '收藏并置顶'"
            @click.stop="handleTogglePin(tool.id)"
            @keydown.stop
          >
            {{ isPinned(tool.id) ? '★' : '☆' }}
          </button>

          <div class="tool-content">
            <div
              :ref="
                (el) => {
                  if (el) iconRefs[index] = el as HTMLElement
                }
              "
              class="tool-icon"
            >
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
    padding: 2rem 0 4rem;
  }

  .tools-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1.25rem;
    padding: 0.9rem 1rem;
    border-radius: var(--ui-radius-md);
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    background: var(--ui-glass-bg);
    border: 1px solid var(--ui-glass-border);
    box-shadow: var(--ui-shadow-md);
  }

  .tools-search {
    flex: 1 1 260px;
    min-width: 220px;
  }

  .category-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  .recent-strip {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.6rem;
    margin-bottom: 1.5rem;
    padding: 0.65rem 1rem;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-glass-header-bg);
    border: 1px solid var(--ui-glass-border);
  }

  .recent-label {
    font-size: 0.85rem;
    white-space: nowrap;
  }

  .recent-chip {
    cursor: pointer;
    transition: transform 0.2s ease;
  }

  .recent-chip:hover {
    transform: translateY(-1px);
  }

  .tools-empty {
    padding: 3.5rem 1.5rem;
    border-radius: var(--ui-radius-lg);
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    background: var(--ui-glass-bg);
    border: 1px solid var(--ui-glass-border);
    box-shadow: var(--ui-shadow-md);
  }

  .tool-card {
    position: relative;
    cursor: pointer;
    height: 100%;
    transition: all 0.3s ease;
    border-radius: var(--ui-radius-lg);
    overflow: hidden;
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    background: var(--ui-glass-bg);
    border: 1px solid var(--ui-glass-border);
    box-shadow: var(--ui-shadow-md);
  }

  .tool-card:hover {
    background: var(--ui-glass-bg-strong);
    border-color: var(--ui-glass-border-strong);
    box-shadow: var(--ui-shadow-lg);
  }

  .tool-card:focus-visible {
    transform: translateY(-4px);
  }

  .pin-btn {
    position: absolute;
    top: 0.85rem;
    right: 0.85rem;
    z-index: 2;
    width: 2rem;
    height: 2rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--ui-glass-border);
    border-radius: 999px;
    background: var(--ui-glass-header-bg);
    color: rgba(255, 255, 255, 0.7);
    font-size: 1rem;
    line-height: 1;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .pin-btn:hover {
    background: var(--ui-glass-bg-strong);
    border-color: var(--ui-glass-border-strong);
    color: #fff;
    transform: scale(1.08);
  }

  .pin-btn.pinned {
    color: #fbbf24;
    border-color: rgba(251, 191, 36, 0.45);
    background: rgba(251, 191, 36, 0.14);
  }

  .tool-card :deep(.n-card) {
    border-radius: var(--ui-radius-lg);
    background: transparent;
    border: none;
  }

  .tool-card :deep(.n-card__content) {
    padding: 2rem;
    border-radius: var(--ui-radius-lg);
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
