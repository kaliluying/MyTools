<script setup lang="ts">
  import { ref, computed, watch, onMounted } from 'vue'
  import type { SoftwareItem, SoftwareCategory } from '@/types/software'
  import { staticCategories, staticSoftwareList, getCategoriesData, getSoftwareListData } from '@/data/software-data'

  // 响应式状态
  const searchQuery = ref<string>('')
  const selectedCategory = ref<string>('all')
  const selectedSoftware = ref<SoftwareItem | null>(null)
  const currentPage = ref<number>(1)
  const isLoading = ref<boolean>(true)

  // 响应式数据
  const categories = ref<SoftwareCategory[]>(staticCategories)
  const softwareList = ref<SoftwareItem[]>(staticSoftwareList)

  // 常量
  const itemsPerPage = 12

  // 加载数据
  const loadData = async () => {
    try {
      isLoading.value = true
      const [categoriesData, softwareData] = await Promise.all([
        getCategoriesData(),
        getSoftwareListData(),
      ])
      categories.value = categoriesData
      softwareList.value = softwareData
    } catch (error) {
      console.error('Failed to load data:', error)
      // 使用静态数据作为fallback
      categories.value = staticCategories
      softwareList.value = staticSoftwareList
    } finally {
      isLoading.value = false
    }
  }

  // 组件挂载时加载数据
  onMounted(() => {
    loadData()
  })

  // 过滤后的软件列表
  const filteredSoftware = computed(() => {
    let result = softwareList.value

    // 按分类过滤
    if (selectedCategory.value !== 'all') {
      result = result.filter((item) => item.category.includes(selectedCategory.value))
    }

    // 按搜索关键词过滤
    if (searchQuery.value.trim()) {
      const query = searchQuery.value.toLowerCase()
      result = result.filter(
        (item) =>
          item.name.toLowerCase().includes(query) || item.description.toLowerCase().includes(query)
      )
    }

    return result
  })

  // 总页数
  const totalPages = computed(() => {
    return Math.ceil(filteredSoftware.value.length / itemsPerPage)
  })

  // 当前页显示的软件列表
  const paginatedSoftware = computed(() => {
    const start = (currentPage.value - 1) * itemsPerPage
    const end = start + itemsPerPage
    return filteredSoftware.value.slice(start, end)
  })

  // 选择软件查看详情
  const selectSoftware = (software: SoftwareItem) => {
    selectedSoftware.value = software
  }

  // 返回列表
  const goBackToList = () => {
    selectedSoftware.value = null
  }

  // 打开下载链接
  const openLink = (url: string) => {
    // 验证URL安全性，只允许 http/https 协议
    try {
      const parsedUrl = new URL(url)
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        console.warn('不支持的URL协议:', parsedUrl.protocol)
        return
      }
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch {
      console.warn('无效的URL:', url)
    }
  }

  // 切换分类
  const selectCategory = (categoryId: string) => {
    selectedCategory.value = categoryId
    selectedSoftware.value = null
    currentPage.value = 1 // 重置到第一页
  }

  // 切换页码
  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages.value) {
      currentPage.value = page
    }
  }

  // 上一页
  const previousPage = () => {
    if (currentPage.value > 1) {
      currentPage.value--
    }
  }

  // 下一页
  const nextPage = () => {
    if (currentPage.value < totalPages.value) {
      currentPage.value++
    }
  }

  // 监听搜索关键词变化，重置到第一页
  watch(searchQuery, () => {
    currentPage.value = 1
  })

  // 判断 icon 是否为图片路径
  const isImageIcon = (icon: string) => {
    return icon.includes('/') || icon.includes('.') || icon.startsWith('http')
  }

  // 图片加载失败的回退处理
  const handleImageError = (event: Event) => {
    const img = event.target as HTMLImageElement
    // 使用内联SVG作为回退图标
    img.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="%23667eea" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>'
    img.style.objectFit = 'contain'
  }
</script>

