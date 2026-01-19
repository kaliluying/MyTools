/**
 * 软件API模块
 * 负责与后端API通信，获取软件列表、分类等数据
 */

import type { SoftwareItem, SoftwareCategory } from '@/types/software'
import { resolveIcon } from '@/utils/iconResolver'

// ===== 配置 =====

/**
 * API基础URL
 * 优先使用环境变量VITE_API_BASE_URL
 * 如果未配置则使用本地开发地址
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'

/**
 * 默认请求头
 * Content-Type表示发送JSON格式数据
 */
const defaultHeaders = {
  'Content-Type': 'application/json',
}

// ===== 工具函数 =====

/**
 * 通用HTTP请求函数（封装fetch API）
 * @template T - 响应数据的类型
 * @param endpoint - API端点路径（如 '/software/'）
 * @param options - fetch配置选项
 * @returns 解析后的JSON数据
 * @throws 当HTTP状态码非2xx或网络错误时抛出异常
 */
async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`

  try {
    // 发起HTTP请求
    const response = await fetch(url, {
      ...options,  // 展开用户传入的配置
      headers: {
        ...defaultHeaders,      // 合并默认请求头
        ...options.headers,     // 用户自定义请求头可覆盖默认值
      },
    })

    // 检查HTTP状态码
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    // 解析JSON响应
    return await response.json()
  } catch (error) {
    console.error('API request failed:', error)
    throw error  // 向上抛出错误，由调用者处理
  }
}

// ===== 类型定义 =====

/**
 * Django REST Framework标准分页响应格式
 */
interface ApiResponse<T> {
  count: number          // 总记录数
  next: string | null    // 下一页URL
  previous: string | null // 上一页URL
  results: T[]           // 当前页数据数组
}

/**
 * 后端返回的软件对象格式
 * 字段名使用驼峰命名（与Python的下划线命名不同）
 */
interface SoftwareItemResponse {
  id: string
  name: string
  icon: string                              // 图标名称（如 'chrome-logo-m100'）
  description: string                       // 简短描述
  fullDescription: string                   // 完整描述
  category: string[]                        // 分类数组
  links: Array<{ label: string; url: string }>  // 下载链接数组
}

/**
 * 转换后端数据为前端格式
 * 主要处理图标路径解析
 * @param item - 后端返回的软件对象
 * @returns 前端使用的软件对象
 */
function transformSoftwareItem(item: SoftwareItemResponse): SoftwareItem {
  return {
    id: item.id,
    name: item.name,
    icon: resolveIcon(item.icon),  // 将图标名称解析为实际路径
    description: item.description,
    fullDescription: item.fullDescription,
    category: item.category,
    links: item.links,
  }
}

// ===== API函数 =====

/**
 * 获取软件列表
 * @param params - 查询参数
 * @param params.category - 按分类筛选（'all'表示全部）
 * @param params.search - 搜索关键词
 * @returns 软件列表数组
 */
export async function getSoftwareList(params?: {
  category?: string
  search?: string
}): Promise<SoftwareItem[]> {
  try {
    // 构建URL查询参数
    const queryParams = new URLSearchParams()
    if (params?.category && params.category !== 'all') {
      queryParams.append('category', params.category)
    }
    if (params?.search) {
      queryParams.append('search', params.search)
    }

    // 构建完整的端点路径
    const endpoint = `/software/${queryParams.toString() ? `?${queryParams.toString()}` : ''}`
    
    // 发起请求
    const response = await request<ApiResponse<SoftwareItemResponse>>(endpoint)

    // 转换数据格式并返回
    return response.results.map(transformSoftwareItem)
  } catch (error) {
    console.error('Failed to fetch software list:', error)
    // 返回空数组，前端会使用fallback数据
    return []
  }
}

/**
 * 获取单个软件的详细信息
 * @param id - 软件ID
 * @returns 软件对象，失败时返回null
 */
export async function getSoftwareItem(id: string): Promise<SoftwareItem | null> {
  try {
    const response = await request<SoftwareItemResponse>(`/software/${id}/`)
    return transformSoftwareItem(response)
  } catch (error) {
    console.error(`Failed to fetch software item ${id}:`, error)
    return null
  }
}

/**
 * 获取所有分类列表
 * @returns 分类数组
 */
export async function getCategories(): Promise<SoftwareCategory[]> {
  try {
    const response = await request<ApiResponse<SoftwareCategory>>('/categories/')
    return response.results
  } catch (error) {
    console.error('Failed to fetch categories:', error)
    // 返回空数组，前端会使用fallback数据
    return []
  }
}

/**
 * 检查后端API是否可用（健康检查）
 * @returns true表示API可用，false表示不可用
 */
export async function checkApiHealth(): Promise<boolean> {
  try {
    await request('/categories/')
    return true
  } catch {
    return false
  }
}
