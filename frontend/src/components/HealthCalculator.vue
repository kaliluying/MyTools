<script setup lang="ts">
  import { ref, computed, onMounted, shallowRef, watch } from 'vue'
  import { useMessage } from 'naive-ui'
  import html2canvas from 'html2canvas'
  import { upsertDailyRecord } from '@/modules/health-calculator/logic'
  import {
    loadHealthStorage,
    saveHealthStorage,
  } from '@/modules/health-calculator/storage'
  import type { HealthFormState, HealthRecord } from '@/modules/health-calculator/types'

  const message = useMessage()

  // 基本信息
  const gender = ref<'male' | 'female'>('male')
  const age = ref<number>(25)
  const height = ref<number>(170)
  const weight = ref<number>(65)
  const activityLevel = ref<string>('moderate')

  // 高级信息（用于体脂率计算）
  const neck = ref<number>(35)
  const waist = ref<number>(80)
  const hip = ref<number>(95)

  // 活动水平选项
  const activityLevels = [
    { value: 'sedentary', label: '久坐不动', multiplier: 1.2 },
    { value: 'light', label: '轻度活动（每周1-3次）', multiplier: 1.375 },
    { value: 'moderate', label: '中度活动（每周3-5次）', multiplier: 1.55 },
    { value: 'active', label: '高度活动（每周6-7次）', multiplier: 1.725 },
    { value: 'very-active', label: '极高活动（体力劳动/运动员）', multiplier: 1.9 },
  ]

  // BMI 计算
  const bmi = computed(() => {
    if (!height.value || !weight.value) return 0
    const heightInMeters = height.value / 100
    return weight.value / (heightInMeters * heightInMeters)
  })

  // BMI 分类
  const bmiCategory = computed(() => {
    const bmiValue = bmi.value
    if (bmiValue < 18.5) return { text: '偏瘦', color: 'info', advice: '建议增加营养摄入，适当运动增肌' }
    if (bmiValue < 24) return { text: '正常', color: 'success', advice: '保持良好的生活习惯' }
    if (bmiValue < 28) return { text: '偏胖', color: 'warning', advice: '建议控制饮食，增加运动' }
    return { text: '肥胖', color: 'error', advice: '建议咨询医生，制定减重计划' }
  })

  // 理想体重范围（BMI 18.5-24）
  const idealWeightRange = computed(() => {
    if (!height.value) return { min: 0, max: 0 }
    const heightInMeters = height.value / 100
    const min = 18.5 * heightInMeters * heightInMeters
    const max = 24 * heightInMeters * heightInMeters
    return { min: Math.round(min * 10) / 10, max: Math.round(max * 10) / 10 }
  })

  // 基础代谢率 (BMR) - Mifflin-St Jeor 公式
  const bmr = computed(() => {
    if (!weight.value || !height.value || !age.value) return 0
    if (gender.value === 'male') {
      return 10 * weight.value + 6.25 * height.value - 5 * age.value + 5
    } else {
      return 10 * weight.value + 6.25 * height.value - 5 * age.value - 161
    }
  })

  // 每日卡路里需求 (TDEE)
  const dailyCalories = computed(() => {
    const level = activityLevels.find((l) => l.value === activityLevel.value)
    return Math.round(bmr.value * (level?.multiplier || 1.2))
  })

  // 减重建议卡路里
  const weightLossCalories = computed(() => {
    return Math.round(dailyCalories.value - 500) // 每天减少500卡路里，约每周减重0.5kg
  })

  // 增重建议卡路里
  const weightGainCalories = computed(() => {
    return Math.round(dailyCalories.value + 500) // 每天增加500卡路里
  })

  // 体脂率估算方法1：BMI 推导公式
  const bodyFatByBMI = computed(() => {
    if (!bmi.value || !age.value) return 0
    const genderValue = gender.value === 'male' ? 1 : 0
    const bf = 1.2 * bmi.value + 0.23 * age.value - 5.4 - 10.8 * genderValue
    return Math.max(0, Math.round(bf * 10) / 10)
  })

  // 体脂率估算方法2：腰围-体重估算公式
  const bodyFatByWaist = computed(() => {
    if (!waist.value || !weight.value) return 0
    
    const a = waist.value * 0.74
    const b = gender.value === 'male' 
      ? weight.value * 0.082 + 44.74
      : weight.value * 0.082 + 34.89
    const fatWeight = a - b
    const bf = (fatWeight / weight.value) * 100
    return Math.max(0, Math.round(bf * 10) / 10)
  })

  // 体脂率估算方法3：美国海军方法
  const bodyFatByNavy = computed(() => {
    if (!height.value || !neck.value || !waist.value) return 0

    let bfp = 0
    if (gender.value === 'male') {
      bfp = 495 / (1.0324 - 0.19077 * Math.log10(waist.value - neck.value) + 0.15456 * Math.log10(height.value)) - 450
    } else {
      if (!hip.value) return 0
      bfp = 495 / (1.29579 - 0.35004 * Math.log10(waist.value + hip.value - neck.value) + 0.22100 * Math.log10(height.value)) - 450
    }
    return Math.max(0, Math.round(bfp * 10) / 10)
  })

  // 平均体脂率（所有可用方法的平均值）
  const bodyFatAverage = computed(() => {
    const values = [bodyFatByBMI.value, bodyFatByWaist.value, bodyFatByNavy.value]
      .filter(v => v > 0)

    if (values.length === 0) return 0
    return Math.round(values.reduce((a, b) => a + b, 0) / values.length * 10) / 10
  })

  // 使用平均值进行分类
  const bodyFatPercentage = bodyFatAverage

  // 体脂率分类
  const bodyFatCategory = computed(() => {
    const bf = bodyFatPercentage.value
    if (gender.value === 'male') {
      if (bf < 6) return { text: '偏低', color: 'warning' }
      if (bf < 14) return { text: '运动员', color: 'success' }
      if (bf < 18) return { text: '健康', color: 'success' }
      if (bf < 25) return { text: '正常', color: 'info' }
      return { text: '偏高', color: 'error' }
    } else {
      if (bf < 14) return { text: '偏低', color: 'warning' }
      if (bf < 21) return { text: '运动员', color: 'success' }
      if (bf < 25) return { text: '健康', color: 'success' }
      if (bf < 32) return { text: '正常', color: 'info' }
      return { text: '偏高', color: 'error' }
    }
  })

  // 每日饮水量建议（ml）
  const dailyWaterIntake = computed(() => {
    if (!weight.value) return 0
    // 基础：体重(kg) × 35ml
    const base = weight.value * 35
    // 根据活动水平调整
    const level = activityLevels.find((l) => l.value === activityLevel.value)
    const multiplier = level ? (level.multiplier - 1) * 0.5 + 1 : 1
    return Math.round(base * multiplier)
  })

  const records = shallowRef<HealthRecord[]>([])

  const getFormState = (): HealthFormState => ({
    gender: gender.value,
    age: age.value,
    height: height.value,
    weight: weight.value,
    activityLevel: activityLevel.value,
    neck: neck.value,
    waist: waist.value,
    hip: hip.value,
  })

  const applyFormState = (state: HealthFormState) => {
    gender.value = state.gender
    age.value = state.age
    height.value = state.height
    weight.value = state.weight
    activityLevel.value = state.activityLevel
    neck.value = state.neck
    waist.value = state.waist
    hip.value = state.hip
  }

  const persistStorage = () => {
    saveHealthStorage({
      formState: getFormState(),
      records: records.value,
    })
  }

  // 加载历史记录
  const loadRecords = () => {
    try {
      const data = loadHealthStorage()
      applyFormState(data.formState)
      records.value = data.records
    } catch (error) {
      console.error('加载历史记录失败:', error)
      records.value = []
    }
  }

  // 保存记录
  const saveRecord = () => {
    if (!weight.value || !height.value) {
      message.warning('请先输入身高和体重')
      return
    }

    const record: HealthRecord = {
      date: new Date().toISOString().split('T')[0],
      weight: weight.value,
      bmi: Number(bmi.value.toFixed(1)),
      bodyFat: bodyFatPercentage.value > 0 ? bodyFatPercentage.value : undefined,
    }

    const nextRecords = upsertDailyRecord(records.value, record)
    const existsToday = records.value.some((item) => item.date === record.date)
    records.value = nextRecords

    if (existsToday) {
      message.success('更新今日记录成功')
    } else {
      message.success('保存记录成功')
    }

    persistStorage()
  }

  // 清空记录
  const clearRecords = () => {
    records.value = []
    persistStorage()
    message.success('已清空所有记录')
  }

  watch(
    [gender, age, height, weight, activityLevel, neck, waist, hip],
    () => {
      persistStorage()
    }
  )

  // 导出为图片
  const exportAsImage = async () => {
    const element = document.querySelector('.health-calculator') as HTMLElement
    if (!element) return

    try {
      message.loading('正在生成图片...', { duration: 0 })

      // 隐藏不需要导出的元素
      const actionsBtn = element.querySelector('.export-actions') as HTMLElement
      const methodsCard = element.querySelector('.methods-card') as HTMLElement

      const originalActionsDisplay = actionsBtn?.style.display || ''
      const originalMethodsDisplay = methodsCard?.style.display || ''

      if (actionsBtn) actionsBtn.style.display = 'none'
      if (methodsCard) methodsCard.style.display = 'none'

      // 临时移除渐变文字效果，改为纯色
      const resultValues = element.querySelectorAll('.result-value, .water-value')
      const originalStyles: { element: HTMLElement; style: string }[] = []

      resultValues.forEach((el) => {
        const htmlEl = el as HTMLElement
        originalStyles.push({ element: htmlEl, style: htmlEl.style.cssText })
        htmlEl.style.background = 'none'
        htmlEl.style.webkitBackgroundClip = 'unset'
        htmlEl.style.webkitTextFillColor = 'unset'
        htmlEl.style.backgroundClip = 'unset'
      })

      // 等待样式更新
      await new Promise(resolve => setTimeout(resolve, 100))

      const canvas = await html2canvas(element, {
        backgroundColor: '#18181c',
        scale: 2,
        logging: false,
        useCORS: true,
      })

      // 恢复所有样式
      originalStyles.forEach(({ element, style }) => {
        element.style.cssText = style
      })

      if (actionsBtn) actionsBtn.style.display = originalActionsDisplay
      if (methodsCard) methodsCard.style.display = originalMethodsDisplay

      const link = document.createElement('a')
      link.download = `健康数据_${new Date().toLocaleDateString()}.png`
      link.href = canvas.toDataURL()
      link.click()

      message.destroyAll()
      message.success('导出成功')
    } catch (error) {
      message.destroyAll()
      message.error('导出失败')
      console.error(error)
    }
  }

  onMounted(() => {
    loadRecords()
  })
