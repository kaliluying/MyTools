<script setup lang="ts">
/**
 * 财务规划融合工具组件
 * 整合「资金与预算分配」与「FIRE 退休推演」双 Tab 视图并统一管理状态持久化
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AssetAllocation from '@/components/AssetAllocation.vue'
import RetirementCalculator from '@/components/RetirementCalculator.vue'
import { formatAssetAmount } from '@/modules/finance-planner/allocationLogic'
import {
  calculateAnnualBalance,
  calculateAnnualExpense,
  calculateFireAmount,
  calculateYearsToRetirement,
  formatRetirementAmount,
  formatRetirementNumber,
} from '@/modules/finance-planner/retirementLogic'
import {
  loadFinancePlannerStorage,
  saveFinancePlannerStorage,
} from '@/modules/finance-planner/storage'
import type {
  AssetAllocationStorageData,
  FinancePlannerStorageData,
  RetirementStorageData,
} from '@/modules/finance-planner/types'

type PlannerTab = 'allocation' | 'retirement'

const route = useRoute()
const router = useRouter()

const parseTabQuery = (value: unknown): PlannerTab => {
  return value === 'retirement' ? 'retirement' : 'allocation'
}

const activeTab = ref<PlannerTab>(parseTabQuery(route.query.tab))
const plannerState = ref<FinancePlannerStorageData>(loadFinancePlannerStorage())

watch(
  () => route.query.tab,
  (nextTab) => {
    activeTab.value = parseTabQuery(nextTab)
  },
)

const switchTab = (tab: PlannerTab) => {
  if (activeTab.value === tab) {
    return
  }
  activeTab.value = tab
  void router.replace({
    query: {
      ...route.query,
      tab,
    },
  })
}

const handleAllocationChange = (data: AssetAllocationStorageData) => {
  plannerState.value = {
    allocation: data,
    retirement: plannerState.value.retirement,
  }
  saveFinancePlannerStorage(plannerState.value)
}

const handleRetirementChange = (data: RetirementStorageData) => {
  plannerState.value = {
    allocation: plannerState.value.allocation,
    retirement: data,
  }
  saveFinancePlannerStorage(plannerState.value)
}

const annualExpense = computed(() => calculateAnnualExpense(plannerState.value.retirement.expenses))
const fireAmount = computed(() => calculateFireAmount(annualExpense.value))
const annualBalance = computed(() =>
  calculateAnnualBalance(plannerState.value.retirement.annualIncome, annualExpense.value),
)
const yearsToRetirement = computed(() =>
  calculateYearsToRetirement(fireAmount.value, annualBalance.value),
)
const hasRetirementInput = computed(
  () => annualExpense.value > 0 || plannerState.value.retirement.annualIncome > 0,
)
</script>

<template>
  <div class="finance-planner">
    <div class="planner-summary" aria-label="财务规划概览">
      <div class="summary-chip">
        <span class="chip-label">月总资金</span>
        <span class="chip-value">{{ formatAssetAmount(plannerState.allocation.totalAmount) }}</span>
      </div>
      <div class="summary-chip">
        <span class="chip-label">年化生活开支</span>
        <span class="chip-value">{{ formatRetirementAmount(annualExpense) }}</span>
      </div>
      <div class="summary-chip">
        <span class="chip-label">FIRE 目标</span>
        <span class="chip-value">{{ formatRetirementAmount(fireAmount) }}</span>
      </div>
      <div class="summary-chip">
        <span class="chip-label">预计达成</span>
        <span class="chip-value">
          {{
            !hasRetirementInput
              ? '待输入收支'
              : yearsToRetirement === Infinity
                ? '无法达到'
                : `${formatRetirementNumber(yearsToRetirement)} 年`
          }}
        </span>
      </div>
    </div>

    <div class="planner-tabs" role="tablist" aria-label="财务规划功能切换">
      <button
        id="tab-allocation"
        type="button"
        role="tab"
        class="planner-tab-btn"
        :class="{ active: activeTab === 'allocation' }"
        :aria-selected="activeTab === 'allocation'"
        aria-controls="panel-allocation"
        @click="switchTab('allocation')"
      >
        📊 资金与预算分配
      </button>
      <button
        id="tab-retirement"
        type="button"
        role="tab"
        class="planner-tab-btn"
        :class="{ active: activeTab === 'retirement' }"
        :aria-selected="activeTab === 'retirement'"
        aria-controls="panel-retirement"
        @click="switchTab('retirement')"
      >
        💰 FIRE 退休推演
      </button>
    </div>

    <div
      id="panel-allocation"
      v-show="activeTab === 'allocation'"
      role="tabpanel"
      aria-labelledby="tab-allocation"
    >
      <AssetAllocation :initial-data="plannerState.allocation" @change="handleAllocationChange" />
    </div>

    <div
      id="panel-retirement"
      v-show="activeTab === 'retirement'"
      role="tabpanel"
      aria-labelledby="tab-retirement"
    >
      <RetirementCalculator
        :initial-data="plannerState.retirement"
        :allocation-data="plannerState.allocation"
        @change="handleRetirementChange"
      />
    </div>
  </div>
</template>

<style scoped>
.finance-planner {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.planner-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}

.summary-chip {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.8rem 1rem;
  border-radius: var(--ui-radius-sm);
  backdrop-filter: blur(16px) saturate(160%);
  -webkit-backdrop-filter: blur(16px) saturate(160%);
  background: var(--ui-glass-header-bg);
  border: 1px solid var(--ui-glass-border);
}

.chip-label {
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.65);
}

.chip-value {
  font-size: 1.05rem;
  font-weight: 700;
  color: #ffffff;
}

.planner-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  padding: 0.45rem;
  border-radius: var(--ui-radius-md);
  backdrop-filter: blur(16px) saturate(160%);
  -webkit-backdrop-filter: blur(16px) saturate(160%);
  background: var(--ui-glass-bg);
  border: 1px solid var(--ui-glass-border);
}

.planner-tab-btn {
  flex: 1 1 200px;
  padding: 0.7rem 1rem;
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  background: transparent;
  color: rgba(255, 255, 255, 0.75);
  font-size: 0.96rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.planner-tab-btn:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.08);
}

.planner-tab-btn.active {
  color: #ffffff;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.55), rgba(118, 75, 162, 0.55));
  border-color: rgba(143, 183, 255, 0.45);
  box-shadow: var(--ui-shadow-md);
}

@media (max-width: 768px) {
  .planner-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 480px) {
  .summary-chip {
    padding: 0.6rem 0.75rem;
  }

  .chip-value {
    font-size: 0.96rem;
  }
}
</style>