<template>
  <div class="software-download-links">
    <!-- 加载状态 -->
    <div v-if="isLoading" class="loading-state">
      <div class="loading-spinner"></div>
      <p class="loading-text">加载中...</p>
    </div>

    <!-- 列表视图 -->
    <div v-else-if="!selectedSoftware" class="list-view">
      <!-- 搜索框 -->
      <div class="search-container">
        <input v-model="searchQuery" type="text" placeholder="搜索软件..." class="search-input" />
      </div>

      <!-- 分类标签栏 -->
      <div class="categories">
        <button v-for="category in categories" :key="category.id"
          :class="['category-btn', { active: selectedCategory === category.id }]" @click="selectCategory(category.id)">
          <span class="category-icon">{{ category.icon }}</span>
          <span class="category-name">{{ category.name }}</span>
        </button>
      </div>

      <!-- 软件卡片网格 -->
      <div v-if="filteredSoftware.length > 0" class="software-grid">
        <div v-for="software in paginatedSoftware" :key="software.id" class="software-card"
          @click="selectSoftware(software)">
          <div class="software-icon">
            <img v-if="isImageIcon(software.icon)" :src="software.icon" :alt="software.name" @error="handleImageError" />
            <span v-else>{{ software.icon }}</span>
          </div>
          <h3 class="software-name">{{ software.name }}</h3>
          <p class="software-description">{{ software.description }}</p>
        </div>
      </div>

      <!-- 空状态提示 -->
      <div v-else class="empty-state">
        <div class="empty-icon">🔍</div>
        <p class="empty-text">未找到匹配的软件</p>
        <p class="empty-hint">尝试使用其他关键词或选择不同的分类</p>
      </div>

      <!-- 分页控件 -->
      <div v-if="totalPages > 1" class="pagination">
        <button class="pagination-btn" :disabled="currentPage === 1" @click="previousPage">
          上一页
        </button>

        <div class="pagination-pages">
          <button v-for="page in totalPages" :key="page" :class="['pagination-page', { active: currentPage === page }]"
            @click="goToPage(page)">
            {{ page }}
          </button>
        </div>

        <button class="pagination-btn" :disabled="currentPage === totalPages" @click="nextPage">
          下一页
        </button>

        <div class="pagination-info">
          第 {{ currentPage }} 页，共 {{ totalPages }} 页
        </div>
      </div>
    </div>

    <!-- 详情视图 -->
    <div v-else class="detail-view">
      <button class="back-button" @click="goBackToList">← 返回</button>

      <div class="detail-header">
        <div class="detail-icon">
          <img v-if="isImageIcon(selectedSoftware.icon)" :src="selectedSoftware.icon" :alt="selectedSoftware.name" @error="handleImageError" />
          <span v-else>{{ selectedSoftware.icon }}</span>
        </div>
        <div class="detail-title">
          <h2 class="detail-name">{{ selectedSoftware.name }}</h2>
        </div>
      </div>

      <div class="detail-description">
        <p>{{ selectedSoftware.fullDescription }}</p>
      </div>

      <div class="detail-links">
        <h3 class="links-title">下载链接</h3>
        <div class="links-grid">
          <button v-for="(link, index) in selectedSoftware.links" :key="index" class="link-button"
            @click="openLink(link.url)">
            <span class="link-label">{{ link.label }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
  .software-download-links {
    width: 100%;
    padding: 0;
  }

  @media (max-width: 768px) {
    .software-download-links {
      padding: 0;
    }

    .detail-description,
    .detail-links {
      padding: 1rem;
    }

    .detail-header {
      padding: 1rem;
    }
  }

  /* 搜索容器 */
  .search-container {
    margin-bottom: 1.5rem;
  }

  .search-input {
    width: 95%;
    padding: 1rem 1.5rem;
    font-size: 1rem;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.8);
    backdrop-filter: blur(10px) saturate(150%);
    -webkit-backdrop-filter: blur(10px) saturate(150%);
    transition: all 0.3s ease;
    box-shadow: 0 4px 15px rgba(31, 38, 135, 0.1);
  }

  .search-input:focus {
    outline: none;
    border-color: rgba(102, 126, 234, 0.5);
    box-shadow: 0 4px 20px rgba(102, 126, 234, 0.2);
    background: rgba(255, 255, 255, 0.95);
  }

  .search-input::placeholder {
    color: #5a6c7d;
    opacity: 0.7;
  }

  /* 分类标签栏 */
  .categories {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-bottom: 2rem;
  }

  .category-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem 1.25rem;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(10px) saturate(150%);
    -webkit-backdrop-filter: blur(10px) saturate(150%);
    cursor: pointer;
    transition: all 0.3s ease;
    font-size: 0.95rem;
    font-weight: 600;
    color: #2c3e50;
    box-shadow: 0 4px 15px rgba(31, 38, 135, 0.1);
  }

  .category-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(31, 38, 135, 0.2);
    background: rgba(255, 255, 255, 0.85);
  }

  .category-btn.active {
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    border-color: transparent;
    box-shadow: 0 6px 20px rgba(102, 126, 234, 0.4);
    transform: translateY(-2px);
  }

  .category-btn.active:hover {
    box-shadow: 0 8px 25px rgba(102, 126, 234, 0.5);
  }

  .category-icon {
    font-size: 1.2rem;
  }

  .category-name {
    white-space: nowrap;
  }

  /* 软件卡片网格 */
  .software-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1.5rem;
  }

  /* 平板布局 - 2列 */
  @media (max-width: 1024px) {
    .software-grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  /* 移动布局 - 1列 */
  @media (max-width: 768px) {
    .software-grid {
      grid-template-columns: 1fr;
    }
  }

  .software-card {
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

  .software-card:hover {
    transform: translateY(-8px) scale(1.02);
    box-shadow:
      0 20px 40px rgba(31, 38, 135, 0.25),
      0 8px 16px rgba(0, 0, 0, 0.15);
    background: rgba(255, 255, 255, 0.85);
    backdrop-filter: blur(25px) saturate(200%);
    -webkit-backdrop-filter: blur(25px) saturate(200%);
  }

  .software-icon {
    font-size: 3rem;
    margin-bottom: 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3rem;
    height: 3rem;
    margin-left: auto;
    margin-right: auto;
  }

  .software-icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .software-name {
    font-size: 1.25rem;
    margin: 0 0 0.75rem 0;
    color: #2c3e50;
    font-weight: 700;
    background: linear-gradient(135deg, #ff6b6b, #4ecdc4);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .software-description {
    color: #5a6c7d;
    margin: 0;
    line-height: 1.6;
    font-size: 0.95rem;
  }

  /* 空状态 */
  .empty-state {
    text-align: center;
    padding: 4rem 2rem;
  }

  .empty-icon {
    font-size: 4rem;
    margin-bottom: 1rem;
    opacity: 0.5;
  }

  .empty-text {
    font-size: 1.25rem;
    color: #2c3e50;
    font-weight: 600;
    margin: 0 0 0.5rem 0;
  }

  .empty-hint {
    color: #5a6c7d;
    margin: 0;
    font-size: 0.95rem;
  }

  /* 列表视图动画 */
  .list-view {
    animation: fadeIn 0.3s ease;
  }

  /* 详情视图 */
  .detail-view {
    animation: fadeIn 0.3s ease;
  }

  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: translateY(10px);
    }

    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .back-button {
    background: rgba(255, 255, 255, 0.8);
    backdrop-filter: blur(10px) saturate(150%);
    -webkit-backdrop-filter: blur(10px) saturate(150%);
    color: #2c3e50;
    border: 1px solid rgba(255, 255, 255, 0.3);
    padding: 0.75rem 1.5rem;
    border-radius: 12px;
    cursor: pointer;
    font-size: 0.95rem;
    font-weight: 600;
    transition: all 0.3s ease;
    box-shadow: 0 4px 15px rgba(31, 38, 135, 0.2);
    margin-bottom: 1.5rem;
  }

  .back-button:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(31, 38, 135, 0.3);
    background: rgba(255, 255, 255, 0.9);
  }

  .detail-header {
    display: flex;
    align-items: center;
    gap: 1.5rem;
    margin-bottom: 2rem;
    padding: 1.5rem;
    background: rgba(255, 255, 255, 0.6);
    backdrop-filter: blur(15px) saturate(150%);
    -webkit-backdrop-filter: blur(15px) saturate(150%);
    border-radius: 20px;
    border: 1px solid rgba(255, 255, 255, 0.3);
    box-shadow: 0 4px 20px rgba(31, 38, 135, 0.1);
  }

  @media (max-width: 768px) {
    .detail-header {
      flex-direction: column;
      text-align: center;
    }
  }

  .detail-icon {
    font-size: 4rem;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 4rem;
    height: 4rem;
  }

  .detail-icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .detail-title {
    flex: 1;
  }

  .detail-name {
    font-size: 2rem;
    margin: 0 0 0.5rem 0;
    color: #2c3e50;
    font-weight: 700;
    background: linear-gradient(135deg, #ff6b6b, #4ecdc4);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  @media (max-width: 768px) {
    .detail-name {
      font-size: 1.5rem;
    }
  }

  .detail-description {
    padding: 1.5rem;
    background: rgba(255, 255, 255, 0.6);
    backdrop-filter: blur(15px) saturate(150%);
    -webkit-backdrop-filter: blur(15px) saturate(150%);
    border-radius: 20px;
    border: 1px solid rgba(255, 255, 255, 0.3);
    margin-bottom: 2rem;
    box-shadow: 0 4px 20px rgba(31, 38, 135, 0.1);
  }

  .detail-description p {
    color: #2c3e50;
    line-height: 1.8;
    margin: 0;
    font-size: 1rem;
  }

  .detail-links {
    padding: 1.5rem;
    background: rgba(255, 255, 255, 0.6);
    backdrop-filter: blur(15px) saturate(150%);
    -webkit-backdrop-filter: blur(15px) saturate(150%);
    border-radius: 20px;
    border: 1px solid rgba(255, 255, 255, 0.3);
    box-shadow: 0 4px 20px rgba(31, 38, 135, 0.1);
  }

  .links-title {
    font-size: 1.25rem;
    color: #2c3e50;
    font-weight: 700;
    margin: 0 0 1rem 0;
  }

  .links-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 1rem;
  }

  @media (max-width: 768px) {
    .links-grid {
      grid-template-columns: 1fr;
    }
  }

  .link-button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    padding: 1rem 1.5rem;
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    border: none;
    border-radius: 12px;
    cursor: pointer;
    font-weight: 600;
    transition: all 0.3s ease;
    box-shadow: 0 4px 15px rgba(102, 126, 234, 0.3);
  }

  .link-button:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4);
  }

  .link-label {
    font-size: 1rem;
  }

  /* 分页控件 */
  .pagination {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    margin-top: 2rem;
    flex-wrap: wrap;
  }

  .pagination-btn {
    padding: 0.75rem 1.5rem;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(10px) saturate(150%);
    -webkit-backdrop-filter: blur(10px) saturate(150%);
    cursor: pointer;
    transition: all 0.3s ease;
    font-size: 0.95rem;
    font-weight: 600;
    color: #2c3e50;
    box-shadow: 0 4px 15px rgba(31, 38, 135, 0.1);
  }

  .pagination-btn:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(31, 38, 135, 0.2);
    background: rgba(255, 255, 255, 0.85);
  }

  .pagination-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    background: rgba(200, 200, 200, 0.5);
    color: #999;
  }

  .pagination-pages {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    justify-content: center;
  }

  .pagination-page {
    width: 2.5rem;
    height: 2.5rem;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(10px) saturate(150%);
    -webkit-backdrop-filter: blur(10px) saturate(150%);
    cursor: pointer;
    transition: all 0.3s ease;
    font-size: 0.95rem;
    font-weight: 600;
    color: #2c3e50;
    box-shadow: 0 4px 15px rgba(31, 38, 135, 0.1);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .pagination-page:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(31, 38, 135, 0.2);
    background: rgba(255, 255, 255, 0.85);
  }

  .pagination-page.active {
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    border-color: transparent;
    box-shadow: 0 6px 20px rgba(102, 126, 234, 0.4);
    transform: translateY(-2px);
  }

  .pagination-page.active:hover {
    box-shadow: 0 8px 25px rgba(102, 126, 234, 0.5);
  }

  .pagination-info {
    padding: 0.75rem 1.25rem;
    background: rgba(255, 255, 255, 0.6);
    backdrop-filter: blur(10px) saturate(150%);
    -webkit-backdrop-filter: blur(10px) saturate(150%);
    border-radius: 12px;
    font-size: 0.9rem;
    color: #5a6c7d;
    font-weight: 600;
    border: 1px solid rgba(255, 255, 255, 0.3);
  }

  @media (max-width: 768px) {
    .pagination {
      flex-direction: column;
      gap: 0.75rem;
    }

    .pagination-info {
      order: -1;
    }
  }

  /* 加载状态 */
  .loading-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 4rem 2rem;
    text-align: center;
  }

  .loading-spinner {
    width: 48px;
    height: 48px;
    border: 4px solid rgba(255, 255, 255, 0.3);
    border-top-color: #667eea;
    border-radius: 50%;
    animation: spin 1s linear infinite;
    margin-bottom: 1rem;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .loading-text {
    color: #5a6c7d;
    font-size: 1rem;
    font-weight: 600;
    margin: 0;
  }
</style>
