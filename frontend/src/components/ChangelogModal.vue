<script setup lang="ts">
  /**
   * 更新日志弹窗组件
   * 功能：
   * 1. 显示最新版本的更新内容
   * 2. 支持展开查看历史版本
   * 3. 根据更新类型显示不同标签颜色
   */

  import { computed, ref } from 'vue'
  import type { ChangelogItem } from '@/data/changelog'
  import { changelog as allChangelogs } from '@/data/changelog'

  /**
   * 组件Props类型定义
   */
  interface Props {
    changelog: ChangelogItem  // 要显示的更新日志对象
    show: boolean             // 是否显示弹窗
  }

  // 接收父组件传入的props
  const props = defineProps<Props>()

  /**
   * 组件事件定义
   * update:show - 双向绑定show状态
   * close - 弹窗关闭时触发
   */
  const emit = defineEmits<{
    'update:show': [value: boolean]
    close: []
  }>()

  // 是否展开历史版本列表
  const showHistory = ref(false)

  /**
   * 更新类型映射表
   * 将type映射为显示文本和颜色
   */
  const typeMap: Record<string, { text: string; color: 'success' | 'error' | 'info' | 'warning' }> = {
    feature: { text: '新功能', color: 'success' },      // 绿色
    fix: { text: '修复', color: 'error' },              // 红色
    improvement: { text: '改进', color: 'info' },       // 蓝色
    breaking: { text: '重大变更', color: 'warning' },   // 黄色
  }

  /**
   * 计算当前更新日志的类型信息（响应式）
   * 如果type不存在于映射表中，默认使用feature类型
   */
  const typeInfo = computed(() => typeMap[props.changelog.type] || typeMap.feature)

  /**
   * 获取指定类型的类型信息（用于历史版本）
   * @param type - 更新类型字符串
   * @returns 类型信息对象（包含文本和颜色）
   */
  const getTypeInfo = (type: string) => typeMap[type as keyof typeof typeMap] || typeMap.feature

  /**
   * 处理弹窗关闭
   * 触发两个事件：
   * 1. 更新show状态（用于v-model双向绑定）
   * 2. 触发close事件（让父组件执行关闭后的逻辑）
   */
  const handleClose = () => {
    emit('update:show', false)
    emit('close')
  }

  /**
   * 切换历史版本展开/收起状态
   */
  const toggleHistory = () => {
    showHistory.value = !showHistory.value
  }

  /**
   * 处理弹窗显示状态更新
   * @param value - 新的显示状态
   */
  const handleShowUpdate = (value: boolean) => {
    emit('update:show', value)
  }
</script>

<template>
  <n-modal :show="show" preset="card" class="changelog-modal" :style="{ maxWidth: '700px', width: '90%' }" title="🎉 更新日志" size="large"
    :bordered="false" :segmented="{
      content: true,
      footer: 'soft',
    }" @update:show="handleShowUpdate">
    <div class="changelog-content">
      <div class="version-header">
        <div class="title-row">
          <n-h2 class="version-title">v{{ changelog.version }}</n-h2>
          <n-tag :type="typeInfo.color" size="small">{{ typeInfo.text }}</n-tag>
        </div>
        <n-text depth="3" class="date-text">{{ changelog.date }}</n-text>
      </div>

      <n-divider class="section-divider" />

      <ul class="changelog-list">
        <li v-for="(item, index) in changelog.items" :key="index" class="changelog-item">
          <span>{{ item }}</span>
        </li>
      </ul>

      <n-divider class="section-divider" />

      <div class="history-section">
        <n-button text @click="toggleHistory" class="history-toggle">
          {{ showHistory ? '▼ 隐藏历史版本' : '▶ 查看历史版本' }}
        </n-button>

        <n-collapse-transition :show="showHistory">
          <div class="history-list">
            <div v-for="(item, index) in allChangelogs.slice(1)" :key="index" class="history-item">
              <div class="history-header">
                <div class="title-row">
                  <n-text strong class="history-version">v{{ item.version }}</n-text>
                  <n-tag :type="getTypeInfo(item.type).color" size="tiny">
                    {{ getTypeInfo(item.type).text }}
                  </n-tag>
                </div>
                <n-text depth="3" class="history-date">{{ item.date }}</n-text>
              </div>
              <ul class="history-changelog-list">
                <li v-for="(change, idx) in item.items" :key="idx" class="history-changelog-item">
                  <span>{{ change }}</span>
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

  .title-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .version-title {
    margin: 0;
  }

  .date-text {
    font-size: 0.9rem;
  }

  .section-divider {
    margin: 1.5rem 0;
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

  .history-version {
    font-size: 1.1rem;
  }

  .history-date {
    font-size: 0.85rem;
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
