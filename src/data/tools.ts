/**
 * 工具定义数据文件
 * 管理所有工具的基本信息和组件加载方式
 */

import type { Component } from 'vue'
import type { ModuleId } from '@/modules/registry'

export type ToolCategory = 'utility' | 'finance' | 'health' | 'media'
export type ToolCategoryFilter = 'all' | 'pinned' | ToolCategory

export interface ToolCategoryDefinition {
  id: ToolCategoryFilter
  name: string
}

export const toolCategories: ToolCategoryDefinition[] = [
  { id: 'all', name: '全部' },
  { id: 'pinned', name: '已收藏' },
  { id: 'utility', name: '效率工具' },
  { id: 'finance', name: '财务规划' },
  { id: 'health', name: '健康管理' },
  { id: 'media', name: '影音图像' },
]

/**
 * 工具定义接口
 * 描述每个工具的基本信息
 */
export interface ToolDefinition {
  id: string // 工具唯一标识符（用于URL路由）
  name: string // 工具显示名称
  description: string // 工具简短描述
  icon: string // 工具图标（emoji）
  category: ToolCategory // 工具分类
  keywords: string[] // 检索关键词
  loader: () => Promise<{ default: Component }> // 组件异步加载函数（实现代码分割）
  moduleId?: ModuleId // 可选：模块化存储注册ID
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
    name: '音视频处理',
    description: '使用 FFmpeg 进行音视频合并、从视频提取音频与自动压缩视频',
    icon: '🎬',
    category: 'media',
    keywords: [
      'ffmpeg',
      '视频',
      '音频',
      '合并',
      '提取音频',
      '视频压缩',
      '压缩',
      'wasm',
      'mp4',
      'mp3',
      '转码',
    ],
    loader: () => import('@/components/FFmpegTool.vue'),
  },
  {
    id: 'image-processor',
    name: '图片处理',
    description: '本地压缩图片到指定大小、调整尺寸与转换格式（WebP / JPEG / PNG）',
    icon: '🖼️',
    category: 'media',
    keywords: [
      '图片',
      '压缩',
      '指定大小',
      '体积',
      '缩放',
      '尺寸',
      'webp',
      'jpeg',
      'png',
      '格式转换',
    ],
    loader: () => import('@/components/ImageTool.vue'),
  },
  {
    id: 'pingpong',
    name: '乒乓球计分',
    description: '用于乒乓球比赛的计分工具',
    icon: '🏓',
    category: 'utility',
    keywords: ['乒乓球', '计分', '比分', '比赛', '体育'],
    loader: () => import('@/components/PingPongScoringTool.vue'),
  },
  {
    id: 'software-links',
    name: '软件下载链接',
    description: '常用软件的官方下载链接集合',
    icon: '📦',
    category: 'utility',
    keywords: ['软件', '下载', '官网', '安装包', '导航'],
    loader: () => import('@/components/SoftwareDownloadLinks.vue'),
  },
  {
    id: 'hash-calculator',
    name: 'Hash 计算器',
    description: '计算文本和文件的哈希值（SHA-1、SHA-256、SHA-384、SHA-512）',
    icon: '🔐',
    category: 'utility',
    keywords: ['hash', '哈希', 'sha1', 'sha256', 'sha384', 'sha512', '校验'],
    loader: () => import('@/components/HashCalculator.vue'),
  },
  {
    id: 'diff-compare',
    name: '差异对比',
    description: '支持文本差异对比和文件差异对比',
    icon: '🧩',
    category: 'utility',
    keywords: ['diff', '对比', '文本', '文件', '差异', '比较'],
    loader: () => import('@/components/DiffCompareTool.vue'),
  },
  {
    id: 'qrcode',
    name: '二维码工具',
    description: '生成和解析二维码，支持文本、链接、手机号等多种内容',
    icon: '📱',
    category: 'utility',
    keywords: ['qrcode', '二维码', '扫码', '生成', '解析'],
    loader: () => import('@/components/QRCodeTool.vue'),
  },
  {
    id: 'finance-planner',
    name: '财务规划',
    description: '整合资金预算分配与 FIRE 退休推演，支持月度收支与退休目标一键联动',
    icon: '💰',
    category: 'finance',
    keywords: [
      '财务',
      '理财',
      '资产',
      '分配',
      '预算',
      '月付',
      '年付',
      'fire',
      '退休',
      '复利',
      '提取率',
      '储蓄',
    ],
    moduleId: 'finance-planner',
    loader: () => import('@/components/FinancePlannerTool.vue'),
  },
  {
    id: 'health-calculator',
    name: '健康计算器',
    description: 'BMI、体脂率、卡路里需求等健康指标计算',
    icon: '💪',
    category: 'health',
    keywords: ['bmi', '体脂率', '卡路里', 'bmr', 'tdee', '饮水', '健康'],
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