</script>

<template>
  <div class="health-calculator">
    <n-space vertical :size="24">
      <!-- 基本信息输入 -->
      <n-card title="📊 基本信息" :bordered="false">
        <n-space vertical :size="20">
          <n-grid :cols="2" :x-gap="16" :y-gap="20" responsive="screen">
            <n-grid-item>
              <div class="form-item">
                <n-text depth="3" class="form-label">性别</n-text>
                <n-radio-group v-model:value="gender">
                  <n-radio-button value="male">男</n-radio-button>
                  <n-radio-button value="female">女</n-radio-button>
                </n-radio-group>
              </div>
            </n-grid-item>
            <n-grid-item>
              <div class="form-item">
                <n-text depth="3" class="form-label">年龄（岁）</n-text>
                <n-input-number
                  v-model:value="age"
                  :min="1"
                  :max="120"
                  style="width: 100%"
                />
              </div>
            </n-grid-item>
            <n-grid-item>
              <div class="form-item">
                <n-text depth="3" class="form-label">身高（cm）</n-text>
                <n-input-number
                  v-model:value="height"
                  :min="50"
                  :max="250"
                  :step="0.1"
                  style="width: 100%"
                />
              </div>
            </n-grid-item>
            <n-grid-item>
              <div class="form-item">
                <n-text depth="3" class="form-label">体重（kg）</n-text>
                <n-input-number
                  v-model:value="weight"
                  :min="20"
                  :max="300"
                  :step="0.1"
                  style="width: 100%"
                />
              </div>
            </n-grid-item>
          </n-grid>

          <div class="form-item">
            <n-text depth="3" class="form-label">活动水平</n-text>
            <n-select
              v-model:value="activityLevel"
              :options="activityLevels"
            />
          </div>
        </n-space>
      </n-card>

      <!-- BMI 结果 -->
      <n-card title="⚖️ BMI 指数" :bordered="false">
        <n-space vertical :size="16">
          <div class="result-display">
            <div class="result-value">{{ bmi.toFixed(1) }}</div>
            <n-tag :type="bmiCategory.color" size="large">{{ bmiCategory.text }}</n-tag>
          </div>

          <n-progress
            type="line"
            :percentage="Number(Math.min((bmi / 40) * 100, 100).toFixed(0))"
            :color="bmiCategory.color === 'success' ? '#18a058' : bmiCategory.color === 'warning' ? '#f0a020' : '#d03050'"
            :height="20"
          />

          <n-alert :type="bmiCategory.color" :bordered="false">
            <template #icon>
              <span style="font-size: 1.2rem">💡</span>
            </template>
            {{ bmiCategory.advice }}
          </n-alert>

          <n-space vertical size="small">
            <n-text depth="3">理想体重范围：{{ idealWeightRange.min }} - {{ idealWeightRange.max }} kg</n-text>
            <n-text depth="3" v-if="weight < idealWeightRange.min">
              需增重：{{ (idealWeightRange.min - weight).toFixed(1) }} kg
            </n-text>
            <n-text depth="3" v-else-if="weight > idealWeightRange.max">
              需减重：{{ (weight - idealWeightRange.max).toFixed(1) }} kg
            </n-text>
          </n-space>
        </n-space>
      </n-card>

      <!-- 卡路里需求 -->
      <n-card title="🔥 每日卡路里需求" :bordered="false">
        <n-space vertical :size="16">
          <div class="calorie-item">
            <n-text depth="3">基础代谢率（BMR）</n-text>
            <n-text strong style="font-size: 1.2rem">{{ Math.round(bmr) }} 卡</n-text>
          </div>
          <n-divider style="margin: 8px 0" />
          <div class="calorie-item">
            <n-text depth="3">每日总消耗（TDEE）</n-text>
            <n-text strong style="font-size: 1.2rem; color: #18a058">{{ dailyCalories }} 卡</n-text>
          </div>
          <n-divider style="margin: 8px 0" />
          <div class="calorie-item">
            <n-text depth="3">减重建议摄入</n-text>
            <n-text strong style="font-size: 1.1rem">{{ weightLossCalories }} 卡/天</n-text>
            <n-text depth="3" style="font-size: 0.85rem">（预计每周减重 0.5kg）</n-text>
          </div>
          <div class="calorie-item">
            <n-text depth="3">增重建议摄入</n-text>
            <n-text strong style="font-size: 1.1rem">{{ weightGainCalories }} 卡/天</n-text>
            <n-text depth="3" style="font-size: 0.85rem">（预计每周增重 0.5kg）</n-text>
          </div>
        </n-space>
      </n-card>

      <!-- 体脂率估算 -->
      <n-card title="📏 体脂率估算" :bordered="false">
        <n-space vertical :size="20">
          <n-alert type="info" :bordered="false">
            <template #icon>
              <span style="font-size: 1.2rem">ℹ️</span>
            </template>
            提供三种计算方法，填写数据越完整，结果越准确
          </n-alert>

          <!-- 方法1：BMI推导（自动计算） -->
          <div class="method-section">
            <n-text strong style="color: #18a058">✓ 方法1：BMI推导公式</n-text>
            <n-text depth="3" style="font-size: 0.9rem; margin-top: 4px">
              （已自动计算，基于身高、体重、年龄）
            </n-text>
            <div v-if="bodyFatByBMI > 0" class="method-result">
              <n-text strong style="font-size: 1.2rem; color: #667eea">{{ bodyFatByBMI }}%</n-text>
            </div>
          </div>

          <n-divider style="margin: 12px 0" />

          <!-- 方法2：腰围-体重估算 -->
          <div class="method-section">
            <n-text strong>方法2：腰围-体重估算</n-text>
            <div class="form-item" style="margin-top: 12px">
              <n-text depth="3" class="form-label">腰围（cm）</n-text>
              <n-input-number
                v-model:value="waist"
                :min="40"
                :max="200"
                :step="0.1"
                placeholder="请输入腰围"
                style="width: 100%"
              />
              <n-text depth="3" style="font-size: 0.85rem">
                男性：肚脐水平 | 女性：腰部最细处
              </n-text>
            </div>
            <div v-if="bodyFatByWaist > 0" class="method-result">
              <n-text strong style="font-size: 1.2rem; color: #667eea">{{ bodyFatByWaist }}%</n-text>
            </div>
          </div>

          <n-divider style="margin: 12px 0" />

          <!-- 方法3：美国海军法 -->
          <div class="method-section">
            <n-text strong>方法3：身体围度测量法（美国海军法）</n-text>
            <n-grid :cols="2" :x-gap="16" :y-gap="20" responsive="screen" style="margin-top: 12px">
              <n-grid-item>
                <div class="form-item">
                  <n-text depth="3" class="form-label">颈围（cm）</n-text>
                  <n-input-number
                    v-model:value="neck"
                    :min="20"
                    :max="100"
                    :step="0.1"
                    placeholder="喉结下方"
                    style="width: 100%"
                  />
                </div>
              </n-grid-item>
              <n-grid-item>
                <div class="form-item">
                  <n-text depth="3" class="form-label">腰围（cm）</n-text>
                  <n-input-number
                    v-model:value="waist"
                    :min="40"
                    :max="200"
                    :step="0.1"
                    placeholder="男：肚脐 | 女：最细处"
                    style="width: 100%"
                  />
                  <n-text depth="3" style="font-size: 0.8rem; opacity: 0.7">
                    与方法2数据同步
                  </n-text>
                </div>
              </n-grid-item>
              <n-grid-item v-if="gender === 'female'">
                <div class="form-item">
                  <n-text depth="3" class="form-label">臀围（cm）</n-text>
                  <n-input-number
                    v-model:value="hip"
                    :min="50"
                    :max="200"
                    :step="0.1"
                    placeholder="臀部最宽处"
                    style="width: 100%"
                  />
                </div>
              </n-grid-item>
            </n-grid>
            <div v-if="bodyFatByNavy > 0" class="method-result">
              <n-text strong style="font-size: 1.2rem; color: #667eea">{{ bodyFatByNavy }}%</n-text>
            </div>
          </div>

          <!-- 综合结果 -->
          <div v-if="bodyFatAverage > 0" class="result-display" style="margin-top: 16px">
            <n-text depth="3" style="font-size: 0.95rem">综合评估</n-text>
            <div class="result-value">{{ bodyFatAverage }}%</div>
            <n-tag :type="bodyFatCategory.color" size="large">{{ bodyFatCategory.text }}</n-tag>
            <n-text depth="3" style="font-size: 0.85rem; margin-top: 8px">
              基于 {{ [bodyFatByBMI, bodyFatByWaist, bodyFatByNavy].filter(v => v > 0).length }} 种方法的平均值
            </n-text>
          </div>
        </n-space>
      </n-card>

      <!-- 饮水建议 -->
      <n-card title="💧 每日饮水建议" :bordered="false">
        <div class="water-display">
          <div class="water-value">{{ dailyWaterIntake }} ml</div>
          <n-text depth="3">约 {{ Math.round(dailyWaterIntake / 250) }} 杯水（250ml/杯）</n-text>
        </div>
      </n-card>

      <!-- 操作按钮 -->
      <n-space :size="12" style="width: 100%" class="export-actions">
        <n-button type="primary" block @click="saveRecord">
          💾 保存今日记录
        </n-button>
        <n-button block @click="exportAsImage">
          📸 导出为图片
        </n-button>
      </n-space>

      <!-- 历史记录 -->
      <n-card v-if="records.length > 0" title="📈 历史记录" :bordered="false">
        <template #header-extra>
          <n-button text type="error" size="small" @click="clearRecords">
            清空记录
          </n-button>
        </template>

        <n-space vertical :size="12">
          <div v-for="(record, index) in records" :key="index" class="record-item">
            <div class="record-date">{{ record.date }}</div>
            <div class="record-data">
              <n-tag size="small">体重: {{ record.weight }} kg</n-tag>
              <n-tag size="small">BMI: {{ record.bmi }}</n-tag>
              <n-tag v-if="record.bodyFat" size="small">体脂: {{ record.bodyFat }}%</n-tag>
            </div>
          </div>
        </n-space>
      </n-card>

      <!-- 计算方法说明 -->
      <n-card title="📚 计算方法与原理" :bordered="false" class="methods-card">
        <n-collapse>
          <n-collapse-item title="BMI（身体质量指数）" name="1">
            <n-space vertical :size="12">
              <div>
                <n-text strong>计算公式：</n-text>
                <div class="formula">BMI = 体重(kg) ÷ 身高²(m)</div>
              </div>
              <div>
                <n-text strong>分类标准（中国标准）：</n-text>
                <ul class="info-list">
                  <li>偏瘦：BMI &lt; 18.5</li>
                  <li>正常：18.5 ≤ BMI &lt; 24</li>
                  <li>偏胖：24 ≤ BMI &lt; 28</li>
                  <li>肥胖：BMI ≥ 28</li>
                </ul>
              </div>
              <n-alert type="info" :bordered="false">
                BMI 是世界卫生组织推荐的评估体重是否正常的标准，但不适用于运动员、孕妇、老年人和儿童。
              </n-alert>
            </n-space>
          </n-collapse-item>

          <n-collapse-item title="基础代谢率（BMR）" name="2">
            <n-space vertical :size="12">
              <div>
                <n-text strong>计算公式（Mifflin-St Jeor 公式）：</n-text>
                <div class="formula">
                  男性：BMR = 10 × 体重(kg) + 6.25 × 身高(cm) - 5 × 年龄 + 5<br />
                  女性：BMR = 10 × 体重(kg) + 6.25 × 身高(cm) - 5 × 年龄 - 161
                </div>
              </div>
              <n-alert type="info" :bordered="false">
                BMR 是维持生命所需的最低能量，即使整天躺着不动也会消耗的卡路里。
              </n-alert>
            </n-space>
          </n-collapse-item>

          <n-collapse-item title="每日总消耗（TDEE）" name="3">
            <n-space vertical :size="12">
              <div>
                <n-text strong>计算公式：</n-text>
                <div class="formula">TDEE = BMR × 活动系数</div>
              </div>
              <div>
                <n-text strong>活动系数：</n-text>
                <ul class="info-list">
                  <li>久坐不动：1.2</li>
                  <li>轻度活动（每周1-3次）：1.375</li>
                  <li>中度活动（每周3-5次）：1.55</li>
                  <li>高度活动（每周6-7次）：1.725</li>
                  <li>极高活动（体力劳动/运动员）：1.9</li>
                </ul>
              </div>
              <n-alert type="warning" :bordered="false">
                减重：摄入 TDEE - 500 卡路里，约每周减重 0.5kg<br />
                增重：摄入 TDEE + 500 卡路里，约每周增重 0.5kg
              </n-alert>
            </n-space>
          </n-collapse-item>

          <n-collapse-item title="体脂率估算" name="4">
            <n-space vertical :size="16">
              <n-alert type="info" :bordered="false">
                本工具提供三种体脂率计算方法，可相互验证。综合评估取所有可用方法的平均值。
              </n-alert>

              <!-- 方法1：BMI推导公式 -->
              <div>
                <n-text strong class="method-title method-title-accent">方法1：BMI 推导公式</n-text>
                <n-divider class="compact-divider" />
                <div class="mt-12">
                  <n-text strong>计算公式：</n-text>
                  <div class="formula">
                    体脂率(%) = 1.2 × BMI + 0.23 × 年龄 - 5.4 - 10.8 × 性别
                  </div>
                  <n-text depth="3" class="text-sm-muted">（性别：男=1，女=0）</n-text>
                </div>
                <div class="mt-12">
                  <n-text strong>计算示例：</n-text>
                  <div class="formula formula-strong">
                    男性，30岁，体重70kg，身高1.75m<br />
                    → BMI = 70 ÷ 1.75² ≈ 22.86<br />
                    → 体脂率 = 1.2×22.86 + 0.23×30 - 5.4 - 10.8×1 ≈ 18.1%
                  </div>
                </div>
                <div class="mt-12">
                  <n-text strong>优点：</n-text>
                  <ul class="info-list">
                    <li>✅ 最简单，无需额外测量</li>
                    <li>✅ 仅需身高、体重、年龄</li>
                    <li>✅ 适合快速估算</li>
                  </ul>
                </div>
                <div class="mt-8">
                  <n-text strong>局限性：</n-text>
                  <ul class="info-list">
                    <li>⚠️ 不区分肌肉和脂肪</li>
                    <li>⚠️ 运动员可能高估</li>
                    <li>⚠️ 准确度相对较低</li>
                  </ul>
                </div>
              </div>

              <!-- 方法2：腰围-体重估算 -->
              <div>
                <n-text strong class="method-title method-title-accent">方法2：腰围-体重估算公式</n-text>
                <n-divider class="compact-divider" />
                <div class="mt-12">
                  <n-text strong>男性公式：</n-text>
                  <div class="formula">
                    a = 腰围(cm) × 0.74<br />
                    b = 体重(kg) × 0.082 + 44.74<br />
                    脂肪重量 = a - b<br />
                    体脂率(%) = (脂肪重量 ÷ 体重) × 100
                  </div>
                </div>
                <div class="mt-12">
                  <n-text strong>女性公式：</n-text>
                  <div class="formula">
                    a = 腰围(cm) × 0.74<br />
                    b = 体重(kg) × 0.082 + 34.89<br />
                    脂肪重量 = a - b<br />
                    体脂率(%) = (脂肪重量 ÷ 体重) × 100
                  </div>
                </div>
                <div class="mt-12">
                  <n-text strong>测量要点：</n-text>
                  <ul class="info-list">
                    <li><strong>男性：</strong>腰围测量位置为肚脐水平</li>
                    <li><strong>女性：</strong>腰围测量位置为腰部最细处</li>
                    <li>自然站立，呼气后测量</li>
                    <li>软尺水平环绕，不要过紧</li>
                  </ul>
                </div>
                <div class="mt-8">
                  <n-text strong>优点：</n-text>
                  <ul class="info-list">
                    <li>✅ 考虑腹部脂肪分布</li>
                    <li>✅ 只需一个额外测量</li>
                    <li>✅ 对亚洲人较适用</li>
                  </ul>
                </div>
              </div>

              <!-- 方法3：美国海军法 -->
              <div>
                <n-text strong class="method-title method-title-accent">方法3：身体围度测量法（美国海军法）</n-text>
                <n-divider class="compact-divider" />
                <div class="mt-12">
                  <n-text strong>男性公式：</n-text>
                  <div class="formula">
                    体脂率 = 495 ÷ (1.0324 - 0.19077 × log10(腰围 - 颈围) + 0.15456 × log10(身高)) - 450
                  </div>
                </div>
                <div class="mt-12">
                  <n-text strong>女性公式：</n-text>
                  <div class="formula">
                    体脂率 = 495 ÷ (1.29579 - 0.35004 × log10(腰围 + 臀围 - 颈围) + 0.22100 × log10(身高)) - 450
                  </div>
                  <n-text depth="3" class="text-sm-muted">（所有单位为厘米，log10为常用对数）</n-text>
                </div>
                <div class="mt-12">
                  <n-text strong>测量部位：</n-text>
                  <ul class="info-list">
                    <li><strong>颈围：</strong>喉结下方最细处，水平环绕</li>
                    <li><strong>腰围：</strong>男性-肚脐水平 | 女性-腰部最细处</li>
                    <li><strong>臀围（仅女性）：</strong>臀部最宽处，水平环绕</li>
                  </ul>
                </div>
                <div class="mt-12">
                  <n-text strong>背景介绍：</n-text>
                  <ul class="info-list">
                    <li>由美国海军于1984年开发</li>
                    <li>用于军队人员体能评估</li>
                    <li>基于大量人体测量数据统计分析</li>
                    <li>准确率约 ±3-4%</li>
                  </ul>
                </div>
                <div class="mt-8">
                  <n-text strong>优点：</n-text>
                  <ul class="info-list">
                    <li>✅ 考虑多个身体部位</li>
                    <li>✅ 较为全面准确</li>
                    <li>✅ 国际通用标准</li>
                  </ul>
                </div>
                <div class="mt-8">
                  <n-text strong>局限性：</n-text>
                  <ul class="info-list">
                    <li>⚠️ 需要准确测量多个部位</li>
                    <li>⚠️ 测量误差影响结果</li>
                    <li>⚠️ 对亚洲人可能低估1-3%</li>
                    <li>⚠️ 运动员/老年人误差较大</li>
                  </ul>
                </div>
              </div>

              <!-- 分类标准 -->
              <div>
                <n-text strong class="method-title">体脂率分类标准（适用于亚洲人）</n-text>
                <n-divider class="compact-divider" />
                <n-grid :cols="2" :x-gap="16" class="mt-8">
                  <n-grid-item>
                    <n-text strong>男性：</n-text>
                    <ul class="info-list">
                      <li>偏低：&lt; 6%</li>
                      <li>运动员：6-14%</li>
                      <li>健康：14-18%</li>
                      <li>正常：18-25%</li>
                      <li>偏高：&gt; 25%</li>
                    </ul>
                  </n-grid-item>
                  <n-grid-item>
                    <n-text strong>女性：</n-text>
                    <ul class="info-list">
                      <li>偏低：&lt; 14%</li>
                      <li>运动员：14-21%</li>
                      <li>健康：21-25%</li>
                      <li>正常：25-32%</li>
                      <li>偏高：&gt; 32%</li>
                    </ul>
                  </n-grid-item>
                </n-grid>
              </div>

              <!-- 使用建议 -->
              <div>
                <n-text strong class="method-title">使用建议</n-text>
                <n-divider class="compact-divider" />
                <ul class="info-list">
                  <li><strong>新手：</strong>使用方法1快速评估</li>
                  <li><strong>减重人群：</strong>使用方法2，重点关注腰围变化</li>
                  <li><strong>健身人群：</strong>使用方法3，更全面准确</li>
                  <li><strong>综合评估：</strong>填写所有数据，查看三种方法的平均值</li>
                  <li><strong>追踪进度：</strong>固定时间、固定方法定期测量</li>
                </ul>
              </div>

              <!-- 注意事项 -->
              <n-alert type="warning" :bordered="false">
                <n-space vertical :size="8">
                  <n-text strong>测量注意事项：</n-text>
                  <ul class="info-list info-list-tight">
                    <li>建议早晨空腹测量</li>
                    <li>每个部位测量3次取平均值</li>
                    <li>软尺保持水平，接触但不压迫皮肤</li>
                    <li>由同一人测量以保持一致性</li>
                  </ul>
                  <n-text strong class="section-title mt-12">亚洲人群注意：</n-text>
                  <ul class="info-list info-list-tight">
                    <li>相同BMI下，体脂率通常比白种人高2-3%</li>
                    <li>更易腹部堆积脂肪（内脏脂肪）</li>
                    <li>建议结合腰围标准：男≥85cm、女≥80cm为腹型肥胖</li>
                  </ul>
                  <n-text strong class="section-title mt-12">专业测量：</n-text>
                  <ul class="info-list info-list-tight">
                    <li>如需精确数据，建议使用体脂秤（BIA）或 DEXA 扫描</li>
                    <li>本工具结果仅供参考，误差范围 ±2-4%</li>
                  </ul>
                </n-space>
              </n-alert>
            </n-space>
          </n-collapse-item>

          <n-collapse-item title="每日饮水量" name="5">
            <n-space vertical :size="12">
              <div>
                <n-text strong>计算公式：</n-text>
                <div class="formula">
                  基础饮水量 = 体重(kg) × 35ml<br />
                  实际需求 = 基础饮水量 × 活动调整系数
                </div>
              </div>
              <n-alert type="info" :bordered="false">
                <ul class="info-list">
                  <li>运动或高温环境下需增加饮水量</li>
                  <li>建议少量多次饮水，每次 200-300ml</li>
                  <li>不要等到口渴才喝水</li>
                  <li>尿液颜色浅黄色为正常</li>
                </ul>
              </n-alert>
            </n-space>
          </n-collapse-item>

          <n-collapse-item title="免责声明" name="6">
            <n-alert type="warning" :bordered="false">
              <n-space vertical :size="8">
                <n-text>本工具提供的所有计算结果仅供参考，不能替代专业医疗建议。</n-text>
                <n-text>如有健康问题或需要制定健身减重计划，请咨询专业医生或营养师。</n-text>
                <n-text>计算公式基于统计数据，个体差异可能导致结果偏差。</n-text>
              </n-space>
            </n-alert>
          </n-collapse-item>
        </n-collapse>
      </n-card>
    </n-space>
  </div>
