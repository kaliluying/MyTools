<script setup lang="ts">
import { ref, computed, reactive, watch } from 'vue'
import { useMessage } from 'naive-ui'
import { mapAssetAllocationToRetirement } from '@/modules/finance-planner/bridge'
import {
  calculateAnnualBalance,
  calculateAnnualExpense,
  calculateAnnualReturnAmount,
  calculateAnnualWithdrawalAmount,
  calculateFireAmount,
  calculateYearsToRetirement,
  calculateYearsToSpend,
  formatRetirementAmount,
  formatRetirementNumber,
  validateExpenseInput,
  validateIncomeInput,
  validateRateInput,
} from '@/modules/finance-planner/retirementLogic'
import type {
  AssetAllocationStorageData,
  RetirementExpenses,
  RetirementStorageData,
} from '@/modules/finance-planner/types'
import { exportElementAsPng } from '@/utils/exportImage'

const props = defineProps<{
  initialData: RetirementStorageData
  allocationData: AssetAllocationStorageData
}>()

const emit = defineEmits<{
  change: [data: RetirementStorageData]
}>()

const message = useMessage()

// 支出类别（单位：元）
const expenses = reactive<RetirementExpenses>({
  housing: props.initialData.expenses.housing, // 住房固定
  food: props.initialData.expenses.food, // 餐饮生鲜
  daily: props.initialData.expenses.daily, // 日常消耗
  medical: props.initialData.expenses.medical, // 医保看病
  transport: props.initialData.expenses.transport, // 通讯快递
  electronic: props.initialData.expenses.electronic, // 电子游戏
  subscription: props.initialData.expenses.subscription, // 会员订阅
})

// 年平均回报率（0-100%）
const returnRate = ref(props.initialData.returnRate)
// 年平均提取率（0-100%）
const withdrawalRate = ref(props.initialData.withdrawalRate)

// 年平均收入（0-30万，单位：万元）
const annualIncome = ref(props.initialData.annualIncome)

// 计算年平均支出（单位：元）
const annualExpense = computed(() => calculateAnnualExpense(expenses))

// FIRE退休所需金额（单位：元）= 年平均支出的25倍
const fireAmount = computed(() => calculateFireAmount(annualExpense.value))

// 回报率对应的数值 = 回报率 * 退休所需总资金（单位：元）
const returnAmount = computed(() => calculateAnnualReturnAmount(fireAmount.value, returnRate.value))

// 提取率对应的数值 = 提取率 * 退休所需总资金（单位：元）
const withdrawalAmount = computed(() =>
  calculateAnnualWithdrawalAmount(fireAmount.value, withdrawalRate.value),
)

// 计算退休所需总资金能花费多少年
const yearsToSpend = computed(() =>
  calculateYearsToSpend(fireAmount.value, returnRate.value, withdrawalRate.value),
)

// 年平均余额（单位：元） = 年平均收入(万->元) - 年平均支出(元)
const annualBalance = computed(() =>
  calculateAnnualBalance(annualIncome.value, annualExpense.value),
)

// 计算需要多少年能够达到退休所需总资金（按4%复利）
const yearsToRetirement = computed(() =>
  calculateYearsToRetirement(fireAmount.value, annualBalance.value),
)

// 格式化数字显示（保留2位小数）
const formatNumber = formatRetirementNumber

// 格式化大数字（单位：元）
const formatLargeNumber = formatRetirementAmount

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

const getSnapshot = (): RetirementStorageData => ({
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

const syncPreview = computed(() => mapAssetAllocationToRetirement(props.allocationData))

const syncFromAssetAllocation = () => {
  const preview = syncPreview.value
  if (!preview.hasData) {
    return
  }
  expenses.housing = preview.expenses.housing
  expenses.food = preview.expenses.food
  expenses.daily = preview.expenses.daily
  expenses.medical = preview.expenses.medical
  expenses.transport = preview.expenses.transport
  expenses.electronic = preview.expenses.electronic
  expenses.subscription = preview.expenses.subscription
  annualIncome.value = preview.annualIncome

  if (preview.incomeCapped) {
    message.success('已同步资金分配数据（年收入已按上限 30 万填入）')
  } else {
    message.success('已从资金分配同步年化收支')
  }
}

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
    emit('change', getSnapshot())
  },
)

const exportToImage = async () => {
  if (!calculatorRef.value) {
    console.warn('计算器引用不存在，无法导出图片')
    return
  }

  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    await exportElementAsPng(calculatorRef.value, `FIRE-Plan-${timestamp}.png`, {
      backgroundColor: '#1a1b26',
      allowTaint: true,
    })
    message.success('导出成功')
  } catch (error) {
    console.error('导出图片失败:', error)
    message.error('导出图片失败，请稍后重试')
  }
}
</script>

