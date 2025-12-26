<script setup lang="ts">
  /**
   * 资产分配计算器组件
   * 用于计算和管理个人资产分配方案
   * 支持百分比和固定金额两种分配方式
   * 支持多种计费周期（月付/季付/年付）
   */
  import { ref, computed, watch, onMounted } from 'vue'
  import html2canvas from 'html2canvas'

  // LocalStorage 存储键名
  const STORAGE_KEY = 'asset-allocation-data'

  // 总金额（响应式）
  const totalAmount = ref(0)

  /**
   * 子分类接口定义
   * @property id - 唯一标识符
   * @property name - 子分类名称
   * @property type - 分配类型：百分比或固定金额
   * @property value - 分配值
   * @property billingCycle - 计费周期（可选）
   */
  interface SubCategory {
    id: number
    name: string
    type: 'percentage' | 'amount'
    value: number
    billingCycle?: 'monthly' | 'quarterly' | 'yearly'
  }

  /**
   * 主分类接口定义
   * @property id - 唯一标识符
   * @property name - 分类名称
   * @property percentage - 分配百分比
   * @property color - 显示颜色
   * @property children - 子分类数组
   */
  interface Category {
    id: number
    name: string
    percentage: number
    color: string
    children: SubCategory[]
  }

  // 默认分类配置
  const defaultCategories: Category[] = [
    { id: 1, name: '成长性投资', percentage: 25, color: '#667eea', children: [] },
    { id: 2, name: '紧急备用金', percentage: 15, color: '#f093fb', children: [] },
    { id: 3, name: '生活开支', percentage: 50, color: '#4facfe', children: [] },
    { id: 4, name: '奖励', percentage: 10, color: '#43e97b', children: [] }
  ]

  // 分类数据
  const categories = ref<Category[]>([])
  // 分类ID生成器
  let categoryNextId = 1
  // 子分类ID生成器
  let subCategoryNextId = 1
  // 展开的分类集合
  const expandedCategories = ref<Set<number>>(new Set())

  /**
   * 计算分类的金额
   * @param category - 分类对象
   * @returns 根据百分比计算的金额
   */
  const getCategoryAmount = (category: Category) => {
    return totalAmount.value * (category.percentage / 100)
  }

  /**
   * 计算子分类的月度金额
   * @param subCategory - 子分类对象
   * @param parentAmount - 父分类总金额
   * @returns 转换后的月度金额
   */
  const getSubCategoryAmount = (subCategory: SubCategory, parentAmount: number) => {
    if (subCategory.type === 'percentage') {
      return parentAmount * (subCategory.value / 100)
    }
    let amount = subCategory.value
    // 将年付/季付转换为月付
    if (subCategory.billingCycle === 'yearly') {
      amount = amount / 12
    } else if (subCategory.billingCycle === 'quarterly') {
      amount = amount / 3
    }
    return amount
  }

  /**
   * 计算分类的剩余金额
   * @param category - 分类对象
   * @returns 分类总金额减去所有子分类金额后的剩余
   */
  const getCategoryRemaining = (category: Category) => {
    const categoryAmount = getCategoryAmount(category)
    const childrenTotal = category.children.reduce((sum, child) => {
      return sum + getSubCategoryAmount(child, categoryAmount)
    }, 0)
    return categoryAmount - childrenTotal
  }

  /**
   * 计算属性：包含所有分配详情的数组
   * 包含金额、子分类金额、已花费和剩余金额
   */
  const allocations = computed(() => {
    return categories.value.map(category => {
      const amount = getCategoryAmount(category)
      const childrenAmounts = category.children.map(child => ({
        ...child,
        amount: getSubCategoryAmount(child, amount)
      }))
      const spent = childrenAmounts.reduce((sum, child) => sum + child.amount, 0)
      const remaining = getCategoryRemaining(category)
      return {
        ...category,
        amount,
        childrenAmounts,
        spent,
        remaining
      }
    })
  })

  /**
   * 计算属性：已分配的总金额
   */
  const totalAllocated = computed(() => {
    return allocations.value.reduce((sum, item) => sum + item.amount, 0)
  })

  /**
   * 格式化金额显示
   * @param amount - 金额数值
   * @returns 格式化后的字符串（自动转换为万/亿单位）
   */
  const formatAmount = (amount: number) => {
    if (amount >= 100000000) {
      return `${(amount / 100000000).toFixed(2)} 亿`
    }
    if (amount >= 10000) {
      return `${(amount / 10000).toFixed(2)} 万`
    }
    return `${amount.toFixed(2)} 元`
  }

  /**
   * 保存数据到 LocalStorage
   * 包含总金额、分类数据和ID生成器状态
   */
  const saveToStorage = () => {
    try {
      const data = {
        totalAmount: totalAmount.value,
        categories: categories.value,
        categoryNextId,
        subCategoryNextId
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch (error) {
      console.error('保存失败:', error)
    }
  }

  /**
   * 从 LocalStorage 加载数据
   * 如果没有保存的数据，则使用默认配置
   * 确保ID生成器不会产生重复ID
   */
  const loadFromStorage = () => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const data = JSON.parse(stored)
        if (data.totalAmount !== undefined) {
          totalAmount.value = data.totalAmount
        }
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          categories.value = data.categories
          // 确保ID生成器大于所有现有ID
          if (data.categoryNextId !== undefined) {
            categoryNextId = Math.max(categoryNextId, data.categoryNextId, ...categories.value.map(c => c.id).concat([0]))
          }
          if (data.subCategoryNextId !== undefined) {
            const allSubIds = categories.value.flatMap(c => c.children.map(sc => sc.id))
            subCategoryNextId = Math.max(subCategoryNextId, data.subCategoryNextId, ...allSubIds.concat([0]))
          }
        } else {
          // 使用默认分类
          categories.value = JSON.parse(JSON.stringify(defaultCategories))
          categoryNextId = Math.max(...defaultCategories.map(c => c.id)) + 1
        }
      } else {
        // 首次使用，加载默认分类
        categories.value = JSON.parse(JSON.stringify(defaultCategories))
        categoryNextId = Math.max(...defaultCategories.map(c => c.id)) + 1
      }
    } catch (error) {
      console.error('加载失败:', error)
      categories.value = JSON.parse(JSON.stringify(defaultCategories))
      categoryNextId = Math.max(...defaultCategories.map(c => c.id)) + 1
    }
  }

  /**
   * 切换分类的展开/折叠状态
   * @param categoryId - 分类ID
   */
  const toggleCategory = (categoryId: number) => {
    if (expandedCategories.value.has(categoryId)) {
      expandedCategories.value.delete(categoryId)
    } else {
      expandedCategories.value.add(categoryId)
    }
  }

  /**
   * 检查分类是否已展开
   * @param categoryId - 分类ID
   * @returns 是否展开
   */
  const isCategoryExpanded = (categoryId: number) => {
    return expandedCategories.value.has(categoryId)
  }

  // 组件挂载时加载数据并自动展开有子分类的项
  onMounted(() => {
    loadFromStorage()
    categories.value.forEach(cat => {
      if (cat.children.length > 0) {
        expandedCategories.value.add(cat.id)
      }
    })
  })

  // 监听数据变化，自动保存（深度监听）
  watch([totalAmount, categories], () => {
    saveToStorage()
  }, { deep: true })

  /**
   * 处理金额输入（失焦时）
   * 确保输入值不小于0
   */
  const handleAmountInput = (event: Event) => {
    const target = event.target as HTMLInputElement
    const value = parseFloat(target.value) || 0
    if (value < 0) {
      totalAmount.value = 0
      target.value = '0'
    } else {
      totalAmount.value = value
    }
  }

  /**
   * 处理金额输入（实时）
   * 允许空值和负号输入，但实际值不小于0
   */
  const handleAmountInputRealTime = (event: Event) => {
    const target = event.target as HTMLInputElement
    const inputValue = target.value.trim()
    if (inputValue === '' || inputValue === '-') {
      totalAmount.value = 0
      return
    }
    const value = parseFloat(inputValue)
    if (!isNaN(value) && value >= 0) {
      totalAmount.value = value
    }
  }

  /**
   * 更新分类名称
   * @param id - 分类ID
   * @param name - 新名称
   */
  const updateCategoryName = (id: number, name: string) => {
    const category = categories.value.find(c => c.id === id)
    if (category) {
      category.name = name
    }
  }

  /**
   * 更新分类百分比
   * @param id - 分类ID
   * @param percentage - 新百分比（自动限制在0-100之间）
   */
  const updateCategoryPercentage = (id: number, percentage: number) => {
    const category = categories.value.find(c => c.id === id)
    if (category) {
      category.percentage = Math.max(0, Math.min(100, percentage))
    }
  }

  /**
   * 添加新分类
   * 自动分配颜色并生成唯一ID
   */
  const addCategory = () => {
    const colors = ['#667eea', '#f093fb', '#4facfe', '#43e97b', '#f59e0b', '#ef4444', '#10b981', '#8b5cf6']
    categories.value.push({
      id: categoryNextId++,
      name: '新分类',
      percentage: 0,
      color: colors[categoryNextId % colors.length],
      children: []
    })
  }

  /**
   * 删除分类
   * @param id - 分类ID
   */
  const removeCategory = (id: number) => {
    const index = categories.value.findIndex(c => c.id === id)
    if (index > -1) {
      categories.value.splice(index, 1)
    }
  }

  /**
   * 添加子分类
   * @param categoryId - 父分类ID
   */
  const addSubCategory = (categoryId: number) => {
    const category = categories.value.find(c => c.id === categoryId)
    if (category) {
      category.children.push({
        id: subCategoryNextId++,
        name: '',
        type: 'amount',
        value: 0,
        billingCycle: 'monthly'  // 默认月付
      })
      // 自动展开分类以显示新添加的子分类
      expandedCategories.value.add(categoryId)
    }
  }

  /**
   * 删除子分类
   * @param categoryId - 父分类ID
   * @param subCategoryId - 子分类ID
   */
  const removeSubCategory = (categoryId: number, subCategoryId: number) => {
    const category = categories.value.find(c => c.id === categoryId)
    if (category) {
      const index = category.children.findIndex(sc => sc.id === subCategoryId)
      if (index > -1) {
        category.children.splice(index, 1)
      }
    }
  }

  /**
   * 更新子分类名称
   * @param categoryId - 父分类ID
   * @param subCategoryId - 子分类ID
   * @param name - 新名称
   */
  const updateSubCategoryName = (categoryId: number, subCategoryId: number, name: string) => {
    const category = categories.value.find(c => c.id === categoryId)
    if (category) {
      const subCategory = category.children.find(sc => sc.id === subCategoryId)
      if (subCategory) {
        subCategory.name = name
      }
    }
  }

  /**
   * 更新子分类数值
   * @param categoryId - 父分类ID
   * @param subCategoryId - 子分类ID
   * @param value - 新数值（确保不小于0）
   */
  const updateSubCategoryValue = (categoryId: number, subCategoryId: number, value: number) => {
    const category = categories.value.find(c => c.id === categoryId)
    if (category) {
      const subCategory = category.children.find(sc => sc.id === subCategoryId)
      if (subCategory) {
        subCategory.value = Math.max(0, value)
      }
    }
  }

  /**
   * 更新子分类类型
   * @param categoryId - 父分类ID
   * @param subCategoryId - 子分类ID
   * @param type - 新类型（百分比或固定金额）
   */
  const updateSubCategoryType = (categoryId: number, subCategoryId: number, type: 'percentage' | 'amount') => {
    const category = categories.value.find(c => c.id === categoryId)
    if (category) {
      const subCategory = category.children.find(sc => sc.id === subCategoryId)
      if (subCategory) {
        subCategory.type = type
        // 百分比类型时限制最大值为100
        if (type === 'percentage') {
          subCategory.value = Math.min(100, subCategory.value)
        }
      }
    }
  }

  /**
   * 更新子分类计费周期
   * @param categoryId - 父分类ID
   * @param subCategoryId - 子分类ID
   * @param billingCycle - 新计费周期
   */
  const updateSubCategoryBillingCycle = (categoryId: number, subCategoryId: number, billingCycle: 'monthly' | 'quarterly' | 'yearly') => {
    const category = categories.value.find(c => c.id === categoryId)
    if (category) {
      const subCategory = category.children.find(sc => sc.id === subCategoryId)
      if (subCategory) {
        subCategory.billingCycle = billingCycle
      }
    }
  }

  // 计算器DOM引用，用于导出图片
  const calculatorRef = ref<HTMLElement | null>(null)

  /**
   * 导出为图片
   * 使用 html2canvas 将计算器界面转换为PNG图片
   * 自动替换输入框和下拉框为静态文本以改善导出效果
   */
  const exportToImage = async () => {
    if (!calculatorRef.value) return
    try {
      const canvas = await html2canvas(calculatorRef.value, {
        backgroundColor: '#1a1b26',  // 设置背景色
        scale: 2,  // 提高清晰度
        useCORS: true,  // 允许跨域图片
        logging: false,  // 关闭日志
        allowTaint: true,
        ignoreElements: (element: Element) => element.classList.contains('no-export'),  // 忽略带有 no-export 类的元素
        onclone: (clonedDoc) => {
          const clonedElement = clonedDoc.querySelector('.asset-allocation')
          const originalElement = calculatorRef.value
          if (!clonedElement || !originalElement) return

          // 将输入框替换为静态文本
          const originalInputs = originalElement.querySelectorAll('input')
          const clonedInputs = clonedElement.querySelectorAll('input')
          clonedInputs.forEach((input: Element, i: number) => {
            const htmlInput = input as HTMLInputElement
            const originalInput = originalInputs[i] as HTMLInputElement
            if (!originalInput) return
            const span = clonedDoc.createElement('span')
            span.textContent = originalInput.value || originalInput.placeholder
            const style = window.getComputedStyle(originalInput)
            span.style.cssText = `
              display: inline-block;
              padding: ${style.padding};
              background: ${style.backgroundColor};
              color: ${style.color};
              font-size: ${style.fontSize};
              font-weight: ${style.fontWeight};
              border-radius: ${style.borderRadius};
              width: ${style.width};
              text-align: ${style.textAlign};
            `
            htmlInput.parentNode?.replaceChild(span, htmlInput)
          })

          // 将下拉框替换为静态文本
          const originalSelects = originalElement.querySelectorAll('select')
          const clonedSelects = clonedElement.querySelectorAll('select')
          clonedSelects.forEach((select: Element, i: number) => {
            const htmlSelect = select as HTMLSelectElement
            const originalSelect = originalSelects[i] as HTMLSelectElement
            if (!originalSelect) return
            const span = clonedDoc.createElement('span')
            span.textContent = originalSelect.options[originalSelect.selectedIndex]?.textContent || ''
            const style = window.getComputedStyle(originalSelect)
            span.style.cssText = `
              display: inline-block;
              padding: ${style.padding};
              background: ${style.backgroundColor};
              color: ${style.color};
              font-size: ${style.fontSize};
              font-weight: ${style.fontWeight};
              border-radius: ${style.borderRadius};
            `
            htmlSelect.parentNode?.replaceChild(span, htmlSelect)
          })
        }
      })
      // 创建下载链接
      const link = document.createElement('a')
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      link.download = `资产分配-${timestamp}.png`
      link.href = canvas.toDataURL('image/png')
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (error) {
      console.error('导出失败:', error)
    }
  }

  /**
   * 复制结果到剪贴板
   * 生成纯文本格式的分配方案
   */
  const copyToClipboard = () => {
    let text = `资产分配方案\n总金额：${formatAmount(totalAmount.value)}\n\n`
    allocations.value.forEach(item => {
      text += `${item.name}：${item.percentage}% - ${formatAmount(item.amount)}\n`
      if (item.childrenAmounts.length > 0) {
        item.childrenAmounts.forEach(child => {
          text += `  - ${child.name}：${child.type === 'percentage' ? `${child.value}%` : formatAmount(child.value)} - ${formatAmount(child.amount)}\n`
        })
        if (item.remaining !== 0) {
          text += `  - 其他：${formatAmount(item.remaining)}\n`
        }
      }
    })
    navigator.clipboard.writeText(text).then(() => {
      alert('已复制到剪贴板')
    }).catch(() => {
      alert('复制失败')
    })
  }
</script>

<template>
  <div class="asset-allocation-container">
    <div class="header-actions">
      <button @click="exportToImage" class="action-btn no-export">
        <span class="icon">📷</span> 保存为图片
      </button>
      <button @click="copyToClipboard" class="action-btn no-export">
        <span class="icon">📋</span> 复制结果
      </button>
    </div>

    <div class="asset-allocation" ref="calculatorRef">
      <div class="calculator-header">
        <h1>资产分配计算器</h1>
        <div class="date-tag">{{ new Date().toLocaleDateString() }}</div>
      </div>

      <div class="section input-section">
        <div class="section-title">总金额</div>
        <div class="amount-input-wrapper">
          <input type="number" :value="totalAmount" @input="handleAmountInputRealTime($event)"
            @blur="handleAmountInput($event)" min="0" step="0.01" class="amount-input" placeholder="输入总金额"
            autocomplete="off" />
          <span class="amount-unit">元</span>
        </div>
      </div>

      <div class="section allocation-section">
        <div class="section-title-header">
          <span class="section-title">分配方案</span>
          <button @click="addCategory" class="add-category-btn">+ 添加分类</button>
        </div>
        <div class="allocation-list">
          <div v-for="item in allocations" :key="item.id" class="allocation-item">
            <div class="category-header">
              <button v-if="item.childrenAmounts.length > 0" @click="toggleCategory(item.id)" class="collapse-btn">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" stroke-width="2" :class="{ 'expanded': isCategoryExpanded(item.id) }">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
              <div class="category-info">
                <input type="text" :value="item.name"
                  @input="updateCategoryName(item.id, ($event.target as HTMLInputElement).value)"
                  class="category-name-input" autocomplete="off" />
                <div class="category-percentage-wrapper">
                  <input type="number" :value="item.percentage"
                    @input="updateCategoryPercentage(item.id, parseFloat(($event.target as HTMLInputElement).value) || 0)"
                    min="0" max="100" step="0.1" class="category-percentage-input" autocomplete="off" />
                  <span class="percentage-unit">%</span>
                </div>
              </div>
              <button @click="removeCategory(item.id)" class="remove-category-btn">删除</button>
            </div>
            <div class="progress-bar-wrapper">
              <div class="progress-bar" :style="{ width: `${item.percentage}%`, backgroundColor: item.color }"></div>
            </div>
            <div class="allocation-amount">{{ formatAmount(item.amount) }}</div>

            <div v-show="isCategoryExpanded(item.id)" class="sub-categories">
              <div v-for="child in item.childrenAmounts" :key="child.id" class="sub-category-item">
                <input type="text" :value="child.name"
                  @input="updateSubCategoryName(item.id, child.id, ($event.target as HTMLInputElement).value)"
                  class="sub-category-name-input" placeholder="子分类名称" autocomplete="off" />
                <select :value="child.type"
                  @change="updateSubCategoryType(item.id, child.id, ($event.target as HTMLSelectElement).value as 'percentage' | 'amount')"
                  class="sub-category-type-select">
                  <option value="percentage">百分比</option>
                  <option value="amount">金额</option>
                </select>
                <!-- 新增：当类型为金额时显示计费周期选择 -->
                <select v-if="child.type === 'amount'" :value="child.billingCycle || 'monthly'"
                  @change="updateSubCategoryBillingCycle(item.id, child.id, ($event.target as HTMLSelectElement).value as 'monthly' | 'quarterly' | 'yearly')"
                  class="sub-category-billing-select">
                  <option value="monthly">月付</option>
                  <option value="quarterly">季付</option>
                  <option value="yearly">年付</option>
                </select>
                <input type="number" :value="child.value"
                  @input="updateSubCategoryValue(item.id, child.id, parseFloat(($event.target as HTMLInputElement).value) || 0)"
                  :min="0" :max="child.type === 'percentage' ? 100 : undefined" step="0.01"
                  class="sub-category-value-input" :placeholder="child.type === 'percentage' ? '百分比' : '金额'"
                  autocomplete="off" />
                <span class="sub-category-unit">{{ child.type === 'percentage' ? '%' : (child.billingCycle === 'yearly'
                  ? '元/年' : child.billingCycle === 'quarterly' ? '元/季' : '元/月') }}</span>
                <span class="sub-category-amount">{{ formatAmount(child.amount) }}/月</span>
                <button @click="removeSubCategory(item.id, child.id)" class="remove-sub-btn">删除</button>
              </div>
              <button @click="addSubCategory(item.id)" class="add-sub-category-btn">+ 添加子分类</button>
            </div>
            <div v-if="item.childrenAmounts.length > 0" class="category-summary">
              <div class="spent-amount">
                <span class="spent-label">花费：</span>
                <span class="spent-value">{{ formatAmount(item.spent) }}</span>
              </div>
              <div v-if="item.remaining !== 0" class="remaining-amount">
                <span class="remaining-label">剩余：</span>
                <span class="remaining-value">{{ formatAmount(item.remaining) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="section summary-section">
        <div class="summary-item">
          <span class="summary-label">总金额：</span>
          <span class="summary-value">{{ formatAmount(totalAmount) }}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">已分配：</span>
          <span class="summary-value">{{ formatAmount(totalAllocated) }}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">总比例：</span>
          <span class="summary-value">{{categories.reduce((sum, c) => sum + c.percentage, 0).toFixed(1)}}%</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
  .asset-allocation-container {
    /* max-width: 900px; */
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .header-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    padding: 0.5rem 0;
  }

  .action-btn {
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    border: none;
    padding: 0.6rem 1.2rem;
    border-radius: 8px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    transition: all 0.2s ease;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.2);
  }

  .action-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 8px rgba(0, 0, 0, 0.3);
  }

  .action-btn:active {
    transform: translateY(0);
  }

  .calculator-header {
    margin-bottom: 1.5rem;
    text-align: center;
    padding-bottom: 1rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  }

  .calculator-header h1 {
    font-size: 1.8rem;
    color: #ffffff;
    margin: 0 0 0.5rem 0;
    font-weight: 700;
  }

  .date-tag {
    font-size: 0.9rem;
    color: #a0aec0;
    background: rgba(255, 255, 255, 0.05);
    display: inline-block;
    padding: 0.2rem 0.8rem;
    border-radius: 20px;
  }

  .asset-allocation {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    background: #1a1b26;
    padding: 2rem;
    border-radius: 16px;
  }

  .section {
    background: rgba(255, 255, 255, 0.05);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 12px;
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .section-title-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.5rem;
  }

  .section-title {
    font-size: 1.1rem;
    font-weight: 600;
    color: #ffffff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  }

  .add-category-btn {
    padding: 0.4rem 0.8rem;
    background: rgba(102, 126, 234, 0.2);
    color: #93c5fd;
    border: 1px dashed rgba(102, 126, 234, 0.4);
    border-radius: 6px;
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .add-category-btn:hover {
    background: rgba(102, 126, 234, 0.3);
    border-color: rgba(102, 126, 234, 0.6);
  }

  .amount-input-wrapper {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .amount-input {
    flex: 1;
    padding: 0.8rem 1rem;
    border: none;
    border-radius: 8px;
    background: rgba(102, 126, 234, 0.2);
    color: #ffffff;
    font-size: 1.2rem;
    font-weight: 600;
    outline: none;
    transition: all 0.2s ease;
  }

  .amount-input:focus {
    background: rgba(102, 126, 234, 0.3);
    box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.4);
  }

  .amount-input::-webkit-inner-spin-button,
  .amount-input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .amount-input[type=number] {
    appearance: textfield;
    -moz-appearance: textfield;
  }

  .amount-unit {
    font-size: 1rem;
    color: #cbd5e0;
    font-weight: 500;
    min-width: 30px;
  }

  .allocation-list {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .allocation-item {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1rem;
    background: rgba(255, 255, 255, 0.03);
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  .category-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .collapse-btn {
    padding: 0.4rem;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 6px;
    color: #ffffff;
    cursor: pointer;
    transition: all 0.2s ease;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .collapse-btn:hover {
    background: rgba(255, 255, 255, 0.15);
    border-color: rgba(255, 255, 255, 0.3);
  }

  .collapse-btn svg {
    transition: transform 0.3s ease;
  }

  .collapse-btn svg.expanded {
    transform: rotate(180deg);
  }

  .category-info {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex: 1;
  }

  .category-name-input {
    flex: 1;
    padding: 0.5rem 0.75rem;
    border: none;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.1);
    color: #ffffff;
    font-size: 1rem;
    font-weight: 600;
    outline: none;
    transition: all 0.2s ease;
  }

  .category-name-input:focus {
    background: rgba(255, 255, 255, 0.15);
    box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.4);
  }

  .category-percentage-wrapper {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  .category-percentage-input {
    width: 80px;
    padding: 0.5rem 0.75rem;
    border: none;
    border-radius: 6px;
    background: rgba(102, 126, 234, 0.2);
    color: #ffffff;
    font-size: 0.95rem;
    font-weight: 600;
    text-align: center;
    outline: none;
    transition: all 0.2s ease;
  }

  .category-percentage-input:focus {
    background: rgba(102, 126, 234, 0.3);
    box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.4);
  }

  .category-percentage-input::-webkit-inner-spin-button,
  .category-percentage-input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .category-percentage-input[type=number] {
    appearance: textfield;
    -moz-appearance: textfield;
  }

  .percentage-unit {
    font-size: 0.9rem;
    color: #cbd5e0;
    font-weight: 500;
  }

  .remove-category-btn {
    padding: 0.4rem 0.8rem;
    background: rgba(239, 68, 68, 0.2);
    color: #fca5a5;
    border: 1px solid rgba(239, 68, 68, 0.3);
    border-radius: 6px;
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .remove-category-btn:hover {
    background: rgba(239, 68, 68, 0.3);
    border-color: rgba(239, 68, 68, 0.5);
  }

  .progress-bar-wrapper {
    width: 100%;
    height: 12px;
    background: rgba(255, 255, 255, 0.1);
    border-radius: 6px;
    overflow: hidden;
  }

  .progress-bar {
    height: 100%;
    border-radius: 6px;
    transition: width 0.3s ease;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
  }

  .allocation-amount {
    font-size: 1.1rem;
    color: #ffffff;
    font-weight: 700;
    text-align: right;
  }

  .sub-categories {
    margin-top: 0.5rem;
    padding-top: 0.75rem;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    animation: slideDown 0.3s ease;
  }

  @keyframes slideDown {
    from {
      opacity: 0;
      max-height: 0;
      transform: translateY(-10px);
    }

    to {
      opacity: 1;
      max-height: 1000px;
      transform: translateY(0);
    }
  }

  .category-summary {
    margin-top: 0.5rem;
    padding-top: 0.75rem;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .sub-category-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem;
    background: rgba(255, 255, 255, 0.02);
    border-radius: 6px;
  }

  .sub-category-name-input {
    flex: 1;
    padding: 0.4rem 0.6rem;
    border: none;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.08);
    color: #ffffff;
    font-size: 0.9rem;
    outline: none;
    transition: all 0.2s ease;
  }

  .sub-category-name-input:focus {
    background: rgba(255, 255, 255, 0.12);
    box-shadow: 0 0 0 2px rgba(79, 172, 254, 0.4);
  }

  .sub-category-name-input::placeholder {
    color: rgba(255, 255, 255, 0.4);
  }

  .sub-category-type-select {
    padding: 0.4rem 2rem 0.4rem 0.6rem;
    border: none;
    border-radius: 6px;
    background: rgba(79, 172, 254, 0.2);
    color: #ffffff;
    font-size: 0.85rem;
    font-weight: 500;
    outline: none;
    cursor: pointer;
    transition: all 0.2s ease;
    appearance: none;
    -webkit-appearance: none;
    -moz-appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23ffffff' d='M6 9L1 4h10z'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 0.6rem center;
    background-size: 12px;
  }

  .sub-category-type-select:hover {
    background-color: rgba(79, 172, 254, 0.3);
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23ffffff' d='M6 9L1 4h10z'/%3E%3C/svg%3E");
  }

  .sub-category-type-select:focus {
    background-color: rgba(79, 172, 254, 0.3);
    box-shadow: 0 0 0 2px rgba(79, 172, 254, 0.4);
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23ffffff' d='M6 9L1 4h10z'/%3E%3C/svg%3E");
  }

  .sub-category-type-select option {
    background: #1a1b26;
    color: #ffffff;
    padding: 0.5rem;
  }

  .sub-category-value-input {
    width: 100px;
    padding: 0.4rem 0.6rem;
    border: none;
    border-radius: 6px;
    background: rgba(79, 172, 254, 0.2);
    color: #ffffff;
    font-size: 0.9rem;
    font-weight: 600;
    text-align: center;
    outline: none;
    transition: all 0.2s ease;
  }

  .sub-category-value-input:focus {
    background: rgba(79, 172, 254, 0.3);
    box-shadow: 0 0 0 2px rgba(79, 172, 254, 0.4);
  }

  .sub-category-value-input::-webkit-inner-spin-button,
  .sub-category-value-input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .sub-category-value-input[type=number] {
    appearance: textfield;
    -moz-appearance: textfield;
  }

  .sub-category-unit {
    font-size: 0.85rem;
    color: #cbd5e0;
    font-weight: 500;
    min-width: 25px;
  }

  .sub-category-amount {
    font-size: 0.9rem;
    color: #ffffff;
    font-weight: 600;
    min-width: 80px;
    text-align: right;
  }

  .remove-sub-btn {
    padding: 0.3rem 0.6rem;
    background: rgba(239, 68, 68, 0.2);
    color: #fca5a5;
    border: 1px solid rgba(239, 68, 68, 0.3);
    border-radius: 6px;
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .remove-sub-btn:hover {
    background: rgba(239, 68, 68, 0.3);
    border-color: rgba(239, 68, 68, 0.5);
  }

  .add-sub-category-btn {
    width: 100%;
    padding: 0.5rem;
    background: rgba(79, 172, 254, 0.15);
    color: #93c5fd;
    border: 1px dashed rgba(79, 172, 254, 0.4);
    border-radius: 6px;
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .add-sub-category-btn:hover {
    background: rgba(79, 172, 254, 0.25);
    border-color: rgba(79, 172, 254, 0.6);
  }

  .spent-amount {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 0.5rem;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
  }

  .spent-label {
    font-size: 0.9rem;
    color: #cbd5e0;
    font-weight: 500;
  }

  .spent-value {
    font-size: 0.95rem;
    color: #4facfe;
    font-weight: 600;
  }

  .remaining-amount {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 0.5rem;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
  }

  .remaining-label {
    font-size: 0.9rem;
    color: #cbd5e0;
    font-weight: 500;
  }

  .remaining-value {
    font-size: 0.95rem;
    color: #ffffff;
    font-weight: 600;
  }

  .summary-section {
    background: linear-gradient(135deg, rgba(102, 126, 234, 0.15), rgba(118, 75, 162, 0.15));
    border: 1px solid rgba(102, 126, 234, 0.3);
  }

  .summary-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.75rem 0;
  }

  .summary-label {
    font-size: 1rem;
    color: #cbd5e0;
    font-weight: 500;
  }

  .summary-value {
    font-size: 1.3rem;
    color: #ffffff;
    font-weight: 700;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  }

  .sub-category-billing-select {
    padding: 0.4rem 2rem 0.4rem 0.6rem;
    border: none;
    border-radius: 6px;
    background: rgba(67, 233, 123, 0.2);
    color: #ffffff;
    font-size: 0.85rem;
    font-weight: 500;
    outline: none;
    cursor: pointer;
    transition: all 0.2s ease;
    appearance: none;
    -webkit-appearance: none;
    -moz-appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23ffffff' d='M6 9L1 4h10z'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 0.6rem center;
    background-size: 12px;
  }

  .sub-category-billing-select:hover {
    background-color: rgba(67, 233, 123, 0.3);
  }

  .sub-category-billing-select:focus {
    background-color: rgba(67, 233, 123, 0.3);
    box-shadow: 0 0 0 2px rgba(67, 233, 123, 0.4);
  }

  .sub-category-billing-select option {
    background: #1a1b26;
    color: #ffffff;
    padding: 0.5rem;
  }

  @media (max-width: 768px) {
    .asset-allocation-container {
      max-width: 100%;
    }

    .asset-allocation {
      gap: 1.25rem;
      padding: 1.5rem;
    }

    .section {
      padding: 1.25rem;
    }

    .header-actions {
      flex-direction: column;
    }

    .action-btn {
      width: 100%;
      justify-content: center;
    }

    .category-info {
      flex-direction: column;
      align-items: stretch;
    }

    .category-percentage-wrapper {
      width: 100%;
    }

    .category-percentage-input {
      width: 100%;
    }

    .sub-category-item {
      flex-wrap: wrap;
      align-items: center;
    }

    .sub-category-name-input {
      flex: 1 1 100%;
      min-width: 0;
    }

    .sub-category-value-input {
      flex: 1;
      min-width: 60px;
    }

    .sub-category-amount {
      flex: 1;
      min-width: 70px;
    }

    .remove-sub-btn {
      flex-shrink: 0;
      padding: 0.3rem 0.5rem;
    }

    .remove-category-btn {
      flex-shrink: 0;
      padding: 0.3rem 0.5rem;
    }
  }
</style>