</template>

<style scoped>
  .health-calculator {
    max-width: 800px;
    margin: 0 auto;
  }

  .form-item {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .form-label {
    font-size: 0.95rem;
    font-weight: 500;
  }

  .result-display {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 20px;
    background: rgba(255, 255, 255, 0.03);
    border-radius: 12px;
    margin-top: 8px;
  }

  .result-value {
    font-size: 3rem;
    font-weight: 700;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    color: #667eea;
  }

  .calorie-item {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .water-display {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 20px;
  }

  .water-value {
    font-size: 2.5rem;
    font-weight: 700;
    background: linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    color: #0ea5e9;
  }

  .record-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px;
    background: rgba(255, 255, 255, 0.03);
    border-radius: 8px;
    transition: all 0.3s ease;
  }

  .record-item:hover {
    background: rgba(255, 255, 255, 0.05);
  }

  .record-date {
    font-weight: 500;
  }

  .record-data {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .formula {
    background: rgba(99, 102, 241, 0.1);
    border-left: 3px solid rgba(99, 102, 241, 0.5);
    padding: 12px 16px;
    margin: 8px 0;
    border-radius: 6px;
    font-family: 'Consolas', 'Monaco', monospace;
    line-height: 1.8;
  }

  .info-list {
    margin: 8px 0;
    padding-left: 20px;
    line-height: 1.8;
  }

  .info-list li {
    margin: 4px 0;
  }

  .method-section {
    padding: 16px;
    background: rgba(255, 255, 255, 0.02);
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.05);
  }

  .method-result {
    margin-top: 12px;
    padding: 12px;
    background: rgba(102, 126, 234, 0.1);
    border-radius: 8px;
    text-align: center;
  }

  .method-title {
    font-size: 1.05rem;
  }

  .method-title-accent {
    color: #18a058;
  }

  .compact-divider {
    margin: 8px 0;
  }

  .mt-12 {
    margin-top: 12px;
  }

  .mt-8 {
    margin-top: 8px;
  }

  .text-sm-muted {
    font-size: 0.9rem;
  }

  .formula-strong {
    background: rgba(102, 126, 234, 0.1);
  }

  .info-list-tight {
    margin: 8px 0 0;
  }

  .section-title {
    display: block;
  }

  @media (max-width: 640px) {
    .result-value {
      font-size: 2.5rem;
    }

    .water-value {
      font-size: 2rem;
    }

    .record-item {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }

    .formula {
      font-size: 0.9rem;
      padding: 10px 12px;
    }
  }
</style>