<template>
  <div class="retirement-calculator-container">
    <div class="header-actions no-export">
      <div class="sync-banner">
        <span class="sync-banner-text">
          <template v-if="syncPreview.hasData">
            来自资金分配：年化收入 {{ syncPreview.rawAnnualIncomeWan }} 万 · 年化生活开支
            {{ formatLargeNumber(syncPreview.annualLivingExpense) }}
          </template>
          <template v-else> 可先在「资金与预算分配」中填写月总资金与开支后一键同步 </template>
        </span>
        <button
          type="button"
          class="sync-btn"
          :disabled="!syncPreview.hasData"
          @click="syncFromAssetAllocation"
        >
          🔄 从资金分配同步
        </button>
      </div>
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
              <input
                type="range"
                v-model.number="expenses.housing"
                min="0"
                max="100000"
                step="100"
                class="slider"
              />
              <input
                type="number"
                :value="expenses.housing"
                @input="handleExpenseInputRealTime($event, 'housing')"
                @blur="handleExpenseInput($event, 'housing')"
                min="0"
                max="100000"
                step="100"
                class="expense-input"
              />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">餐饮生鲜</label>
            <div class="slider-wrapper">
              <input
                type="range"
                v-model.number="expenses.food"
                min="0"
                max="100000"
                step="100"
                class="slider"
              />
              <input
                type="number"
                :value="expenses.food"
                @input="handleExpenseInputRealTime($event, 'food')"
                @blur="handleExpenseInput($event, 'food')"
                min="0"
                max="100000"
                step="100"
                class="expense-input"
              />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">日常消耗</label>
            <div class="slider-wrapper">
              <input
                type="range"
                v-model.number="expenses.daily"
                min="0"
                max="100000"
                step="100"
                class="slider"
              />
              <input
                type="number"
                :value="expenses.daily"
                @input="handleExpenseInputRealTime($event, 'daily')"
                @blur="handleExpenseInput($event, 'daily')"
                min="0"
                max="100000"
                step="100"
                class="expense-input"
              />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">医保看病</label>
            <div class="slider-wrapper">
              <input
                type="range"
                v-model.number="expenses.medical"
                min="0"
                max="100000"
                step="100"
                class="slider"
              />
              <input
                type="number"
                :value="expenses.medical"
                @input="handleExpenseInputRealTime($event, 'medical')"
                @blur="handleExpenseInput($event, 'medical')"
                min="0"
                max="100000"
                step="100"
                class="expense-input"
              />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">通讯快递</label>
            <div class="slider-wrapper">
              <input
                type="range"
                v-model.number="expenses.transport"
                min="0"
                max="100000"
                step="100"
                class="slider"
              />
              <input
                type="number"
                :value="expenses.transport"
                @input="handleExpenseInputRealTime($event, 'transport')"
                @blur="handleExpenseInput($event, 'transport')"
                min="0"
                max="100000"
                step="100"
                class="expense-input"
              />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">电子游戏</label>
            <div class="slider-wrapper">
              <input
                type="range"
                v-model.number="expenses.electronic"
                min="0"
                max="100000"
                step="100"
                class="slider"
              />
              <input
                type="number"
                :value="expenses.electronic"
                @input="handleExpenseInputRealTime($event, 'electronic')"
                @blur="handleExpenseInput($event, 'electronic')"
                min="0"
                max="100000"
                step="100"
                class="expense-input"
              />
              <span class="expense-unit">元</span>
            </div>
          </div>
          <div class="expense-item">
            <label class="expense-label">会员订阅</label>
            <div class="slider-wrapper">
              <input
                type="range"
                v-model.number="expenses.subscription"
                min="0"
                max="100000"
                step="100"
                class="slider"
              />
              <input
                type="number"
                :value="expenses.subscription"
                @input="handleExpenseInputRealTime($event, 'subscription')"
                @blur="handleExpenseInput($event, 'subscription')"
                min="0"
                max="100000"
                step="100"
                class="expense-input"
              />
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
            <input
              type="range"
              v-model.number="returnRate"
              min="0"
              max="100"
              step="0.1"
              class="slider"
            />
            <input
              type="number"
              :value="returnRate"
              @input="handleRateInputRealTime($event, 'return')"
              @blur="handleRateInput($event, 'return')"
              min="0"
              max="100"
              step="0.1"
              class="expense-input"
            />
            <span class="expense-unit">%</span>
          </div>
          <div class="rate-result">对应数值：{{ formatLargeNumber(returnAmount) }}</div>
        </div>

        <div class="rate-item">
          <label class="rate-label">年平均提取率</label>
          <div class="slider-wrapper">
            <input
              type="range"
              v-model.number="withdrawalRate"
              min="0"
              max="100"
              step="0.1"
              class="slider"
            />
            <input
              type="number"
              :value="withdrawalRate"
              @input="handleRateInputRealTime($event, 'withdrawal')"
              @blur="handleRateInput($event, 'withdrawal')"
              min="0"
              max="100"
              step="0.1"
              class="expense-input"
            />
            <span class="expense-unit">%</span>
          </div>
          <div class="rate-result">对应数值：{{ formatLargeNumber(withdrawalAmount) }}</div>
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
            <input
              type="range"
              v-model.number="annualIncome"
              min="0"
              max="30"
              step="0.1"
              class="slider"
            />
            <input
              type="number"
              :value="annualIncome"
              @input="handleIncomeInputRealTime($event)"
              @blur="handleIncomeInput($event)"
              min="0"
              max="30"
              step="0.1"
              class="expense-input"
            />
            <span class="expense-unit">万</span>
          </div>
        </div>

        <div class="retirement-result">
          <span class="retirement-label">达到退休所需总资金需要：</span>
          <span class="retirement-value">
            {{
              annualExpense <= 0 && annualIncome <= 0
                ? '待输入收支'
                : yearsToRetirement === Infinity
                  ? '无法达到'
                  : `${formatNumber(yearsToRetirement)} 年`
            }}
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
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.5rem 0;
}

.sync-banner {
  flex: 1 1 320px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.65rem 0.9rem;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.sync-banner-text {
  font-size: 0.88rem;
  color: #cbd5e0;
  line-height: 1.4;
}

.sync-btn {
  background: rgba(102, 126, 234, 0.22);
  color: #ffffff;
  border: 1px solid rgba(102, 126, 234, 0.5);
  padding: 0.45rem 0.9rem;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.sync-btn:hover:not(:disabled) {
  background: rgba(102, 126, 234, 0.36);
  transform: translateY(-1px);
}

.sync-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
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

.expense-input[type='number'] {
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
