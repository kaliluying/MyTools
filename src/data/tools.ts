/**
 * 工具定义数据文件
 * 管理所有工具的基本信息和组件加载方式
 */

import type { Component } from 'vue'
import type { ModuleId } from '@/modules/registry'

/**
 * 工具定义接口
 * 描述每个工具的基本信息
 */
export interface ToolDefinition {
  id: string                                      // 工具唯一标识符（用于URL路由）
  name: string                                    // 工具显示名称
  description: string                             // 工具简短描述
  icon: string                                    // 工具图标（emoji）
  loader: () => Promise<{ default: Component }>  // 组件异步加载函数（实现代码分割）
  moduleId?: ModuleId                             // 可选：模块化存储注册ID
}

/**
 * 工具列表
 * 所有可用工具的配置数组
 * 
 * 说明：
 * - loader使用动态import实现按需加载，减少首屏加载时间
 * - 只有用户打开某个工具时，才会加载对应的组件代码
 */
export const tools: ToolDefinition[] = [
  {
    id: 'ffmpeg',
    name: '视频音频合并',
    description: '使用 FFmpeg 将视频和音频文件合并',
    icon: '🎬',
    loader: () => import('@/components/FFmpegTool.vue'),
  },
  {
    id: 'pingpong',
    name: '乒乓球计分',
    description: '用于乒乓球比赛的计分工具',
    icon: '🏓',
    loader: () => import('@/components/PingPongScoringTool.vue'),
  },
  {
    id: 'software-links',
    name: '软件下载链接',
    description: '常用软件的官方下载链接集合',
    icon: '📦',
    loader: () => import('@/components/SoftwareDownloadLinks.vue'),
  },
  {
    id: 'hash-calculator',
    name: 'Hash 计算器',
    description: '计算文本和文件的哈希值（SHA-1、SHA-256、SHA-384、SHA-512）',
    icon: '🔐',
    loader: () => import('@/components/HashCalculator.vue'),
  },
  {
    id: 'diff-compare',
    name: '差异对比',
    description: '支持文本差异对比和文件差异对比',
    icon: '🧩',
    loader: () => import('@/components/DiffCompareTool.vue'),
  },
  {
    id: 'qrcode',
    name: '二维码工具',
    description: '生成和解析二维码，支持文本、链接、手机号等多种内容',
    icon: '📱',
    loader: () => import('@/components/QRCodeTool.vue'),
  },
  {
    id: 'retirement-calculator',
    name: '退休计算器',
    description: 'FIRE 退休计算器，计算退休所需资金和达到目标所需时间',
    icon: '💰',
    moduleId: 'retirement-calculator',
    loader: () => import('@/components/RetirementCalculator.vue'),
  },
  {
    id: 'asset-allocation',
    name: '资产分配',
    description: '根据财富管理规则计算资产分配方案',
    icon: '📊',
    moduleId: 'asset-allocation',
    loader: () => import('@/components/AssetAllocation.vue'),
  },
  {
    id: 'health-calculator',
    name: '健康计算器',
    description: 'BMI、体脂率、卡路里需求等健康指标计算',
    icon: '💪',
    moduleId: 'health-calculator',
    loader: () => import('@/components/HealthCalculator.vue'),
  },
]

/**
 * 根据ID查找工具
 * @param id - 工具ID
 * @returns 找到的工具对象，找不到返回undefined
 */
export const getToolById = (id: string): ToolDefinition | undefined =>
  tools.find((tool) => tool.id === id)
