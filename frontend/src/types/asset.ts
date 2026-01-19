/**
 * 资产分配模块类型定义
 */

/**
 * 子分类接口
 * @property id - 唯一标识符
 * @property name - 子分类名称
 * @property type - 分配类型：百分比或固定金额
 * @property value - 分配值
 * @property billingCycle - 计费周期（可选）
 */
export interface SubCategory {
  id: number
  name: string
  type: 'percentage' | 'amount'
  value: number
  billingCycle?: 'monthly' | 'quarterly' | 'yearly'
}

/**
 * 主分类接口
 * @property id - 唯一标识符
 * @property name - 分类名称
 * @property percentage - 分配百分比
 * @property color - 显示颜色
 * @property children - 子分类数组
 */
export interface Category {
  id: number
  name: string
  percentage: number
  color: string
  children: SubCategory[]
}

/**
 * 分配结果接口（计算属性用）
 */
export interface AllocationResult extends Category {
  amount: number
  childrenAmounts: Array<SubCategory & { amount: number }>
  spent: number
  remaining: number
}
