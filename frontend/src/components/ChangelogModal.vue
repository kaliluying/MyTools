<script setup lang="ts">
  import { computed, ref } from 'vue'
  import type { ChangelogItem } from '@/data/changelog'
  import { changelog as allChangelogs } from '@/data/changelog'

  interface Props {
    changelog: ChangelogItem
    show: boolean
  }

  const props = defineProps<Props>()

  const emit = defineEmits<{
    'update:show': [value: boolean]
    close: []
  }>()

  const showHistory = ref(false)

  const typeMap = {
    feature: { text: '新功能', color: 'success' },
    fix: { text: '修复', color: 'error' },
    improvement: { text: '改进', color: 'info' },
    breaking: { text: '重大变更', color: 'warning' },
  }

  const typeInfo = computed(() => typeMap[props.changelog.type] || typeMap.feature)

  const getTypeInfo = (type: string) => typeMap[type as keyof typeof typeMap] || typeMap.feature

  const handleClose = () => {
    emit('update:show', false)
    emit('close')
  }

  const toggleHistory = () => {
    showHistory.value = !showHistory.value
  }
</script>

<template>
  <n-modal :show="show" preset="card" :style="{ maxWidth: '700px', width: '90%' }" title="🎉 更新日志" size="large"
    :bordered="false" :segmented="{
      content: true,
      footer: 'soft',
    }" @update:show="(val: boolean) => emit('update:show', val)">
    <div class="changelog-content">
      <div class="version-header">
        <div style="display: flex; align-items: center; gap: 0.5rem">
          <n-h2 style="margin: 0">v{{ changelog.version }}</n-h2>
          <n-tag :type="typeInfo.color as any" size="small">{{ typeInfo.text }}</n-tag>
        </div>
        <n-text depth="3" style="font-size: 0.9rem">{{ changelog.date }}</n-text>
      </div>

      <n-divider style="margin: 1.5rem 0" />

      <ul class="changelog-list">
        <li v-for="(item, index) in changelog.items" :key="index" class="changelog-item">
          {{ item }}
        </li>
      </ul>

      <n-divider style="margin: 1.5rem 0" />

      <div class="history-section">
        <n-button text @click="toggleHistory" class="history-toggle">
          {{ showHistory ? '▼ 隐藏历史版本' : '▶ 查看历史版本' }}
        </n-button>

        <n-collapse-transition :show="showHistory">
          <div class="history-list">
            <div v-for="(item, index) in allChangelogs.slice(1)" :key="index" class="history-item">
              <div class="history-header">
                <div style="display: flex; align-items: center; gap: 0.5rem">
                  <n-text strong style="font-size: 1.1rem">v{{ item.version }}</n-text>
                  <n-tag :type="getTypeInfo(item.type).color as any" size="tiny">
                    {{ getTypeInfo(item.type).text }}
                  </n-tag>
                </div>
                <n-text depth="3" style="font-size: 0.85rem">{{ item.date }}</n-text>
              </div>
              <ul class="history-changelog-list">
                <li v-for="(change, idx) in item.items" :key="idx" class="history-changelog-item">
                  {{ change }}
                </li>
              </ul>
            </div>
          </div>
        </n-collapse-transition>
      </div>
    </div>

    <template #footer>
      <div class="changelog-footer">
        <n-button type="primary" block @click="handleClose">知道了</n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
  .changelog-content {
    padding: 0.5rem 0;
  }

  .version-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.5rem;
  }

  .changelog-list {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .changelog-item {
    padding: 0.5rem 0;
    padding-left: 1.5rem;
    position: relative;
    line-height: 1.6;
  }

  .changelog-item::before {
    content: '•';
    position: absolute;
    left: 0;
    color: rgba(255, 255, 255, 0.6);
    font-size: 1.2rem;
  }

  .changelog-footer {
    padding: 0;
  }

  .history-section {
    margin-top: 1rem;
  }

  .history-toggle {
    font-size: 0.95rem;
    padding: 0.5rem 0;
    transition: all 0.3s ease;
  }

  .history-toggle:hover {
    color: rgba(255, 255, 255, 0.9);
  }

  .history-list {
    margin-top: 1rem;
    max-height: 400px;
    overflow-y: auto;
    padding-right: 0.5rem;
  }

  .history-list::-webkit-scrollbar {
    width: 6px;
  }

  .history-list::-webkit-scrollbar-track {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 3px;
  }

  .history-list::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.2);
    border-radius: 3px;
  }

  .history-list::-webkit-scrollbar-thumb:hover {
    background: rgba(255, 255, 255, 0.3);
  }

  .history-item {
    padding: 1rem;
    margin-bottom: 1rem;
    background: rgba(255, 255, 255, 0.03);
    border-radius: 12px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    transition: all 0.3s ease;
  }

  .history-item:hover {
    background: rgba(255, 255, 255, 0.05);
    border-color: rgba(255, 255, 255, 0.12);
  }

  .history-item:last-child {
    margin-bottom: 0;
  }

  .history-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.75rem;
  }

  .history-changelog-list {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .history-changelog-item {
    padding: 0.35rem 0;
    padding-left: 1.2rem;
    position: relative;
    line-height: 1.5;
    font-size: 0.9rem;
  }

  .history-changelog-item::before {
    content: '◦';
    position: absolute;
    left: 0;
    color: rgba(255, 255, 255, 0.5);
    font-size: 1rem;
  }

  @media (max-width: 640px) {
    .version-header {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.5rem;
    }

    .history-header {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.3rem;
    }

    .history-list {
      max-height: 300px;
    }
  }
</style>
