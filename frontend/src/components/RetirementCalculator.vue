<script setup lang="ts">
  import { ref, computed, reactive, onMounted, watch } from 'vue'
  import html2canvas from 'html2canvas'
  import { loadRetirementStorage, saveRetirementStorage } from '@/modules/retirement-calculator/storage'
  import type { RetirementExpenses, RetirementStorageData } from '@/modules/retirement-calculator/types'

  // 6个支出类别（单位：元）
  const expenses = reactive<RetirementExpenses>({
    housing: 0, // 住房固定
    food: 0,    // 餐饮生鲜
    daily: 0,   // 日常消耗
    medical: 0, // 医保看病
    transport: 0, // 通讯快递
    electronic: 0, // 电子游戏
    subscription: 0 // 会员订阅
  })

  // 年平均回报率（0-100%）
  const returnRate = ref(0)
  // 年平均提取率（0-100%）
  const withdrawalRate = ref(0)

  // 年平均收入（0-30万，单位：万元）
  const annualIncome = ref(0)

  // 计算年平均支出（单位：元）
  const annualExpense = computed(() => {
    return expenses.housing + expenses.food + expenses.daily + expenses.medical + expenses.transport + expenses.electronic + expenses.subscription
  })

  // FIRE退休所需金额（单位：元）= 年平均支出的25倍
  const fireAmount = computed(() => {
    return annualExpense.value * 25
  })

  // 回报率对应的数值 = 回报率 * 退休所需总资金（单位：元）
  const returnAmount = computed(() => {
    return (returnRate.value / 100) * fireAmount.value
  })

  // 提取率对应的数值 = 提取率 * 退休所需总资金（单位：元）
  const withdrawalAmount = computed(() => {
    return (withdrawalRate.value / 100) * fireAmount.value
  })

  // 计算退休所需总资金能花费多少年
  // 假设每年提取固定金额，同时资金按回报率复利增长
  const yearsToSpend = computed(() => {
    if (withdrawalRate.value === 0 || fireAmount.value === 0) {
      return Infinity
    }

    const annualWithdrawal = withdrawalAmount.value
    const returnRateDecimal = returnRate.value / 100

    // 如果提取率大于回报率，资金会逐渐减少
    if (withdrawalRate.value > returnRate.value) {
      // 使用复利模型计算资金耗尽时间
      // F_n = F * (1 + r)^n - W * [(1 + r)^n - 1] / r
      // 当 F_n = 0 时，求解 n
      // 简化计算：如果回报率很小，使用线性近似
      if (returnRateDecimal < 0.01) {
        const netWithdrawal = annualWithdrawal - (returnRateDecimal * fireAmount.value)
        if (netWithdrawal <= 0) {
          return Infinity
        }
        return fireAmount.value / netWithdrawal
      } else {
        // 使用迭代方法计算
        let currentAmount = fireAmount.value
        let years = 0
        while (currentAmount > 0 && years < 1000) {
          currentAmount = currentAmount * (1 + returnRateDecimal) - annualWithdrawal
          years++
        }
        return years >= 1000 ? Infinity : years
      }
    } else {
      // 如果回报率大于等于提取率，理论上可以永久维持
      return Infinity
    }
  })

  // 年平均余额（单位：元） = 年平均收入(万->元) - 年平均支出(元)
  const annualBalance = computed(() => {
    return (annualIncome.value * 10000) - annualExpense.value
  })

  // 计算需要多少年能够达到退休所需总资金
  // 考虑4%的复利收益
  const yearsToRetirement = computed(() => {
    if (annualBalance.value <= 0 || fireAmount.value <= 0) {
      return Infinity
    }

    let currentAmount = 0
    let years = 0
    const interestRate = 0.04 // 4%复利

    while (currentAmount < fireAmount.value && years < 1000) {
      // 每年增加：年平均余额 + 当前金额的4%收益
      currentAmount = currentAmount * (1 + interestRate) + annualBalance.value
      years++
    }

    return years >= 1000 ? Infinity : years
  })

  // 格式化数字显示（保留2位小数）
  const formatNumber = (num: number) => {
    if (num === Infinity) {
      return '∞'
    }
    return num.toFixed(2)
  }

  // 格式化大数字（单位：元）
  const formatLargeNumber = (num: number) => {
    if (num === Infinity) {
      return '∞'
    }
    if (num >= 100000000) {
      return `${(num / 100000000).toFixed(2)} 亿`
    }
    if (num >= 10000) {
      return `${(num / 10000).toFixed(2)} 万`
    }
    return `${num.toFixed(0)} 元`
  }

  // 验证并限制支出输入值（0-10万元）
  const validateExpenseInput = (value: number) => {
    if (isNaN(value) || value < 0) {
      return 0
    }
    if (value > 100000) {
      return 100000
    }
    return Math.round(value) // 取整
  }

  // 处理支出输入
  const handleExpenseInput = (event: Event, key: keyof typeof expenses) => {
    const target = event.target as HTMLInputElement
    const inputValue = target.value.trim()

    // 如果输入为空，设置为0
    if (inputValue === '' || inputValue === '-') {
      expenses[key] = 0
      target.value = '0'
      return
    }

    const value = parseFloat(inputValue) || 0
    const validated = validateExpenseInput(value)
    // 直接更新 reactive 值，这会触发滑轨同步更新
    expenses[key] = validated
    // 更新输入框显示值
    target.value = validated.toString()
  }

  // 处理支出输入（实时更新，用于 input 事件）
  const handleExpenseInputRealTime = (event: Event, key: keyof typeof expenses) => {
    const target = event.target as HTMLInputElement
    const inputValue = target.value.trim()

    // 如果输入为空，设置为0并更新
    if (inputValue === '' || inputValue === '-') {
      expenses[key] = 0
      return
    }

    const value = parseFloat(inputValue)
    // 如果输入无效，不更新
    if (isNaN(value)) {
      return
    }

    // 实时更新，但限制范围
    const validated = validateExpenseInput(value)
    expenses[key] = validated

    // 如果值被限制，更新输入框显示
    if (validated !== value) {
      // 使用 nextTick 确保 DOM 更新
      setTimeout(() => {
        target.value = validated.toString()
      }, 0)
    }
  }

  // 验证并限制收入输入值（0-30万）
  const validateIncomeInput = (value: number) => {
    if (isNaN(value) || value < 0) {
      return 0
    }
    if (value > 30) {
      return 30
    }
    return Math.round(value * 10) / 10 // 保留1位小数
  }

  // 处理收入输入
  const handleIncomeInput = (event: Event) => {
    const target = event.target as HTMLInputElement
    const value = parseFloat(target.value) || 0
    const validated = validateIncomeInput(value)
    annualIncome.value = validated
    target.value = validated.toString()
  }

  // 处理收入输入（实时更新，用于 input 事件）
  const handleIncomeInputRealTime = (event: Event) => {
    const target = event.target as HTMLInputElement
    const inputValue = target.value.trim()

    // 如果输入为空，设置为0并更新
    if (inputValue === '' || inputValue === '-') {
      annualIncome.value = 0
      return
    }

    const value = parseFloat(inputValue)
    // 如果输入无效，不更新
    if (isNaN(value)) {
      return
    }

    // 实时更新，但限制范围
    const validated = validateIncomeInput(value)
    annualIncome.value = validated

    // 如果值被限制，更新输入框显示
    if (validated !== value) {
      setTimeout(() => {
        target.value = validated.toString()
      }, 0)
    }
  }

  // 验证并限制利率输入值（0-100%）
  const validateRateInput = (value: number) => {
    if (isNaN(value) || value < 0) {
      return 0
    }
    if (value > 100) {
      return 100
    }
    return Math.round(value * 10) / 10 // 保留1位小数
  }

  // 处理利率输入
  const handleRateInput = (event: Event, type: 'return' | 'withdrawal') => {
    const target = event.target as HTMLInputElement
    const inputValue = target.value.trim()

    // 如果输入为空，设置为0
    if (inputValue === '' || inputValue === '-') {
      if (type === 'return') returnRate.value = 0
      else withdrawalRate.value = 0
      target.value = '0'
      return
    }

    const value = parseFloat(inputValue) || 0
    const validated = validateRateInput(value)

    if (type === 'return') returnRate.value = validated
    else withdrawalRate.value = validated

    target.value = validated.toString()
  }

  // 处理利率输入（实时更新）
  const handleRateInputRealTime = (event: Event, type: 'return' | 'withdrawal') => {
    const target = event.target as HTMLInputElement
    const inputValue = target.value.trim()

    if (inputValue === '' || inputValue === '-') {
      if (type === 'return') returnRate.value = 0
      else withdrawalRate.value = 0
      return
    }

    const value = parseFloat(inputValue)
    if (isNaN(value)) return

    const validated = validateRateInput(value)

    if (type === 'return') returnRate.value = validated
    else withdrawalRate.value = validated

    if (validated !== value) {
      setTimeout(() => {
        target.value = validated.toString()
      }, 0)
    }
  }

  // 导出图片功能
  const calculatorRef = ref<HTMLElement | null>(null)

  const getStorageSnapshot = (): RetirementStorageData => ({
    expenses: {
      housing: expenses.housing,
      food: expenses.food,
      daily: expenses.daily,
      medical: expenses.medical,
      transport: expenses.transport,
      electronic: expenses.electronic,
      subscription: expenses.subscription,
    },
    returnRate: returnRate.value,
    withdrawalRate: withdrawalRate.value,
    annualIncome: annualIncome.value,
  })

  const applyStorageSnapshot = (data: RetirementStorageData) => {
    expenses.housing = data.expenses.housing
    expenses.food = data.expenses.food
    expenses.daily = data.expenses.daily
    expenses.medical = data.expenses.medical
    expenses.transport = data.expenses.transport
    expenses.electronic = data.expenses.electronic
    expenses.subscription = data.expenses.subscription
    returnRate.value = data.returnRate
    withdrawalRate.value = data.withdrawalRate
    annualIncome.value = data.annualIncome
  }

  onMounted(() => {
    applyStorageSnapshot(loadRetirementStorage())
  })

  watch(
    [
      () => expenses.housing,
      () => expenses.food,
      () => expenses.daily,
      () => expenses.medical,
      () => expenses.transport,
      () => expenses.electronic,
      () => expenses.subscription,
      returnRate,
      withdrawalRate,
      annualIncome,
    ],
    () => {
      saveRetirementStorage(getStorageSnapshot())
    }
  )

  const exportToImage = async () => {
    if (!calculatorRef.value) {
      console.warn('计算器引用不存在，无法导出图片')
      return
    }

    try {
      const canvas = await html2canvas(calculatorRef.value, {
        backgroundColor: '#1a1b26', // 使用深色背景，匹配当前主题
        scale: 2, // 提高清晰度
        useCORS: true,
        logging: false,
        allowTaint: true,
        ignoreElements: (element: Element) => element.classList.contains('no-export') // 忽略不需要导出的元素
      })

      const link = document.createElement('a')
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      link.download = `FIRE-Plan-${timestamp}.png`
      link.href = canvas.toDataURL('image/png')
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (error) {
      console.error('导出图片失败:', error)
      alert('导出图片失败，请稍后重试')
    }
  }
</script>

<template>
  <div class="retirement-calculator-container">
    <div class="header-actions">
      <button @click="exportToImage" class="export-btn no-export">
        <span class="icon">📷</span> 保存为图片
      </button>
    </div>

    <div class="retirement-calculator" ref="calculatorRef">
      <!-- 标题 -->
      <div class="calculator-header">
        <h1>我的 FIRE 退休计划</h1>
        <div class="date-tag">{{ new Date().toLocaleDateString() }}</div>
      </div>

      <!-- 第一部分：年平均支出 -->
      <div class="section expense-section">
        <div class="section-title">年平均支出</div>
        <div class="expense-grid">
          <div class="expense-item">
            <label class="expense-label">住房固定</label>
            <div class="slider-wrapper">
              <input type="range" v-model.number="expenses.housing" min="0" max="100000" step="100" class="slider" />
              <input type="number" :value="expenses.housing" @input="handleExpenseInputRealTime($event, 'housing')"
                @blur="handleExpenseInput($event, 'housing')" min="0" max="100000" step="100" class="expense-input" />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">餐饮生鲜</label>
            <div class="slider-wrapper">
              <input type="range" v-model.number="expenses.food" min="0" max="100000" step="100" class="slider" />
              <input type="number" :value="expenses.food" @input="handleExpenseInputRealTime($event, 'food')"
                @blur="handleExpenseInput($event, 'food')" min="0" max="100000" step="100" class="expense-input" />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">日常消耗</label>
            <div class="slider-wrapper">
              <input type="range" v-model.number="expenses.daily" min="0" max="100000" step="100" class="slider" />
              <input type="number" :value="expenses.daily" @input="handleExpenseInputRealTime($event, 'daily')"
                @blur="handleExpenseInput($event, 'daily')" min="0" max="100000" step="100" class="expense-input" />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">医保看病</label>
            <div class="slider-wrapper">
              <input type="range" v-model.number="expenses.medical" min="0" max="100000" step="100" class="slider" />
              <input type="number" :value="expenses.medical" @input="handleExpenseInputRealTime($event, 'medical')"
                @blur="handleExpenseInput($event, 'medical')" min="0" max="100000" step="100" class="expense-input" />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">通讯快递</label>
            <div class="slider-wrapper">
              <input type="range" v-model.number="expenses.transport" min="0" max="100000" step="100" class="slider" />
              <input type="number" :value="expenses.transport" @input="handleExpenseInputRealTime($event, 'transport')"
                @blur="handleExpenseInput($event, 'transport')" min="0" max="100000" step="100" class="expense-input" />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">电子游戏</label>
            <div class="slider-wrapper">
              <input type="range" v-model.number="expenses.electronic" min="0" max="100000" step="100" class="slider" />
              <input type="number" :value="expenses.electronic"
                @input="handleExpenseInputRealTime($event, 'electronic')"
                @blur="handleExpenseInput($event, 'electronic')" min="0" max="100000" step="100"
                class="expense-input" />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">会员订阅</label>
            <div class="slider-wrapper">
              <input type="range" v-model.number="expenses.subscription" min="0" max="100000" step="100"
                class="slider" />
              <input type="number" :value="expenses.subscription"
                @input="handleExpenseInputRealTime($event, 'subscription')"
                @blur="handleExpenseInput($event, 'subscription')" min="0" max="100000" step="100"
                class="expense-input" />
              <span class="expense-unit">元</span>
            </div>
          </div>
        </div>
        <div class="total-expense">
          <span class="total-label">总计：</span>
          <span class="total-value">{{ formatLargeNumber(annualExpense) }}</span>
        </div>
      </div>

      <!-- 第二部分：FIRE退休所需金额 -->
      <div class="section fire-section">
        <div class="section-title">FIRE退休所需金额</div>
        <div class="fire-amount-display">
          <span class="fire-label">退休所需总资金 = 年平均支出 × 25</span>
          <span class="fire-value">{{ formatLargeNumber(fireAmount) }}</span>
        </div>
      </div>

      <!-- 第三部分：回报率和提取率 -->
      <div class="section rate-section">
        <div class="section-title">退休资金管理</div>

        <div class="rate-item">
          <label class="rate-label">年平均回报率</label>
          <div class="slider-wrapper">
            <input type="range" v-model.number="returnRate" min="0" max="100" step="0.1" class="slider" />
            <input type="number" :value="returnRate" @input="handleRateInputRealTime($event, 'return')"
              @blur="handleRateInput($event, 'return')" min="0" max="100" step="0.1" class="expense-input" />
            <span class="expense-unit">%</span>
          </div>
          <div class="rate-result">
            对应数值：{{ formatLargeNumber(returnAmount) }}
          </div>
        </div>

        <div class="rate-item">
          <label class="rate-label">年平均提取率</label>
          <div class="slider-wrapper">
            <input type="range" v-model.number="withdrawalRate" min="0" max="100" step="0.1" class="slider" />
            <input type="number" :value="withdrawalRate" @input="handleRateInputRealTime($event, 'withdrawal')"
              @blur="handleRateInput($event, 'withdrawal')" min="0" max="100" step="0.1" class="expense-input" />
            <span class="expense-unit">%</span>
          </div>
          <div class="rate-result">
            对应数值：{{ formatLargeNumber(withdrawalAmount) }}
          </div>
        </div>

        <div class="years-result">
          <span class="years-label">退休资金可维持年限：</span>
          <span class="years-value">
            {{ yearsToSpend === Infinity ? '永久' : `${formatNumber(yearsToSpend)} 年` }}
          </span>
        </div>
      </div>

      <!-- 第四部分：计算存多久能达到退休所需总资金 -->
      <div class="section savings-section">
        <div class="section-title">达到退休目标所需时间</div>

        <div class="income-item">
          <label class="income-label">年平均收入</label>
          <div class="slider-wrapper">
            <input type="range" v-model.number="annualIncome" min="0" max="30" step="0.1" class="slider" />
            <input type="number" :value="annualIncome" @input="handleIncomeInputRealTime($event)"
              @blur="handleIncomeInput($event)" min="0" max="30" step="0.1" class="expense-input" />
            <span class="expense-unit">万</span>
          </div>
        </div>

        <div class="retirement-result">
          <span class="retirement-label">达到退休所需总资金需要：</span>
          <span class="retirement-value">
            {{ yearsToRetirement === Infinity ? '无法达到' : `${formatNumber(yearsToRetirement)} 年` }}
          </span>
          <div class="retirement-note">（考虑4%复利收益）</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
  .retirement-calculator-container {
    max-width: 900px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .header-actions {
    display: flex;
    justify-content: flex-end;
    padding: 0.5rem 0;
  }

  .export-btn {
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

  .export-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 8px rgba(0, 0, 0, 0.3);
  }

  .export-btn:active {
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

  .retirement-calculator {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    background: #1a1b26;
    /* 确保导出时有背景色 */
    padding: 2rem;
    border-radius: 16px;
    /* 导出时可能需要调整阴影 */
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

  .section-title {
    font-size: 1.1rem;
    font-weight: 600;
    color: #ffffff;
    margin-bottom: 0.5rem;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  }

  /* 支出部分 */
  .expense-grid {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .expense-item {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .expense-label {
    font-size: 0.9rem;
    color: #cbd5e0;
    font-weight: 500;
  }

  /* 滑轨样式 */
  .slider-wrapper {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .slider {
    flex: 1;
    height: 6px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.1);
    outline: none;
    -webkit-appearance: none;
    appearance: none;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: linear-gradient(135deg, #667eea, #764ba2);
    cursor: pointer;
    box-shadow: 0 2px 6px rgba(102, 126, 234, 0.4);
    transition: all 0.2s ease;
  }

  .slider::-webkit-slider-thumb:hover {
    transform: scale(1.2);
    box-shadow: 0 3px 8px rgba(102, 126, 234, 0.6);
  }

  .slider::-moz-range-thumb {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: linear-gradient(135deg, #667eea, #764ba2);
    cursor: pointer;
    border: none;
    box-shadow: 0 2px 6px rgba(102, 126, 234, 0.4);
    transition: all 0.2s ease;
  }

  .slider::-moz-range-thumb:hover {
    transform: scale(1.2);
    box-shadow: 0 3px 8px rgba(102, 126, 234, 0.6);
  }

  .slider-value {
    min-width: 70px;
    text-align: right;
    font-size: 0.9rem;
    color: #ffffff;
    font-weight: 600;
    background: rgba(102, 126, 234, 0.2);
    padding: 0.25rem 0.75rem;
    border-radius: 6px;
  }

  .expense-input {
    width: 80px;
    padding: 0.4rem 0.5rem;
    border: none;
    border-radius: 6px;
    background: rgba(102, 126, 234, 0.2);
    color: #ffffff;
    font-size: 0.9rem;
    font-weight: 600;
    text-align: center;
    outline: none;
    transition: all 0.2s ease;
  }

  .expense-input:focus {
    background: rgba(102, 126, 234, 0.3);
    box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.4);
  }

  .expense-input::-webkit-inner-spin-button,
  .expense-input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .expense-input[type=number] {
    appearance: textfield;
    -moz-appearance: textfield;
  }

  .expense-unit {
    font-size: 0.9rem;
    color: #cbd5e0;
    font-weight: 500;
    min-width: 20px;
  }

  .total-expense {
    margin-top: 0.5rem;
    padding: 1rem;
    background: rgba(102, 126, 234, 0.15);
    border-radius: 8px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border: 1px solid rgba(102, 126, 234, 0.3);
  }

  .total-label {
    font-size: 1rem;
    color: #cbd5e0;
    font-weight: 500;
  }

  .total-value {
    font-size: 1.3rem;
    color: #ffffff;
    font-weight: 700;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  }

  /* FIRE部分 */
  .fire-section {
    background: linear-gradient(135deg, rgba(102, 126, 234, 0.15), rgba(118, 75, 162, 0.15));
    border: 1px solid rgba(102, 126, 234, 0.3);
  }

  .fire-amount-display {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 1rem;
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
  }

  .fire-label {
    font-size: 0.9rem;
    color: #cbd5e0;
  }

  .fire-value {
    font-size: 1.8rem;
    color: #ffffff;
    font-weight: 700;
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
  }

  /* 回报率和提取率部分 */
  .rate-item {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 1rem;
    background: rgba(255, 255, 255, 0.03);
    border-radius: 8px;
  }

  .rate-label {
    font-size: 0.9rem;
    color: #cbd5e0;
    font-weight: 500;
  }

  .rate-result {
    font-size: 0.85rem;
    color: #a0aec0;
    margin-top: 0.25rem;
  }

  .years-result {
    margin-top: 1rem;
    padding: 1rem;
    background: rgba(102, 126, 234, 0.15);
    border-radius: 8px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border: 1px solid rgba(102, 126, 234, 0.3);
  }

  .years-label {
    font-size: 1rem;
    color: #cbd5e0;
    font-weight: 500;
  }

  .years-value {
    font-size: 1.3rem;
    color: #ffffff;
    font-weight: 700;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  }

  /* 储蓄部分 */
  .income-item {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .income-label {
    font-size: 0.9rem;
    color: #cbd5e0;
    font-weight: 500;
  }

  .retirement-result {
    margin-top: 1rem;
    padding: 1.5rem;
    background: rgba(102, 126, 234, 0.15);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    border: 1px solid rgba(102, 126, 234, 0.3);
  }

  .retirement-label {
    font-size: 1rem;
    color: #cbd5e0;
    font-weight: 500;
  }

  .retirement-value {
    font-size: 1.8rem;
    color: #ffffff;
    font-weight: 700;
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
  }

  .retirement-note {
    font-size: 0.8rem;
    color: #a0aec0;
    font-style: italic;
  }

  /* 响应式设计 */
  @media (max-width: 768px) {
    .retirement-calculator-container {
      max-width: 100%;
    }

    .retirement-calculator {
      gap: 1.25rem;
      padding: 1.5rem;
    }

    .section {
      padding: 1.25rem;
    }

    .slider-wrapper {
      flex-direction: column;
      align-items: stretch;
      gap: 0.5rem;
    }

    .slider-wrapper .expense-input {
      width: 100%;
    }

    .slider-wrapper .expense-unit {
      align-self: flex-start;
    }

    /* 在移动端，输入框和单位应该在同一行 */
    .expense-item .slider-wrapper,
    .rate-item .slider-wrapper,
    .income-item .slider-wrapper {
      display: grid;
      grid-template-columns: 1fr auto;
      grid-template-rows: auto auto;
      gap: 0.5rem;
    }

    .slider-wrapper .slider {
      grid-column: 1 / -1;
    }

    .slider-wrapper .expense-input {
      grid-column: 1;
    }

    .slider-wrapper .expense-unit {
      grid-column: 2;
      align-self: center;
    }

    .slider-value {
      text-align: center;
    }

    .total-expense,
    .years-result {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.5rem;
    }

    .fire-value,
    .retirement-value {
      font-size: 1.5rem;
    }
  }
</style>
